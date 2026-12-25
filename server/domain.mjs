export const TRADES = Object.freeze(['Plumbing', 'Electrical', 'Carpentry'])
export const WINDOWS = Object.freeze(['09:00', '12:00', '15:00'])
export const AREA = 'Shivaji Nagar'

const DAY = 86_400_000
const MINUTE = 60_000
// New work can join a window that has started until this long before it ends.
export const LAST_CALL = 30 * MINUTE
export const MAX_PHOTOS = 3
const IST = 330 * 60_000
const terminal = booking => ['COMPLETED', 'CANCELLED'].includes(booking.stage)
const closed = (booking, now) => now > booking.endAt - LAST_CALL
// A job holds its worker for the whole window until they report it done. Finishing early frees the rest of the
// window. A report made before the window even starts frees nothing until the customer confirms it.
const holds = booking => !terminal(booking) &&
  !(booking.stage === 'WORK_REPORTED' && !booking.paused && booking.report.at >= booking.startAt)

function ensure(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

function text(value, label, limit, optional = false) {
  if (optional && value === undefined) return ''
  ensure(typeof value === 'string', 'Check the ' + label + '.')
  const clean = value.trim()
  ensure(optional || clean, 'Enter the ' + label + '.')
  ensure(clean.length <= limit, 'Keep the ' + label + ' within ' + limit + ' characters.')
  return clean
}

function visit({ date, window }, now) {
  ensure(WINDOWS.includes(window), 'Choose an available visit window.')
  ensure(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date), 'Choose a visit date.')
  const day = Date.parse(date + 'T00:00:00Z')
  ensure(Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === date,
    'Choose a valid visit date.')
  const startAt = Date.parse(date + 'T' + window + ':00+05:30')
  const endAt = startAt + 120 * MINUTE
  ensure(!closed({ endAt }, now), 'This window is almost over. Choose a later one.')
  ensure(day <= (Math.floor((now + IST) / DAY) + 30) * DAY, 'Choose a date in the next 30 days.')
  return { date, window, startAt, endAt }
}

function hours(value) {
  const chosen = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',').filter(Boolean) : []
  ensure(chosen.every(slot => WINDOWS.includes(slot)), 'Choose from the listed working hours.')
  ensure(chosen.length, 'Choose at least one time you can work.')
  return WINDOWS.filter(slot => chosen.includes(slot))
}

function profile({ experience, bio, phone, sharePhone = false, windows = WINDOWS }) {
  const years = experience == null || experience === '' ? null :
    typeof experience === 'string' && /^\d+$/.test(experience) ? Number(experience) : experience
  ensure(years === null || (Number.isSafeInteger(years) && years >= 0 && years <= 60),
    'Use 0 to 60 whole years of experience, or leave this blank.')
  const contact = text(phone, 'phone number', 25, true).replace(/[\s-]/g, '')
  ensure(!contact || /^\+?\d{7,15}$/.test(contact), 'Enter a phone number with 7 to 15 digits.')
  ensure(typeof sharePhone === 'boolean', 'Choose whether to share your phone number.')
  ensure(!sharePhone || contact, 'Add a number before sharing it.')
  return { experience: years, bio: text(bio, 'profile', 500, true), phone: contact, sharePhone, windows: hours(windows) }
}

export function makeWorker(id, name, trade, optedIn = false, details = {}) {
  ensure(TRADES.includes(trade), 'Choose a listed trade.')
  ensure(typeof optedIn === 'boolean', 'Choose whether to receive offers.')
  id = text(id, 'worker ID', 100)
  name = text(name, 'worker name', 100)
  return {
    id, name, trade, area: AREA, active: true, optedIn, lastOffer: null,
    ...profile(details), photo: null
  }
}

export function seed() {
  const workers = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Neha', 'Imran'].map((name, i) => ({
    ...makeWorker('w0' + (i + 1), name, TRADES[Math.floor(i / 2)], true),
    lastOffer: i % 2 ? 9 : 7
  }))
  return { workers, bookings: [], issues: [] }
}

