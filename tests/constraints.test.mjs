// Every rule about time, bids, photos, leaving a job and cancelling, checked one at a time.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply, makeWorker, project } from '../server/domain.mjs'

const priya = { id: 'c1', role: 'customer', name: 'Priya' }
const neha = { id: 'c2', role: 'customer', name: 'Neha' }
const asha = { id: 'a', role: 'worker', name: 'Asha' }
const ravi = { id: 'r', role: 'worker', name: 'Ravi' }
const at = time => Date.parse('2026-12-28T' + time + ':00+05:30')
const early = at('07:00')
const base = () => ({ workers: [makeWorker('a', 'Asha', 'Plumbing', true), makeWorker('r', 'Ravi', 'Plumbing', true)], bookings: [], issues: [] })
const visit = { type: 'request', mode: 'choose', trade: 'Plumbing', task: 'Leaking tap', date: '2026-12-28', window: '09:00' }
const ask = (state, who = priya, change = {}, now = early) => apply(state, who, { ...visit, ...change }, now)
const act = (state, who, type, fields = {}, now = early, index = 0) => {
  const { id, revision } = state.bookings[index]
  return apply(state, who, { type, id, revision, ...fields }, now)
}
const refused = (fn, status, words) => assert.throws(fn, error => error.status === status && (!words || words.test(error.message)))
const see = (state, who, now = early) => project(state, who, false, now)
const price = { labour: 500, parts: 150 }

/** Asha accepts, quotes, is approved and reports the first booking done at `now`. */
function finish(state, now, index = 0) {
  state = act(state, priya, 'hire', { workerId: 'a' }, early, index)
  state = act(state, asha, 'accept', {}, early, index)
  state = act(state, asha, 'quote', price, early, index)
  state = act(state, priya, 'approve', { version: 1 }, early, index)
  return act(state, asha, 'done', { version: 1 }, now, index)
}

test('a worker who finishes a 9–11 job early can take another one in the same window', () => {
  let state = ask(ask(base()), neha, { task: 'Pipe repair' })
  state = act(state, priya, 'hire', { workerId: 'a' })
  state = act(state, asha, 'accept')
  // Busy: not offered, not hireable, for the whole window.
  assert.deepEqual(see(state, neha).bookings[0].eligibleIds, ['r'])
  refused(() => act(state, neha, 'hire', { workerId: 'a' }, early, 1), 409)
  state = act(act(state, asha, 'quote', price), priya, 'approve', { version: 1 })
  assert.deepEqual(see(state, neha, at('09:30')).bookings[0].eligibleIds, ['r'], 'still working')
  // Done in one hour, at 10:00. The customer has not even confirmed yet.
  const done = act(state, asha, 'done', { version: 1 }, at('10:00'))
  assert.deepEqual(see(done, neha, at('10:00')).bookings[0].eligibleIds, ['a', 'r'])
  const second = act(act(done, neha, 'hire', { workerId: 'a' }, at('10:05'), 1), asha, 'accept', {}, at('10:06'), 1)
  assert.equal(second.bookings[1].assignedId, 'a')
  // And only one at a time: a third job has to wait.
  const third = ask(second, priya, { task: 'Blocked drain' }, at('10:10'))
  refused(() => act(third, priya, 'hire', { workerId: 'a' }, at('10:10'), 2), 409)
})

test('a freed worker can also bid in the same window, and win only one of two bids', () => {
  let state = finish(ask(base()), at('09:50'))
  state = ask(ask(state, neha, { task: 'Pipe repair' }, at('09:55')), priya, { task: 'Blocked drain' }, at('09:55'))
  state = act(act(state, neha, 'openBids', {}, at('09:56'), 1), priya, 'openBids', {}, at('09:56'), 2)
  state = act(act(state, asha, 'bid', price, at('09:57'), 1), asha, 'bid', price, at('09:57'), 2)
  state = act(state, neha, 'acceptBid', { workerId: 'a' }, at('10:00'), 1)
  refused(() => act(state, priya, 'acceptBid', { workerId: 'a' }, at('10:01'), 2), 409)
  assert.deepEqual(see(state, priya, at('10:01')).bookings.at(-1).eligibleIds, ['r'])
})

