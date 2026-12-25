import test from 'node:test'
import assert from 'node:assert/strict'
import * as domain from '../server/domain.mjs'

const now = Date.parse('2026-12-18T09:00:00+05:30')
const customer = { id: 'c01', name: 'Priya', role: 'customer' }
const other = { id: 'c02', name: 'Yash', role: 'customer' }
const asha = { id: 'w01', name: 'Asha', role: 'worker' }
const ravi = { id: 'w02', name: 'Ravi', role: 'worker' }
const request = {
  type: 'request', trade: 'Plumbing', task: 'Dripping tap',
  date: '2026-12-19', window: '09:00', note: 'Kitchen'
}

function start(overrides = {}, state = domain.seed()) {
  return domain.apply(state, customer, { ...request, ...overrides }, now)
}

test('A new request delivers exactly one offer to the longest waiting plumber', () => {
  const original = domain.seed()
  const snapshot = structuredClone(original)
  const state = start({}, original)
  assert.deepEqual(original, snapshot)
  assert.deepEqual(start({}, original), state)
  assert.equal(state.bookings.length, 1)
  const [booking] = state.bookings
  assert.equal(booking.stage, 'REQUESTED')
  assert.equal(booking.customerId, 'c01')
  assert.equal(booking.assignedId, null)
  assert.equal(booking.offerId, 'w01')
  assert.equal(booking.offers.length, 1)
  assert.equal(booking.offers[0].status, 'open')
  assert.equal(booking.offers[0].round, 1)
  assert.equal(booking.offers[0].at, now)
  assert.deepEqual(state.workers.slice(0, 2).map(w => w.lastOffer), [10, 9])
  assert.deepEqual(booking.events.map(e => [e.revision, e.sequence]), [[1, 1], [1, 2]])
})

function fails(state, actor, command, status, at = now) {
  const original = structuredClone(state)
  assert.throws(() => domain.apply(state, actor, command, at),
    error => error.status === status && Boolean(error.message), JSON.stringify(command))
  assert.deepEqual(state, original)
}

test('Requests reject invalid service, free text, area, date, time and actor', () => {
  const state = domain.seed()
  for (const change of [
    { trade: 'Unknown' }, { trade: null }, { task: '  ' }, { task: 'x'.repeat(101) },
    { note: [] }, { note: 'x'.repeat(501) }, { area: 'Other' }, { window: '14:00' },
    { date: '2026-12-32' }, { date: '2026-12-17' },
    { date: '2027-01-18' }, { date: '12-19-2026' }, { date: ['2026-12-19'] }
  ]) fails(state, customer, { ...request, ...change }, 400)
  fails(state, asha, request, 403)
  fails(state, { id: 'x', role: 'operator' }, request, 403)
  fails(state, null, request, 403)
  fails(state, customer, null, 400)
  fails(state, customer, { ...request, type: 'expire' }, 400)
})

test('IST calendar dates roll over at local midnight and a window takes work until its last half hour', () => {
  const state = domain.seed()
  const lastDate = { ...request, date: '2027-01-18' }
  fails(state, customer, lastDate, 400, Date.parse('2026-12-18T18:29:59Z'))
  const result = domain.apply(state, customer, lastDate, Date.parse('2026-12-18T18:30:00Z'))
  assert.equal(result.bookings[0].date, '2027-01-18')
  assert.equal(start({ date: '2026-12-18', window: '12:00' }).bookings[0].window, '12:00')
  const today = { ...request, date: '2026-12-18' };
  assert.equal(domain.apply(state, customer, today, Date.parse('2026-12-18T10:30:00+05:30')).bookings[0].stage, 'REQUESTED')
  fails(state, customer, today, 400, Date.parse('2026-12-18T10:30:01+05:30'))
  fails(state, customer, { ...request, date: '2027-02-29' }, 400, Date.parse('2027-02-15T00:00Z'))
})