function record(booking, actorId, type, text, at) {
  const revision = booking.revision
  const previous = booking.events.at(-1)
  const sequence = previous?.revision === revision ? previous.sequence + 1 : 1
  booking.events.push({ revision, sequence, actorId, type, text, at })
  booking.updatedAt = at
}

function available(state, booking, worker) {
  return worker?.active && worker.optedIn && worker.trade === booking.trade &&
    worker.area === booking.area && worker.windows.includes(booking.window) &&
    !state.bookings.some(other => other.id !== booking.id && holds(other) &&
      (other.assignedId === worker.id || other.offerId === worker.id) &&
      other.startAt < booking.endAt && booking.startAt < other.endAt)
}

function eligible(state, booking, worker, now) {
  return !booking.paused && !closed(booking, now) && available(state, booking, worker) &&
    !booking.offers.some(o => o.round === booking.round && o.workerId === worker.id && ['declined', 'released'].includes(o.status))
}

function hire(state, booking, workerId, now) {
  const worker = state.workers.find(w => w.id === workerId)
  ensure(eligible(state, booking, worker, now), 'Choose a worker available for this visit.', 409)
  booking.offerId = worker.id
  booking.stage = 'REQUESTED'
  booking.offers.push({
    workerId, round: booking.round, status: 'open', reason: 'The customer chose you for this visit.', at: now
  })
  record(booking, workerId, 'offer', 'Customer sent a direct invitation.', now)
}

function match(state, booking, now) {
  if (booking.mode !== 'choose') return dispatch(state, booking, now)
  booking.stage = 'CHOOSING'
  booking.unmatchedReason = null
  booking.bids = []
  delete booking.bidsOpenedRevision
}