test('reporting a job done before its window starts frees nothing until the customer confirms', () => {
  const state = finish(ask(base()), at('08:00'))
  const waiting = ask(state, neha, { task: 'Pipe repair' }, at('08:01'))
  assert.deepEqual(see(waiting, neha, at('08:01')).bookings[0].eligibleIds, ['r'])
  const confirmed = act(waiting, priya, 'confirm', {}, at('08:02'))
  assert.deepEqual(see(confirmed, neha, at('08:02')).bookings[0].eligibleIds, ['a', 'r'])
})

test('a paused report holds the worker again, and other windows are never blocked', () => {
  const state = act(finish(ask(base()), at('10:00')), priya, 'issue', { reason: 'Still leaks' }, at('10:05'))
  const next = ask(state, neha, { task: 'Pipe repair' }, at('10:06'))
  assert.deepEqual(see(next, neha, at('10:06')).bookings[0].eligibleIds, ['r'])
  const later = ask(state, neha, { task: 'Pipe repair', window: '12:00' }, at('10:06'))
  assert.deepEqual(see(later, neha, at('10:06')).bookings[0].eligibleIds, ['a', 'r'])
})

test('a started window takes requests, invitations, bids and acceptances until 30 minutes before it ends', () => {
  const late = at('10:30'), over = late + 1
  const open = ask(base(), priya, {}, late)
  refused(() => ask(base(), priya, {}, over), 400, /almost over/)
  assert.equal(act(open, priya, 'hire', { workerId: 'a' }, late).bookings[0].offerId, 'a')
  refused(() => act(open, priya, 'hire', { workerId: 'a' }, over), 409)
  assert.equal(act(open, priya, 'openBids', {}, late).bookings[0].stage, 'BIDDING')
  refused(() => act(open, priya, 'openBids', {}, over), 409)
  const bidding = act(open, priya, 'openBids', {}, at('10:00'))
  assert.equal(see(bidding, asha, late).bookings.length, 1)
  assert.equal(see(bidding, asha, over).bookings.length, 0)
  refused(() => act(bidding, asha, 'bid', price, over), 404)
  const invited = act(open, priya, 'hire', { workerId: 'a' }, late)
  refused(() => act(invited, asha, 'accept', {}, over), 409)
  assert.equal(act(invited, asha, 'decline', {}, over).bookings[0].stage, 'CHOOSING')
})

test('the same repair cannot be booked twice for the same time, but a cancelled one can be booked again', () => {
  const state = ask(base())
  refused(() => ask(state), 409, /already have/)
  refused(() => ask(state, priya, { task: ' LEAKING TAP ' }), 409)
  assert.equal(ask(state, neha).bookings.length, 2)
  assert.equal(ask(state, priya, { window: '12:00' }).bookings.length, 2)
  assert.equal(ask(act(state, priya, 'cancel')).bookings.length, 2)
})

test('a worker is offered work only in the hours they chose', () => {
  const state = ask(apply(base(), asha, { type: 'profile', windows: '12:00,15:00' }, early))
  assert.deepEqual(see(state, priya).bookings[0].eligibleIds, ['r'])
  refused(() => act(state, priya, 'hire', { workerId: 'a' }), 409)
  assert.deepEqual(see(ask(state, priya, { window: '12:00' }), priya).bookings[1].eligibleIds, ['a', 'r'])
  for (const windows of ['', '08:00', '09:00,nonsense']) refused(() => apply(base(), asha, { type: 'profile', windows }, early), 400)
  // Saving other details leaves the hours alone, and shorter hours leave accepted work alone.
  const kept = apply(state, asha, { type: 'profile', bio: 'Taps' }, early)
  assert.deepEqual(kept.workers[0].windows, ['12:00', '15:00'])
  const booked = act(act(ask(base()), priya, 'hire', { workerId: 'a' }), asha, 'accept')
  assert.equal(apply(booked, asha, { type: 'profile', windows: '15:00' }, early).bookings[0].assignedId, 'a')
})