test('Only eligible workers can receive an offer for the requested trade and window', () => {
  assert.equal(start({ trade: 'Electrical' }).bookings[0].offerId, 'w03')
  assert.equal(start({ trade: 'Carpentry' }).bookings[0].offerId, 'w05')
  for (const change of [
    { optedIn: false }, { active: false }, { trade: 'Electrical' },
    { area: 'Other' }, { windows: ['12:00'] }, { lastOffer: 12 }
  ]) {
    const state = domain.seed()
    Object.assign(state.workers[0], change)
    assert.equal(start({}, state).bookings[0].offerId, 'w02')
  }
  const unavailable = domain.seed()
  unavailable.workers.forEach(worker => { worker.optedIn = false })
  const [booking] = start({}, unavailable).bookings
  assert.equal(booking.stage, 'UNMATCHED')
  assert.equal(booking.offers.length, 0)
  assert.ok(booking.unmatchedReason)
})

test('New workers get their first turn before previous recipients. Ties use stable IDs.', () => {
  const state = domain.seed()
  const worker = domain.makeWorker('w10', 'Tara', 'Plumbing')
  state.workers.push(worker)
  assert.equal(start({}, state).bookings[0].offerId, 'w01')
  worker.optedIn = true
  assert.equal(start({}, state).bookings[0].offerId, 'w10')
  state.workers[1].lastOffer = null
  state.workers.reverse()
  assert.equal(start({}, state).bookings[0].offerId, 'w02')
  assert.throws(() => domain.makeWorker('w11', 'Abhi', 'Other'), { status: 400 })
  assert.throws(() => domain.makeWorker('w11', 'Abhi', 'Plumbing', 'no'), { status: 400 })
})

test('Two simultaneous open offers block each other in the same window only', () => {
  const state = start({ task: 'Blocked drain' }, start())
  assert.deepEqual(state.bookings.map(b => b.offerId), ['w01', 'w02'])
  assert.equal(start({ task: 'Pipe repair' }, state).bookings.at(-1).stage, 'UNMATCHED')
  assert.equal(start({ window: '12:00' }, state).bookings.at(-1).offerId, 'w01')
  assert.equal(start({ date: '2026-12-20' }, state).bookings.at(-1).offerId, 'w01')
})