function byTurn(a, b) {
  const difference = (a.lastOffer ?? -1) - (b.lastOffer ?? -1)
  return difference || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

function dispatch(state, booking, now) {
  const pool = state.workers.filter(w => w.trade === booking.trade && w.area === booking.area)
  const tried = booking.offers.filter(o => o.round === booking.round)
  const candidates = pool.filter(w => available(state, booking, w) &&
    !tried.some(o => o.workerId === w.id)).sort(byTurn)
  const [next] = candidates
  if (!next || closed(booking, now)) {
    booking.stage = 'UNMATCHED'
    booking.unmatchedReason = closed(booking, now) ? 'This visit window is almost over.'
      : tried.length && tried.every(o => o.status === 'declined') ? 'All available workers declined.'
      : 'No workers are available for this window.'
    record(booking, null, 'unmatched', booking.unmatchedReason, now)
    return
  }

  const reason = candidates.length === 1 ? 'Only eligible worker for this window.'
    : next.lastOffer === null ? 'First turn in the pool of available workers.'
    : 'Longest wait since the last offer among available workers.'
  next.lastOffer = pool.reduce((max, w) => Math.max(max, w.lastOffer ?? 0), 0) + 1
  booking.offerId = next.id
  booking.stage = 'REQUESTED'
  booking.unmatchedReason = null
  booking.offers.push({
    workerId: next.id, round: booking.round, status: 'open',
    sequence: next.lastOffer, reason, at: now
  })
  record(booking, next.id, 'offer', 'Visit offered to an available worker.', now)
}

function request(state, actor, command, now) {
  ensure(actor.role === 'customer', 'Only customers can request a visit.', 403)
  ensure(TRADES.includes(command.trade), 'Choose a listed trade.')
  ensure(command.area === undefined || command.area === AREA, 'Choose the supported service area.')
  ensure(command.mode === undefined || command.mode === 'choose', 'Choose a supported hiring method.')
  const booking = {
    id: 'LW-' + (1001 + state.bookings.length), customerId: actor.id,
    customerName: actor.name || 'Customer', trade: command.trade, area: AREA,
    task: text(command.task, 'task', 100), note: text(command.note, 'note', 500, true),
    description: text(command.description, 'repair details', 300, true),
    ...visit(command, now), revision: 1, round: 1, createdAt: now,
    offerId: null, assignedId: null, offers: [], quotes: [], events: [],
    approvedVersion: null, lastApprovedVersion: null, receipt: null, paused: false
  }
  if (command.mode) booking.mode = command.mode
  ensure(!state.bookings.some(b => b.customerId === actor.id && !terminal(b) && b.trade === booking.trade &&
    b.startAt === booking.startAt && b.task.toLowerCase() === booking.task.toLowerCase()),
  'You already have this repair booked for this time. Open it from My bookings.', 409)
  state.bookings.push(booking)
  record(booking, actor.id, 'request', 'Visit requested.', now)
  match(state, booking, now)
}

function closeOffer(booking, status, at) {
  const offer = booking.offers.at(-1)
  ensure(offer?.status === 'open' && offer.workerId === booking.offerId &&
    offer.round === booking.round, 'This offer has closed. Check your current jobs.', 409)
  offer.status = status
  offer.closedAt = at
  booking.offerId = null
}

function availability(state, worker, optedIn, now) {
  ensure(worker, 'Only workers can change their availability.', 403)
  ensure(typeof optedIn === 'boolean', 'Choose whether to receive offers.')
  worker.optedIn = optedIn
  if (optedIn) return
  for (const booking of state.bookings) {
    if (booking.stage === 'BIDDING' && booking.bids.some(bid => bid.workerId === worker.id)) {
      booking.revision++
      booking.bids = booking.bids.filter(bid => bid.workerId !== worker.id)
      record(booking, worker.id, 'withdrawBid', 'A worker withdrew a bid.', now)
    }
    if (booking.offerId !== worker.id || booking.paused || booking.stage !== 'REQUESTED') continue
    booking.revision++
    closeOffer(booking, 'withdrawn', now)
    record(booking, worker.id, 'withdraw', 'The worker is no longer available.', now)
    match(state, booking, now)
  }
}

function rupees(value, minimum, label) {
  const amount = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  ensure(Number.isSafeInteger(amount) && amount >= minimum && amount <= 99999,
    'Enter ' + label + ' in whole rupees from ₹' + minimum + ' to ₹99,999.')
  return amount
}

function estimate(command, defaultScope) {
  const labour = rupees(command.labour, 1, 'labour')
  const parts = rupees(command.parts, 0, 'parts')
  const total = labour + parts
  ensure(total <= 99999, 'The total cannot exceed ₹99,999.')
  const scope = text(command.scope === undefined ? defaultScope : command.scope,
    'work description', 200).replace(/\s+/g, ' ')
  return { labour, parts, total, scope }
}

// When the bidder would arrive and how long they expect to take. Both must fit the window.
function plan({ arrive, minutes }, booking, now) {
  if (arrive === undefined && minutes === undefined) return {}
  ensure(typeof arrive === 'string' && /^\d{2}:[03]0$/.test(arrive), 'Choose when you can arrive.')
  const at = Date.parse(booking.date + 'T' + arrive + ':00+05:30')
  ensure(at >= booking.startAt && at <= booking.endAt - LAST_CALL, 'Choose an arrival time inside the visit window.')
  ensure(at > now, 'That arrival time has passed. Choose a later one.')
  const length = typeof minutes === 'string' && /^\d+$/.test(minutes) ? Number(minutes) : minutes
  ensure([30, 60, 90, 120].includes(length), 'Choose how long the repair should take.')
  ensure(at + length * MINUTE <= booking.endAt, 'This would run past the visit window. Arrive earlier or choose a shorter repair.')
  return { arrive, minutes: length }
}

function propose(booking, actor, command, now) {
  const previous = booking.quotes.at(-1)
  const { labour, parts, total, scope } = estimate(command, previous?.scope ?? booking.task)
  const reason = text(command.reason, 'reason for the change', 500, !previous)
  ensure(!previous || previous.labour !== labour || previous.parts !== parts || previous.scope !== scope,
    'Change the work description, labour or parts before sending another quote.')
  const version = booking.quotes.length + 1
  booking.quotes.push({
    version, labour, parts, visit: 0, total, scope, reason, currency: 'INR',
    labourPaise: labour * 100, partsPaise: parts * 100, visitPaise: 0, totalPaise: total * 100,
    approved: false, rejected: false, at: now
  })
  booking.approvedVersion = null
  booking.stage = 'QUOTED'
  record(booking, actor.id, 'quote', 'Worker sent quote ' + version + ' for ₹' + total + '.', now)
}

function decide(booking, actor, command, now) {
  const quote = booking.quotes.at(-1)
  ensure(quote && quote.version === command.version && !quote.approved && !quote.rejected,
    'Review the latest quote before deciding.', 409)
  const approved = command.type === 'approve'
  // Append a single decision to this proposal without rewriting its terms or any previous version.
  booking.quotes[quote.version - 1] = { ...quote, approved, rejected: !approved, decidedAt: now }
  booking.approvedVersion = approved ? quote.version : null
  if (approved) booking.lastApprovedVersion = quote.version
  booking.stage = approved ? 'APPROVED' : 'TERMS_DECLINED'
  record(booking, actor.id, command.type,
    'Customer ' + (approved ? 'approved' : 'declined') + ' quote ' + quote.version + '.', now)
}

function complete(state, booking, actor, command, now) {
  const quote = booking.quotes.at(-1)
  ensure(quote?.approved && !quote.rejected && quote.version === booking.approvedVersion &&
    (command.version === undefined || command.version === quote.version),
    'The latest quote needs customer approval.', 409)
  if (command.type === 'done') {
    booking.report = { workerId: actor.id, version: quote.version, at: now }
    booking.stage = 'WORK_REPORTED'
    delete booking.returned
    record(booking, actor.id, 'done', 'Worker reported the work done.', now)
    return
  }
  const report = booking.report
  ensure(report?.version === quote.version && report.workerId === booking.assignedId,
    'The worker needs to report completion first.', 409)
  if (command.type === 'reopen') {
    const reason = text(command.reason, 'problem', 500)
    delete booking.report
    booking.stage = 'APPROVED'
    booking.returned = { reason, at: now }
    record(booking, actor.id, 'reopen', 'Customer said the repair isn’t finished.', now)
    return
  }
  const worker = state.workers.find(w => w.id === report.workerId)
  ensure(worker, 'Worker details are unavailable.', 409)
  booking.receipt = {
    ...quote, bookingId: booking.id, workerName: worker.name, customerName: booking.customerName,
    reportedAt: report.at, confirmedAt: now
  }
  booking.stage = 'COMPLETED'
  record(booking, actor.id, 'confirm', 'Customer confirmed completion.', now)
}

// The worker can't come after all. The request goes back to the customer, and the next worker sees none of
// the earlier prices or messages.
function release(state, booking, actor, command, now) {
  const reason = text(command.reason, 'reason', 300)
  const issue = booking.paused && openIssue(state, booking)
  if (issue) issue.resolvedAt = now
  booking.paused = false
  const { assignedId: workerId, quotes, messages = [] } = booking
  ;(booking.released ??= []).push({ workerId, quotes, messages, reason, at: now })
  booking.offers = booking.offers.filter(o => !(o.workerId === workerId && o.round === booking.round))
  booking.offers.push({ workerId, round: booking.round, status: 'released', at: now })
  Object.assign(booking, { assignedId: null, quotes: [], messages: [], approvedVersion: null, lastApprovedVersion: null })
  delete booking.report
  delete booking.returned
  record(booking, actor.id, 'release', 'The worker can’t make this visit.', now)
  match(state, booking, now)
}

const cancellable = ['CHOOSING', 'BIDDING', 'REQUESTED', 'UNMATCHED', 'ACCEPTED', 'QUOTED', 'TERMS_DECLINED']
const pausable = [...cancellable, 'APPROVED', 'WORK_REPORTED']
const transitions = {
  hire: { role: 'customer', stages: ['CHOOSING'] },
  openBids: { role: 'customer', stages: ['CHOOSING'] },
  closeBids: { role: 'customer', stages: ['BIDDING'] },
  bid: { role: 'worker', stages: ['BIDDING'] },
  editBid: { role: 'worker', stages: ['BIDDING'] },
  withdrawBid: { role: 'worker', stages: ['BIDDING'] },
  pass: { role: 'worker', stages: ['BIDDING'] },
  unpass: { role: 'worker', stages: ['BIDDING'] },
  acceptBid: { role: 'customer', stages: ['BIDDING'] },
  withdrawInvite: { role: 'customer', stages: ['REQUESTED'] },
  accept: { role: 'worker', stages: ['REQUESTED'] },
  decline: { role: 'worker', stages: ['REQUESTED'] },
  reschedule: { role: 'customer', stages: ['CHOOSING', 'BIDDING', 'REQUESTED', 'UNMATCHED'] },
  quote: { role: 'worker', stages: ['ACCEPTED', 'QUOTED', 'APPROVED', 'TERMS_DECLINED'] },
  approve: { role: 'customer', stages: ['QUOTED'] },
  reject: { role: 'customer', stages: ['QUOTED'] },
  done: { role: 'worker', stages: ['APPROVED'] },
  confirm: { role: 'customer', stages: ['WORK_REPORTED'] },
  reopen: { role: 'customer', stages: ['WORK_REPORTED'] },
  release: { role: 'worker', stages: ['ACCEPTED', 'QUOTED', 'TERMS_DECLINED', 'APPROVED'] },
  review: { role: 'customer', stages: ['COMPLETED'] },
  cancel: { role: 'customer', stages: [...cancellable, 'APPROVED'] },
  issue: { stages: pausable },
  resume: { stages: pausable }
}

function change(state, actor, command, now) {
  const { type, id, revision } = command
  ensure(Object.hasOwn(transitions, type), 'Choose a valid action.')
  const booking = state.bookings.find(b => b.id === id)
  ensure(booking && visible(state, booking, actor, now), 'This booking is unavailable.', 404)
  // Other bids never change the agreed scope or window. A new round invalidates all old bids.
  const bidding = ['bid', 'editBid', 'withdrawBid', 'pass', 'unpass']
  const sameRound = bidding.includes(type) && Number.isSafeInteger(revision) &&
    revision >= booking.bidsOpenedRevision && revision < booking.revision
  ensure(booking.revision === revision || sameRound, 'This booking changed. Review the latest details.', 409)
  ensure(!booking.paused || ['resume', 'release'].includes(type), 'This booking is paused.', 409)
  const rule = transitions[type]
  ensure(!rule.role || actor.role === rule.role, 'This action belongs to the other person.', 403)
  ensure(rule.stages.includes(booking.stage), 'This action is no longer available.', 409)
  if (actor.role === 'worker' && !['accept', 'decline', ...bidding].includes(type)) {
    ensure(booking.assignedId === actor.id, 'Only the assigned worker can do that.', 403)
  }
  // Passing changes nothing for anyone else, so it neither moves the revision nor enters the timeline.
  if (type === 'pass' || type === 'unpass') {
    ensure(!booking.bids.some(b => b.workerId === actor.id), 'Withdraw your bid first.', 409)
    booking.passed = (booking.passed ?? []).filter(id => id !== actor.id)
    if (type === 'pass') booking.passed.push(actor.id)
    return
  }
  booking.revision++

  switch (type) {
    case 'hire':
      hire(state, booking, command.workerId, now)
      break
    case 'openBids':
      ensure(!closed(booking, now), 'This window is almost over. Change the time before opening bids.', 409)
      booking.stage = 'BIDDING'
      booking.bidsOpenedRevision = booking.revision
      booking.passed = []
      record(booking, actor.id, type, 'Customer invited bids.', now)
      break
    case 'closeBids':
      match(state, booking, now)
      record(booking, actor.id, type, 'Customer closed bidding without choosing a bid.', now)
      break
    case 'bid':
      ensure(!booking.bids.some(b => b.workerId === actor.id), 'You already sent a bid.', 409)
      booking.bids.push({ workerId: actor.id, ...estimate(command, booking.task), ...plan(command, booking, now), at: now })
      booking.passed = (booking.passed ?? []).filter(id => id !== actor.id)
      record(booking, actor.id, type, 'Worker sent an itemised bid.', now)
      break
    case 'editBid': {
      const mine = booking.bids.findIndex(b => b.workerId === actor.id)
      ensure(mine >= 0, 'Your bid has already closed.', 409)
      const next = { workerId: actor.id, ...estimate(command, booking.task), ...plan(command, booking, now), at: now }
      const { at, ...before } = booking.bids[mine]
      ensure(Object.keys({ ...before, ...next }).some(key => key !== 'at' && before[key] !== next[key]), 'Change something before updating your bid.')
      booking.bids[mine] = next
      record(booking, actor.id, type, 'Worker updated a bid.', now)
      break
    }
    case 'withdrawBid':
      ensure(booking.bids.some(b => b.workerId === actor.id), 'Your bid has already closed.', 409)
      booking.bids = booking.bids.filter(b => b.workerId !== actor.id)
      record(booking, actor.id, type, 'Worker withdrew a bid.', now)
      break
    case 'acceptBid': {
      const bid = booking.bids.find(b => b.workerId === command.workerId)
      const worker = state.workers.find(w => w.id === command.workerId)
      ensure(bid && eligible(state, booking, worker, now), 'This bid is no longer available.', 409)
      // The customer must be choosing the price they saw, not one edited a moment ago.
      ensure(command.total === undefined || Number(command.total) === bid.total, 'This bid changed. Review the new price.', 409)
      booking.assignedId = worker.id
      booking.plan = bid.arrive ? { arrive: bid.arrive, minutes: bid.minutes } : undefined
      record(booking, actor.id, type, 'Customer selected a bid for approval.', now)
      propose(booking, worker, bid, now)
      break
    }
    case 'withdrawInvite':
      ensure(booking.mode === 'choose' && booking.offerId, 'This invitation has closed.', 409)
      closeOffer(booking, 'withdrawn', now)
      record(booking, actor.id, type, 'Customer withdrew the invitation.', now)
      match(state, booking, now)
      break
    case 'accept':
      ensure(booking.offerId === actor.id && !closed(booking, now) &&
        available(state, booking, currentWorker(state, actor)),
      'This offer is no longer available. Check your current jobs.', 409)
      closeOffer(booking, 'accepted', now)
      booking.assignedId = actor.id
      booking.stage = 'ACCEPTED'
      record(booking, actor.id, type, 'Worker accepted the visit.', now)
      break
    case 'decline':
      ensure(booking.offerId === actor.id, 'This offer has closed.', 409)
      closeOffer(booking, 'declined', now)
      record(booking, actor.id, type, 'Worker declined the offer.', now)
      match(state, booking, now)
      break
    case 'reschedule':
      ensure(booking.mode === 'choose' || booking.stage === 'UNMATCHED', 'This visit is already offered.', 409)
      ensure(booking.date !== command.date || booking.window !== command.window,
        'Choose a different date or window.')
      if (booking.offerId) closeOffer(booking, 'rescheduled', now)
      Object.assign(booking, visit(command, now))
      booking.round++
      record(booking, actor.id, type, 'Customer changed the visit window.', now)
      match(state, booking, now)
      break
    case 'quote':
      propose(booking, actor, command, now)
      break
    case 'approve':
    case 'reject':
      decide(booking, actor, command, now)
      break
    case 'done':
    case 'confirm':
      complete(state, booking, actor, command, now)
      break
    case 'reopen':
      complete(state, booking, actor, command, now)
      break
    case 'release':
      release(state, booking, actor, command, now)
      break
    case 'review': {
      ensure(booking.receipt && !booking.review, 'You have already reviewed this visit.', 409)
      const score = typeof command.score === 'string' && /^[1-5]$/.test(command.score) ? Number(command.score) : command.score
      ensure(Number.isInteger(score) && score >= 1 && score <= 5, 'Choose a rating from 1 to 5.')
      booking.review = { score, comment: text(command.comment, 'review', 500, true), at: now }
      record(booking, actor.id, type, 'Customer reviewed the completed visit.', now)
      break
    }
    case 'cancel':
      // After an approval the worker may have bought parts, so the customer can cancel only when nobody came.
      ensure(now > booking.endAt || (!booking.lastApprovedVersion && !booking.quotes.some(q => q.approved)),
        'An earlier quote was approved. Report an issue to pause the booking.', 409)
      if (booking.offerId) closeOffer(booking, 'cancelled', now)
      booking.stage = 'CANCELLED'
      booking.photos = []
      booking.cancelReason = text(command.reason, 'reason', 500, true) || 'Prefer not to say'
      record(booking, actor.id, type, 'Customer cancelled the visit.', now)
      break
    case 'issue':
      if (booking.offerId) closeOffer(booking, 'paused', now)
      booking.paused = true
      state.issues.push({
        bookingId: booking.id, actorId: actor.id, stage: booking.stage, at: now,
        reason: text(command.reason, 'issue description', 500, true)
      })
      record(booking, actor.id, type, 'Booking paused.', now)
      break
    case 'resume': {
      const issue = openIssue(state, booking)
      ensure(booking.paused && issue, 'This visit is not on hold.', 409)
      ensure(issue.actorId === actor.id, 'Only the person who paused this visit can resume it.', 403)
      issue.resolvedAt = now
      booking.paused = false
      if (booking.stage === 'REQUESTED' && !booking.offerId) match(state, booking, now)
      if (booking.stage === 'BIDDING') booking.bidsOpenedRevision = booking.revision
      record(booking, actor.id, type, 'Booking resumed.', now)
      break
    }
  }
}

export function apply(state, actor, command, now = Date.now()) {
  ensure(typeof actor?.id === 'string' && actor.id && ['customer', 'worker'].includes(actor.role),
    'Sign in to continue.', 403)
  ensure(typeof command?.type === 'string', 'Choose a valid action.')
  const next = structuredClone(state)
  const worker = actor.role === 'worker' && currentWorker(next, actor)
  ensure(actor.role === 'customer' || worker, 'Your worker profile is unavailable.', 403)
  if (command.type === 'request') request(next, actor, command, now)
  else if (command.type === 'message') {
    const job = next.bookings.find(b => b.id === command.id)
    ensure(job?.assignedId && (actor.role === 'customer' ? job.customerId : job.assignedId) === actor.id,
      'This conversation is unavailable.', 404)
    ensure(!terminal(job), 'This visit is closed.', 409)
    const messages = job.messages ??= []
    ensure(messages.length < 200, 'The conversation is full.')
    // Chat never changes quote versions or invalidates a concurrent approval.
    messages.push({ role: actor.role, at: now, body: text(command.body, 'message', 500) })
    job.updatedAt = now
  }
  else if (command.type === 'attach' || command.type === 'detach') photos(next, actor, command, now)
  else if (command.type === 'availability') availability(next, worker, command.optedIn, now)
  else if (command.type === 'profile') {
    ensure(worker, 'Only workers can edit their profile.', 403)
    Object.assign(worker, profile({ ...worker, ...command }))
  }
  else change(next, actor, command, now)
  return next
}

// The store checks and keeps the image. This decides who may add or remove one, and when.
function photos(state, actor, { type, id, photo }, now) {
  const booking = state.bookings.find(b => b.id === id)
  ensure(booking && actor.role === 'customer' && booking.customerId === actor.id, 'This booking is unavailable.', 404)
  const list = booking.photos ??= []
  if (type === 'attach') {
    ensure(!['COMPLETED', 'CANCELLED', 'WORK_REPORTED'].includes(booking.stage), 'This repair is finished.', 409)
    if (list.includes(photo)) return
    ensure(list.length < MAX_PHOTOS, 'Add up to ' + MAX_PHOTOS + ' photos.', 409)
    list.push(photo)
  } else {
    ensure(list.includes(photo), 'This photo was already removed.', 409)
    // A price may rest on what the photo showed.
    ensure(!booking.assignedId && !booking.bids?.length && !terminal(booking), 'A worker has priced this job from its photos, so they stay.', 409)
    booking.photos = list.filter(item => item !== photo)
  }
  booking.updatedAt = now
}

function currentWorker(state, actor) {
  return state.workers.find(w => w.id === actor.id && w.active)
}

function openIssue(state, booking) {
  return state.issues.findLast(issue => issue.bookingId === booking.id && !issue.resolvedAt)
}

function visible(state, booking, actor, now) {
  if (actor.role === 'customer') return booking.customerId === actor.id
  if (booking.stage === 'BIDDING') return eligible(state, booking, currentWorker(state, actor), now)
  return [booking.offerId, booking.assignedId].includes(actor.id)
}

function publicBooking(state, booking, actor, demo, now) {
  const result = structuredClone(booking)
  delete result.bidsOpenedRevision
  delete result.released
  delete result.passed
  if (booking.paused) result.canResume = openIssue(state, booking)?.actorId === actor.id
  if (actor.role === 'customer' && ['CHOOSING', 'BIDDING'].includes(booking.stage)) {
    result.eligibleIds = state.workers.filter(w => eligible(state, booking, w, now)).map(w => w.id)
  }
  if (demo) {
    for (const [index, offer] of result.offers.entries()) {
      const prior = result.offers[index - 1]
      if (prior?.round === offer.round && prior.status === 'declined') {
        offer.reason = actor.role === 'worker'
          ? 'The previous worker passed. You’re next among available workers.'
          : 'The previous worker passed. The next available worker received the offer.'
      }
    }
  }
  if (actor.role === 'customer' && booking.stage === 'CHOOSING' && booking.released?.at(-1)?.at === booking.events.at(-1)?.at) {
    result.leftReason = booking.released.at(-1).reason
  }
  if (actor.role === 'worker') {
    delete result.cancelReason
    if (!booking.assignedId) {
      if (!demo) delete result.note
      delete result.customerName
    }
    delete result.customerId
    if (booking.stage === 'BIDDING') {
      result.bidCount = booking.bids.length
      result.passed = (booking.passed ?? []).includes(actor.id)
    }
    if (result.bids) result.bids = result.bids.filter(bid => bid.workerId === actor.id)
    // The worker's timeline starts with their current invitation. Another bidder's price,
    // identity and activity are never part of it, even after a bid is selected.
    const start = result.events.findLastIndex(e =>
      (e.type === 'offer' && e.actorId === actor.id) || e.type === 'openBids')
    result.events = start < 0 ? [] : result.events.slice(start)
      .filter(e => !['bid', 'editBid', 'withdrawBid'].includes(e.type) || e.actorId === actor.id)
  }
  for (const event of result.events) delete event.actorId
  if (!demo || actor.role === 'worker') {
    const workerId = booking.assignedId ?? booking.offerId
    result.offers = result.offers.filter(o => o.workerId === workerId && o.round === booking.round)
    for (const offer of result.offers) delete offer.sequence
  }
  return result
}

function publicWorker(state, worker, own) {
  const { id, name, trade, area, experience = null, bio = '', phone = '', sharePhone = false, photo = null } = worker
  const completed = state.bookings.filter(b => b.assignedId === id && b.stage === 'COMPLETED')
  const reviews = completed.filter(b => b.review).map(b => b.review)
    .sort((a, b) => b.at - a.at).map(({ score, comment }) => ({ score, comment }))
  const reviewCount = reviews.length
  const rating = reviewCount ? Math.round(10 * reviews.reduce((n, r) => n + r.score, 0) / reviewCount) / 10 : null
  return {
    ...(own ? { ...structuredClone(worker), sharePhone } : {}),
    id, name, trade, area, experience, bio, photo, phone: own || sharePhone ? phone : '',
    rating, reviewCount, reviews, completed: completed.length
  }
}

export function project(state, actor, demo = false, now = Date.now()) {
  if (!actor?.id || !['worker', 'customer'].includes(actor.role) ||
      (actor.role === 'worker' && !currentWorker(state, actor))) {
    return { workers: [], bookings: [] }
  }
  const bookings = state.bookings.filter(b => visible(state, b, actor, now))
    .map(b => publicBooking(state, b, actor, demo, now))
  const shared = new Set(bookings.map(b => b.assignedId ?? b.offerId))
  for (const booking of bookings) {
    for (const id of booking.eligibleIds || []) shared.add(id)
    if (booking.stage === 'BIDDING') {
      for (const bid of booking.bids) shared.add(bid.workerId)
    }
  }
  const workers = demo ? structuredClone(state.workers)
    : actor.role === 'worker' ? [publicWorker(state, currentWorker(state, actor), true)]
    : state.workers.filter(w => shared.has(w.id)).map(w => publicWorker(state, w, false))
  return { workers, bookings }
}