test('an arrival time and repair length must fit inside the window and lie ahead', () => {
  const state = act(ask(base()), priya, 'openBids')
  const bid = (plan, now) => act(state, asha, 'bid', { ...price, ...plan }, now)
  assert.deepEqual((({ arrive, minutes }) => [arrive, minutes])(bid({ arrive: '09:30', minutes: '90' }).bookings[0].bids[0]), ['09:30', 90])
  for (const plan of [
    { arrive: '08:30', minutes: 30 }, { arrive: '11:00', minutes: 30 }, { arrive: '10:30', minutes: 60 }, { arrive: '09:00', minutes: 45 },
    { arrive: '09:15', minutes: 30 }, { arrive: '09:00' }, { minutes: 30 }, { arrive: '29:30', minutes: 30 }, { arrive: ['09:00'], minutes: 30 },
  ]) refused(() => bid(plan), 400)
  refused(() => bid({ arrive: '09:30', minutes: 30 }, at('09:30')), 400, /passed/)
  assert.equal(bid({ arrive: '10:00', minutes: 60 }, at('09:59')).bookings[0].bids.length, 1)
  const chosen = act(bid({ arrive: '09:30', minutes: 60 }), priya, 'acceptBid', { workerId: 'a' })
  assert.deepEqual(chosen.bookings[0].plan, { arrive: '09:30', minutes: 60 })
})

test('a bid can be changed while bidding is open, and nobody is charged a price they did not see', () => {
  let state = act(act(ask(base()), priya, 'openBids'), asha, 'bid', price)
  refused(() => act(state, asha, 'bid', price), 409)
  refused(() => act(state, ravi, 'editBid', price), 409)
  refused(() => act(state, asha, 'editBid', price), 400, /Change something/)
  state = act(state, asha, 'editBid', { labour: 400, parts: 150 })
  assert.equal(state.bookings[0].bids.length, 1)
  assert.equal(state.bookings[0].bids[0].total, 550)
  refused(() => act(state, priya, 'acceptBid', { workerId: 'a', total: 650 }), 409, /changed/)
  const chosen = act(state, priya, 'acceptBid', { workerId: 'a', total: 550 })
  assert.equal(chosen.bookings[0].quotes[0].total, 550)
  refused(() => act(chosen, asha, 'editBid', price), 409)
})

test('bidders see how many bids there are and nothing about them', () => {
  const state = act(act(ask(base()), priya, 'openBids'), asha, 'bid', { labour: 777, parts: 0 })
  const [job] = see(state, ravi).bookings
  assert.equal(job.bidCount, 1)
  assert.deepEqual(job.bids, [])
  assert.doesNotMatch(JSON.stringify(see(state, ravi)), /777|Asha|Priya/)
})

test('passing on a job is private, reversible, and clears when the customer reopens bidding', () => {
  let state = act(ask(base()), priya, 'openBids')
  const passed = act(state, asha, 'pass')
  assert.equal(passed.bookings[0].revision, state.bookings[0].revision, 'another bidder is not disturbed')
  assert.equal(see(passed, asha).bookings[0].passed, true)
  assert.equal(see(passed, ravi).bookings[0].passed, false)
  assert.equal('passed' in see(passed, priya).bookings[0], false)
  assert.equal(see(act(passed, asha, 'unpass'), asha).bookings[0].passed, false)
  assert.equal(see(act(passed, asha, 'bid', price), asha).bookings[0].passed, false)
  refused(() => act(act(state, asha, 'bid', price), asha, 'pass'), 409)
  refused(() => act(state, priya, 'pass'), 403)
  state = act(act(passed, priya, 'closeBids'), priya, 'openBids')
  assert.equal(see(state, asha).bookings[0].passed, false)
})