test('The open offer exposes only the task, visit and current offer to its recipient', () => {
  const state = start()
  const view = domain.project(state, asha)
  assert.equal(view.bookings[0].task, 'Dripping tap')
  assert.equal(view.bookings[0].offers.length, 1)
  assert.ok(view.bookings[0].offers[0].reason)
  assert.doesNotMatch(JSON.stringify(view), /Kitchen|Priya|c01|Ravi|w02/)
  assert.deepEqual(domain.project(state, ravi).bookings, [])
  assert.deepEqual(domain.project(state, other), { workers: [], bookings: [] })
  assert.deepEqual(domain.project(state, null), { workers: [], bookings: [] })
  assert.deepEqual(domain.project(state, { ...asha, role: 'admin' }), { workers: [], bookings: [] })
  const owner = domain.project(state, customer)
  assert.equal(owner.bookings[0].note, 'Kitchen')
  assert.equal(owner.workers[0].name, 'Asha')
  assert.doesNotMatch(JSON.stringify(owner), /lastOffer|optedIn|Ravi|sequence":10/)
  assert.equal(domain.project(state, customer, true).workers.length, 6)
  owner.bookings[0].note = 'Changed'
  assert.equal(state.bookings[0].note, 'Kitchen')
})

function action(state, type, fields = {}) {
  const { id, revision } = state.bookings[0]
  return { type, id, revision, ...fields }
}

function act(state, actor, type, fields) {
  return domain.apply(state, actor, action(state, type, fields), now)
}

function toggle(state, actor, optedIn) {
  return domain.apply(state, actor, { type: 'availability', optedIn }, now)
}

test('Declining hands off once, closes the old inbox and prevents stale acceptance', () => {
  const first = start()
  const second = act(first, asha, 'decline')
  const [booking] = second.bookings
  assert.equal(booking.offerId, 'w02')
  assert.equal(booking.revision, 2)
  assert.deepEqual(booking.offers.map(o => o.status), ['declined', 'open'])
  assert.deepEqual(second.workers.slice(0, 2).map(w => w.lastOffer), [10, 11])
  assert.deepEqual(domain.project(second, asha).bookings, [])
  assert.doesNotMatch(JSON.stringify(domain.project(second, ravi)), /w01|Asha|declined/)
  fails(second, asha, action(first, 'accept'), 404)
  fails(second, ravi, action(first, 'accept'), 409)
  const accepted = act(second, ravi, 'accept')
  assert.equal(accepted.bookings[0].assignedId, 'w02')
  assert.equal(accepted.bookings[0].offerId, null)
  assert.equal(accepted.bookings[0].offers[1].status, 'accepted')
  assert.equal(accepted.bookings[0].stage, 'ACCEPTED')
  assert.equal(accepted.workers[1].lastOffer, 11)
  assert.equal(domain.project(accepted, ravi).bookings[0].note, 'Kitchen')
  fails(accepted, ravi, action(second, 'accept'), 409)
  fails(accepted, ravi, action(accepted, 'decline'), 409)
})

test('After exhaustion a different window starts another round with the original note', () => {
  const state = act(act(start(), asha, 'decline'), ravi, 'decline')
  const [booking] = state.bookings
  assert.equal(booking.stage, 'UNMATCHED')
  assert.match(booking.unmatchedReason, /declined/)
  assert.equal(booking.offerId, null)
  assert.equal(booking.offers.length, 2)
  fails(state, customer, action(state, 'reschedule', { date: request.date, window: request.window }), 400)
  const retry = act(state, customer, 'reschedule', { date: request.date, window: '12:00' })
  const [changed] = retry.bookings
  assert.equal(changed.stage, 'REQUESTED')
  assert.equal(changed.round, 2)
  assert.equal(changed.note, 'Kitchen')
  assert.equal(changed.offerId, 'w01')
  assert.deepEqual(changed.offers.map(o => o.sequence), [10, 11, 12])
  assert.equal(changed.unmatchedReason, null)
  fails(retry, asha, { type: 'accept', id: booking.id, revision: 1 }, 409)
})

test('Only the current recipient can accept with the exact revision and a valid window', () => {
  const state = start()
  const accept = action(state, 'accept')
  fails(state, customer, accept, 403)
  fails(state, ravi, accept, 404)
  fails(state, other, action(state, 'reschedule'), 404)
  fails(state, asha, { ...accept, revision: undefined }, 409)
  fails(state, asha, accept, 409, Date.parse('2026-12-19T10:30:01+05:30'))
  fails(state, customer, action(state, 'reschedule'), 409)
  state.workers[0].windows = []
  fails(state, asha, accept, 409)
  state.workers[0].active = false
  fails(state, asha, accept, 403)
  assert.deepEqual(domain.project(state, asha).bookings, [])
})

test('Opting out closes outstanding offers and keeps existing assignments and turn history', () => {
  const accepted = act(start(), asha, 'accept')
  assert.equal(start({ window: '15:00' }, accepted).bookings[1].offerId, 'w02')
  const waiting = start({ window: '12:00' }, toggle(accepted, ravi, false))
  assert.equal(waiting.bookings[1].offerId, 'w01')
  const withdrawn = toggle(toggle(waiting, ravi, true), asha, false)
  assert.equal(withdrawn.bookings[0].assignedId, 'w01')
  assert.equal(withdrawn.bookings[1].offerId, 'w02')
  assert.equal(withdrawn.bookings[1].revision, 2)
  assert.equal(withdrawn.bookings[1].offers[0].status, 'withdrawn')
  assert.equal(toggle(withdrawn, asha, true).workers[0].lastOffer, 11)
  assert.equal(start({ task: 'Pipe repair' }, toggle(withdrawn, ravi, false)).bookings.at(-1).stage, 'UNMATCHED')
  const rejoined = toggle(toggle(withdrawn, ravi, false), asha, true)
  assert.equal(start({ task: 'Pipe repair' }, rejoined).bookings.at(-1).stage, 'UNMATCHED')
  fails(accepted, asha, { type: 'availability', optedIn: 'false' }, 400)
  fails(accepted, customer, { type: 'availability', optedIn: true }, 403)
})

const firstQuote = { labour: 500, parts: 150 }
const changeQuote = { labour: 500, parts: 200, reason: 'New washer kit' }
const accepted = () => act(start(), asha, 'accept')
const quoted = () => act(accepted(), asha, 'quote', firstQuote)
const approved = () => act(quoted(), customer, 'approve', { version: 1 })

test('Quote totals ignore supplied totals, fees, version numbers and approval flags', () => {
  const initial = act(accepted(), asha, 'quote', {
    labour: '500', parts: '150', visit: 100, total: 5, version: 7, approved: true
  })
  const [booking] = initial.bookings
  const [quote] = booking.quotes
  assert.equal(booking.stage, 'QUOTED')
  assert.equal(booking.approvedVersion, null)
  assert.equal(quote.version, 1)
  assert.equal(quote.scope, 'Dripping tap')
  assert.equal(quote.approved, false)
  assert.equal(quote.rejected, false)
  assert.equal(quote.labour, 500)
  assert.equal(quote.parts, 150)
  assert.equal(quote.visit, 0)
  assert.equal(quote.total, 650)
  assert.equal(quote.totalPaise, 65000)
  assert.equal(quote.currency, 'INR')
})

test('Labour is positive and parts are nonnegative whole rupees within the demo limit', () => {
  const state = accepted()
  for (const invalid of [undefined, null, true, [], {}, '', ' ', '1e3', '1.0', '-1', '1,000',
    -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, 100000]) {
    for (const field of ['labour', 'parts']) {
      fails(state, asha, action(state, 'quote', { ...firstQuote, [field]: invalid }), 400)
    }
  }
  fails(state, asha, action(state, 'quote', { labour: 0, parts: 1 }), 400)
  fails(state, asha, action(state, 'quote', { labour: 1, parts: 99999 }), 400)
  const [booking] = act(state, asha, 'quote', { labour: 99999, parts: '0' }).bookings
  assert.equal(booking.quotes[0].total, 99999)
})

test('Only the assigned worker can quote and only the customer may decide', () => {
  const state = accepted()
  fails(state, ravi, action(state, 'quote', firstQuote), 404)
  fails(state, customer, action(state, 'quote', firstQuote), 403)
  fails(start(), asha, action(start(), 'quote', firstQuote), 409)
  const pending = quoted()
  fails(pending, asha, action(pending, 'approve', { version: 1 }), 403)
  fails(pending, other, action(pending, 'approve', { version: 1 }), 404)
  fails(pending, customer, action(pending, 'approve'), 409)
  fails(pending, asha, action(pending, 'done'), 409)
})

test('Every material change invalidates approval, including changed lines at equal total or scope alone', () => {
  const state = approved()
  const original = structuredClone(state.bookings[0].quotes[0])
  assert.equal(original.approved, true)
  for (const fields of [changeQuote, { ...changeQuote, labour: 450 },
    { ...firstQuote, scope: 'Replace tap', reason: 'Tap is cracked' }]) {
    const next = act(state, asha, 'quote', fields)
    const [booking] = next.bookings
    assert.equal(booking.stage, 'QUOTED')
    assert.equal(booking.lastApprovedVersion, 1)
    assert.equal(booking.approvedVersion, null)
    assert.deepEqual(booking.quotes[0], original)
    assert.equal(booking.quotes[1].version, 2)
    assert.equal(booking.quotes[1].approved, false)
    assert.equal(booking.quotes[1].reason, fields.reason)
    fails(next, asha, action(next, 'done'), 409)
    fails(next, customer, action(next, 'approve', { version: 1 }), 409)
    fails(next, customer, action(next, 'reject', { version: 1 }), 409)
  }
  fails(state, asha, action(state, 'quote', { ...changeQuote, reason: '  ' }), 400)
  fails(state, asha, action(state, 'quote', { ...firstQuote, scope: ' Dripping   tap ', reason: 'Retry' }), 400)
})

test('Concurrent revision and approval only succeed against the displayed booking revision', () => {
  const original = quoted()
  const approval = action(original, 'approve', { version: 1 })
  const revision = action(original, 'quote', changeQuote)
  const changed = domain.apply(original, asha, revision, now)
  fails(changed, customer, approval, 409)
  assert.equal(changed.bookings[0].approvedVersion, null)
  const agreed = domain.apply(original, customer, approval, now)
  fails(agreed, asha, revision, 409)
  assert.equal(agreed.bookings[0].approvedVersion, 1)
})

test('Declining new terms leaves no fallback approval and allows a changed proposal', () => {
  const state = act(approved(), asha, 'quote', changeQuote)
  const refused = act(state, customer, 'reject', { version: 2 })
  const [booking] = refused.bookings
  assert.equal(booking.stage, 'TERMS_DECLINED')
  assert.equal(booking.approvedVersion, null)
  assert.equal(booking.lastApprovedVersion, 1)
  assert.equal(booking.quotes[1].rejected, true)
  fails(refused, asha, action(refused, 'done'), 409)
  fails(refused, customer, action(refused, 'approve', { version: 2 }), 409)
  fails(refused, asha, action(refused, 'quote', changeQuote), 400)
  const proposal = act(refused, asha, 'quote', { ...firstQuote, reason: 'Used a spare part' })
  assert.equal(proposal.bookings[0].quotes[2].version, 3)
  assert.equal(proposal.bookings[0].stage, 'QUOTED')
})

test('Only a worker report followed by customer confirmation produces a shared receipt', () => {
  const v1 = approved()
  const v2 = act(act(v1, asha, 'quote', changeQuote), customer, 'approve', { version: 2 })
  for (const [state, version, total] of [[v1, 1, 650], [v2, 2, 700]]) {
    fails(state, customer, action(state, 'done'), 403)
    fails(state, customer, action(state, 'confirm'), 409)
    fails(state, asha, action(state, 'done', { version: 0 }), 409)
    const reported = domain.apply(state, asha, action(state, 'done'), now + 1)
    assert.equal(reported.bookings[0].stage, 'WORK_REPORTED')
    assert.equal(reported.bookings[0].receipt, null)
    fails(reported, asha, action(reported, 'confirm'), 403)
    fails(reported, other, action(reported, 'confirm'), 404)
    fails(reported, customer, action(reported, 'confirm', { version: 0 }), 409)
    const closed = domain.apply(reported, customer, action(reported, 'confirm', { total: 1 }), now + 2)
    const [booking] = closed.bookings
    assert.equal(booking.stage, 'COMPLETED')
    const receipt = domain.project(closed, customer).bookings[0].receipt
    assert.deepEqual(domain.project(closed, asha).bookings[0].receipt, receipt)
    assert.equal(receipt.version, version)
    assert.equal(receipt.total, total)
    assert.equal(receipt.customerName, 'Priya')
    assert.equal(receipt.workerName, 'Asha')
    assert.equal(receipt.reportedAt, now + 1)
    assert.equal(receipt.confirmedAt, now + 2)
    fails(closed, asha, action(closed, 'quote', changeQuote), 409)
    fails(closed, customer, action(closed, 'confirm'), 409)
    assert.equal(start({ window: '15:00' }, closed).bookings[1].offerId, 'w02')
  }
})

test('Missing approval or a report for a different quote cannot produce a receipt', () => {
  const state = approved()
  const reported = act(state, asha, 'done')
  state.bookings[0].approvedVersion = null
  fails(state, asha, action(state, 'done'), 409)
  reported.bookings[0].report = { version: 2, workerId: asha.id, at: now }
  fails(reported, customer, action(reported, 'confirm'), 409)
})

test('Cancellation closes pending offers, releases reservations and retains the reason', () => {
  const offered = start()
  const refused = act(quoted(), customer, 'reject', { version: 1 })
  const unmatched = act(act(offered, asha, 'decline'), ravi, 'decline')
  for (const state of [offered, accepted(), quoted(), refused, unmatched]) {
    const result = act(state, customer, 'cancel', { reason: 'Plans changed' })
    const [booking] = result.bookings
    assert.equal(booking.stage, 'CANCELLED')
    assert.equal(booking.offerId, null)
    assert.ok(booking.offers.every(o => o.status !== 'open'))
    assert.equal(booking.cancelReason, 'Plans changed')
    fails(result, customer, action(result, 'cancel'), 409)
    fails(result, customer, action(result, 'issue'), 409)
  }
  fails(act(offered, customer, 'cancel'), asha, action(offered, 'accept'), 404)
  const cancelled = act(accepted(), customer, 'cancel')
  assert.equal(cancelled.bookings[0].cancelReason, 'Prefer not to say')
  assert.equal(start({}, toggle(cancelled, ravi, false)).bookings[1].offerId, 'w01')
  fails(accepted(), asha, action(accepted(), 'cancel'), 403)
})

test('An earlier approval prevents cancellation even after the next version is refused', () => {
  const agreed = approved()
  const revised = act(agreed, asha, 'quote', changeQuote)
  const declined = act(revised, customer, 'reject', { version: 2 })
  for (const state of [agreed, revised, declined, act(agreed, asha, 'done')]) {
    fails(state, customer, action(state, 'cancel'), 409)
  }
})

test('A customer issue before acceptance pauses matching and removes the open offer', () => {
  const state = start()
  fails(state, asha, action(state, 'issue'), 403)
  const paused = act(state, customer, 'issue', { reason: 'Private report' })
  const [booking] = paused.bookings
  assert.equal(booking.stage, 'REQUESTED')
  assert.equal(booking.paused, true)
  assert.equal(booking.offerId, null)
  assert.equal(booking.offers[0].status, 'paused')
  assert.deepEqual(domain.project(paused, asha).bookings, [])
  fails(paused, customer, action(paused, 'cancel'), 409)
  fails(paused, asha, action(state, 'accept'), 404)
})

test('The assigned worker can pause an approved visit without exposing the private report', () => {
  const state = approved()
  const paused = act(state, asha, 'issue', { reason: 'Private report' })
  assert.equal(paused.issues.length, 1)
  assert.equal(paused.issues[0].actorId, 'w01')
  assert.equal(paused.issues[0].reason, 'Private report')
  for (const actor of [asha, customer]) {
    const view = domain.project(paused, actor, true)
    assert.equal(view.bookings[0].paused, true)
    assert.equal(view.bookings[0].stage, 'APPROVED')
    assert.equal(view.bookings[0].approvedVersion, 1)
    assert.doesNotMatch(JSON.stringify(view), /Private report/)
  }
  assert.deepEqual(toggle(paused, asha, false).bookings, paused.bookings)
  fails(paused, asha, action(paused, 'done'), 409)
  fails(paused, asha, action(paused, 'quote', changeQuote), 409)
  fails(paused, customer, action(paused, 'issue'), 409)
  const reported = act(state, asha, 'done')
  const hold = act(reported, customer, 'issue')
  fails(hold, customer, action(hold, 'confirm'), 409)
  const closed = act(reported, customer, 'confirm')
  fails(closed, asha, action(closed, 'issue'), 409)
})

test('Demo notes and handoff explanations are visible without sharing prior worker identities', () => {
  const first = start()
  assert.equal(domain.project(first, asha, true).bookings[0].note, 'Kitchen')
  assert.equal(domain.project(first, asha).bookings[0].note, undefined)
  const second = act(first, asha, 'decline')
  for (const viewer of [ravi, customer]) {
    const current = domain.project(second, viewer, true).bookings[0].offers.at(-1)
    assert.match(current.reason, /passed/)
    assert.doesNotMatch(current.reason, /Asha/)
    assert.doesNotMatch(domain.project(second, viewer).bookings[0].offers.at(-1).reason, /passed/)
  }
  const rescheduled = act(act(second, ravi, 'decline'), customer, 'reschedule',
    { date: request.date, window: '12:00' })
  assert.doesNotMatch(domain.project(rescheduled, asha, true).bookings[0].offers.at(-1).reason, /passed/)
})

test('Closing an offer after last call never reoffers a past visit', () => {
  const state = start()
  const late = Date.parse('2026-12-19T10:30:01+05:30')
  for (const command of [action(state, 'decline'), { type: 'availability', optedIn: false }]) {
    const next = domain.apply(state, asha, command, late)
    const [booking] = next.bookings
    assert.equal(booking.stage, 'UNMATCHED')
    assert.equal(booking.offerId, null)
    assert.equal(booking.offers.length, 1)
    assert.equal(next.workers[1].lastOffer, 9)
    fails(next, customer, action(next, 'reschedule', { date: '2026-12-18', window: '15:00' }), 400, late)
    const updated = domain.apply(next, customer,
      action(next, 'reschedule', { date: request.date, window: '12:00' }), late)
    assert.equal(updated.bookings[0].stage, 'REQUESTED')
  }
})

test('A signed-in worker sees only the current round and never another worker’s history', () => {
  const exhausted = act(act(start(), asha, 'decline'), ravi, 'decline')
  const secondRound = act(exhausted, customer, 'reschedule', { date: request.date, window: '15:00' })
  for (const state of [secondRound, act(secondRound, asha, 'accept')]) {
    const [job] = domain.project(state, asha).bookings
    assert.deepEqual(job.offers.map(o => o.round), [2])
    assert.ok(job.events.some(e => e.type === 'offer'))
    assert.ok(job.events.every(e => !['decline', 'withdraw', 'unmatched'].includes(e.type)))
    assert.doesNotMatch(JSON.stringify(job), /w02|Ravi|declined/)
  }
})