test('a worker can leave a job with a reason, and the next worker sees nothing from before', () => {
  let state = act(act(ask(base()), priya, 'hire', { workerId: 'a' }), asha, 'accept')
  state = act(state, asha, 'message', { body: 'My private number' })
  state = act(act(state, asha, 'quote', price), priya, 'approve', { version: 1 })
  refused(() => act(state, asha, 'release', { reason: ' ' }), 400)
  refused(() => act(state, ravi, 'release', { reason: 'No' }), 404)
  refused(() => act(state, priya, 'release', { reason: 'No' }), 403)
  state = act(state, asha, 'release', { reason: 'My van broke down' })
  const [mine] = see(state, priya).bookings
  assert.equal(mine.stage, 'CHOOSING')
  assert.equal(mine.leftReason, 'My van broke down')
  assert.deepEqual(mine.eligibleIds, ['r'], 'the worker who left is not suggested again')
  assert.deepEqual(see(state, asha).bookings, [])
  state = act(act(state, priya, 'hire', { workerId: 'r' }), ravi, 'accept')
  assert.doesNotMatch(JSON.stringify(see(state, ravi).bookings), /private number|van broke|"quotes":\[\{/)
  assert.equal(act(state, ravi, 'quote', price).bookings[0].quotes[0].version, 1)
})

test('leaving works from a paused job but not once the work is reported done', () => {
  let state = act(act(act(ask(base()), priya, 'hire', { workerId: 'a' }), asha, 'accept'), priya, 'issue', { reason: 'Away' })
  state = act(state, asha, 'release', { reason: 'Can’t wait' })
  assert.equal(state.bookings[0].paused, false)
  assert.ok(state.issues[0].resolvedAt)
  refused(() => act(finish(ask(base()), at('10:00')), asha, 'release', { reason: 'Bye' }, at('10:01')), 409)
})

test('a customer can send unfinished work back, and it needs a new report before a receipt', () => {
  const state = finish(ask(base()), at('10:00'))
  refused(() => act(state, priya, 'reopen', { reason: '' }, at('10:05')), 400)
  refused(() => act(state, asha, 'reopen', { reason: 'x' }, at('10:05')), 403)
  const back = act(state, priya, 'reopen', { reason: 'It still drips' }, at('10:05'))
  assert.equal(back.bookings[0].stage, 'APPROVED')
  assert.equal(see(back, asha, at('10:05')).bookings[0].returned.reason, 'It still drips')
  refused(() => act(back, priya, 'confirm', {}, at('10:06')), 409)
  const again = act(act(back, asha, 'done', { version: 1 }, at('10:20')), priya, 'confirm', {}, at('10:21'))
  assert.equal(again.bookings[0].receipt.total, 650)
  assert.equal(again.bookings[0].returned, undefined)
})

test('after an approval a customer can cancel only once the window has ended', () => {
  let state = act(act(ask(base()), priya, 'hire', { workerId: 'a' }), asha, 'accept')
  assert.equal(act(state, priya, 'cancel').bookings[0].stage, 'CANCELLED')
  state = act(act(state, asha, 'quote', price), priya, 'approve', { version: 1 })
  refused(() => act(state, priya, 'cancel', {}, at('10:59')), 409)
  assert.equal(act(state, priya, 'cancel', { reason: 'Nobody came' }, at('11:01')).bookings[0].stage, 'CANCELLED')
})

test('photos belong to the customer, stop at three, and stay once a price depends on them', () => {
  const change = (state, who, type, photo) => apply(state, who, { type, id: 'LW-1001', photo }, early)
  let state = change(ask(base()), priya, 'attach', 'one')
  assert.deepEqual(change(state, priya, 'attach', 'one').bookings[0].photos, ['one'], 'a repeated upload adds nothing')
  refused(() => change(state, neha, 'attach', 'two'), 404)
  refused(() => change(state, asha, 'attach', 'two'), 404)
  state = change(change(state, priya, 'attach', 'two'), priya, 'attach', 'three')
  refused(() => change(state, priya, 'attach', 'four'), 409, /up to 3/)
  state = change(state, priya, 'detach', 'two')
  refused(() => change(state, priya, 'detach', 'two'), 409)
  const bidding = act(state, priya, 'openBids')
  assert.deepEqual(see(bidding, asha).bookings[0].photos, ['one', 'three'], 'bidders see the problem')
  const priced = act(bidding, asha, 'bid', price)
  refused(() => change(priced, priya, 'detach', 'one'), 409, /priced/)
  assert.equal(change(priced, priya, 'attach', 'two').bookings[0].photos.length, 3)
  assert.deepEqual(act(state, priya, 'cancel').bookings[0].photos, [])
  refused(() => change(finish(state, at('10:00')), priya, 'attach', 'late'), 409)
})
