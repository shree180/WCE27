import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, project, seed } from '../server/domain.mjs'
import { bookingContent, clearBookingDrafts, quoteProblem, quoteTotal } from '../public/booking.js'
import { escape } from '../public/catalogue.js'
import { icon } from '../public/icons.js'

const customer = { role: 'customer', id: 'customer', name: 'Priya' }
const asha = { role: 'worker', id: 'w01', name: 'Asha' }
const ravi = { role: 'worker', id: 'w02', name: 'Ravi' }
const initial = { labour: 500, parts: 150, scope: 'Replace tap washer' }
const revision = { labour: 500, parts: 200, reason: 'New washer kit' }
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

function request(fields = {}) {
  const now = Date.now()
  return apply(seed(), customer, {
    type: 'request', trade: 'Plumbing', task: 'Leaking tap', note: 'The tap leaks at the base.',
    window: '09:00', date: new Date(now + 2 * 86_400_000).toISOString().slice(0, 10), ...fields
  }, now)
}

function send(state, actor, type, fields = {}) {
  const [{ id, revision, quotes }] = state.bookings
  const version = quotes.at(-1)?.version
  return apply(state, actor, { type, id, revision, version, ...fields })
}

function page(state, actor, demo = true) {
  const view = project(state, actor, demo)
  return bookingContent(view.bookings[0], { actor, demo, ...view }, { escape, icon })
}

function quoted() {
  const offered = send(request(), asha, 'decline')
  const accepted = send(offered, ravi, 'accept')
  return send(accepted, ravi, 'quote', initial)
}

test('an invitation protects contact details until it is accepted, and can be declined', () => {
  const state = send(request({mode:'choose',description:'Replace the seal'}),customer,'hire',{workerId:asha.id})
  const offer = page(state,asha,false)
  assert.match(plain(page(state,customer,false)), /Visit requested/)
  assert.match(plain(offer), /Leaking tap.*Direct invitation.*9–11 am IST Shivaji Nagar.*Replace the seal.*Visit fee ₹0.*If you decline.*Accept visit Decline offer/)
  assert.doesNotMatch(offer,/The tap leaks|Priya|Switch to|name="reason"/)
  const passed = send(state,asha,'decline')
  assert.equal(passed.bookings[0].stage,'CHOOSING')
  assert.equal(project(passed,asha).bookings.length,0)
  const invited = send(passed,customer,'hire',{workerId:ravi.id})
  assert.doesNotMatch(page(invited,ravi,false),/Asha/)
  const accepted = send(invited,ravi,'accept')
  assert.match(page(accepted,ravi,false),/The tap leaks at the base/)
})

test('local arithmetic and validation mirror whole-rupee and changed-scope rules', () => {
  assert.equal(quoteTotal('1', '0'), 1)
  assert.equal(quoteTotal('1', '99998'), 99999)
  assert.equal(quoteTotal('500', '150'), 650)
  for (const bad of [['', '0'], ['0', '500'], ['1', '-1'], ['1.5', '0'], ['1', '99999'], ['1e3', '0']]) {
    assert.equal(quoteTotal(...bad), null)
  }
  assert.equal(quoteProblem({ ...initial, scope: '  Replace  tap\nwasher ', reason: 'Only spaces' }, initial)[0], 'scope')
  assert.equal(quoteProblem({ ...initial, parts: 180, reason: ' ' }, initial)[0], 'reason')
  assert.equal(quoteProblem({ ...initial, ...revision }, initial), undefined)
})

test('customer sees the approved baseline and reason before the decision, worker cannot finish', () => {
  const approved = send(quoted(), customer, 'approve')
  const editor = page(approved, ravi)
  assert.match(editor, /Mark work done/)
  assert.match(editor, /name="parts" value="150"/)
  assert.match(editor, /name="reason" required/)
  const next = send(approved, ravi, 'quote', revision)
  const text = plain(page(next, customer))
  const parts = [
    'Ravi’s revised quote', '₹700 +₹50', 'Ravi’s reason New washer kit', 'Approved Quote 1 Proposed',
    'Labour ₹500 ₹500 Parts ₹150 ₹200 Visit fee ₹0 ₹0 Total ₹650 ₹700',
    'Work is on hold until you approve.', 'Approve ₹700 Decline revision'
  ]
  let position = -1
  for (const part of parts) {
    const index = text.indexOf(part)
    assert.ok(index > position, part)
    position = index
  }
  assert.doesNotMatch(page(next, ravi), /Mark work done|data-action="approve"/)
  assert.doesNotMatch(page(next, customer), /data-action="cancel"/)
  const rejected = send(next, customer, 'reject')
  assert.match(plain(page(rejected, customer)), /Revision declined .*Work is on hold. The earlier approval no longer applies/)
  assert.doesNotMatch(page(rejected, ravi), /Mark work done/)
  assert.match(page(rejected, customer), /Pause booking/)
  const lower = send(rejected, ravi, 'quote', { labour: 500, parts: 90, reason: 'Lower parts cost' })
  assert.match(plain(page(lower, customer)), /₹590 −₹60.*Parts ₹150 ₹90.*Total ₹650 ₹590/)
  assert.match(plain(page(lower, customer)), /Quote 2 · Declined.*Quote 1 · Approved/)
})

test('scope-only and redistributed costs require a new decision even with no increase', () => {
  const approved = send(quoted(), customer, 'approve')
  const scope = send(approved, ravi, 'quote', { ...initial, scope: 'Replace two washers', reason: 'Second washer needed' })
  const text = plain(page(scope, customer))
  assert.match(text, /₹650 Same total.*Scope changed/)
  assert.match(text, /Approved work Replace tap washer Proposed work Replace two washers/)
  assert.match(text, /Approve ₹650 Decline revision/)
  const split = send(approved, ravi, 'quote', { labour: 450, parts: 200, reason: 'Updated breakdown' })
  assert.match(plain(page(split, customer)), /Labour ₹500 ₹450 Parts ₹150 ₹200/)
  assert.doesNotMatch(page(split, customer), /Scope changed/)
})

test('a revision before any approval shows the real decision on the earlier proposal', () => {
  const first = quoted()
  const rejected = send(first, customer, 'reject')
  for (const [state, label] of [[first, 'No decision'], [rejected, 'Declined']]) {
    const text = plain(page(send(state, ravi, 'quote', revision), customer))
    assert.ok(text.includes('Previous Quote 1 · ' + label))
    assert.doesNotMatch(text, /you approved|Last approved/)
    assert.match(text, /Cancel booking/)
  }
})

test('only customer confirmation produces a shared, identical itemised work record', () => {
  const proposed = send(send(quoted(), customer, 'approve'), ravi, 'quote', revision)
  const approved = send(proposed, customer, 'approve')
  const reported = send(approved, ravi, 'done')
  assert.match(plain(page(reported, customer)), /Check the repair.*Confirm completion/)
  assert.doesNotMatch(page(reported, ravi), /Confirm completion|Shared work record/)
  const completed = send(reported, customer, 'confirm')
  const record = actor => page(completed, actor).split('<div class="bk-paper bk-receipt">')[1].split('<div class="bk-actions">')[0]
  assert.equal(record(customer), record(ravi))
  assert.match(plain(record(ravi)), /Work receipt LW-1001 Work completed.*Approved quote 2.*Replace tap washer.*Labour ₹500 Parts ₹200 Visit fee ₹0 Total ₹700 Ravi marked work done .*IST Priya confirmed completion .*IST LocalWorks records the agreed price/)
  assert.match(page(completed, customer), /data-again="LW-1001"/)
  assert.doesNotMatch(page(completed, ravi), /Book again/)
})

test('pausing blocks both sides while an unmatched visit offers recovery on the same booking', () => {
  const held = send(quoted(), customer, 'issue', { reason: 'Private note' })
  for (const actor of [ravi, customer]) {
    const html = page(held, actor)
    assert.match(plain(html), /Booking paused .*resume/i)
    assert.doesNotMatch(html, /Private note|Send revision|Approve ₹|Cancel booking|Report an issue/)
  }
  const unmatched = send(send(request(), asha, 'decline'), ravi, 'decline')
  const html = page(unmatched, customer)
  assert.match(html, /All available workers declined/)
  assert.match(html, /data-command="reschedule"/)
  assert.match(html, /The tap leaks at the base/)
  assert.match(html, /Cancel booking/)
})

test('the editor isolates drafts by actor, booking, creation and revision and escapes user input', t => {
  const state = send(send(request({ task: '<b>Tap</b>', note: 'x'.repeat(500) }), asha, 'decline'), ravi, 'accept')
  const [{ id, createdAt, revision }] = state.bookings
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const storage = {
    getItem(key) { return this[key] ?? null },
    removeItem(key) { delete this[key] },
    unrelated: 'untouched'
  }
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage, configurable: true })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  const key = (...values) => 'LocalWorks:quote:' + JSON.stringify(values)
  const draft = JSON.stringify({ scope: 'Draft </textarea>', labour: '120', parts: '4', reason: '' })
  storage[key(asha.id, id, createdAt, revision)] = draft
  storage[key(ravi.id, 'LW-1002', createdAt, revision)] = draft
  storage[key(ravi.id, id, createdAt - 1, revision)] = draft
  storage[key(ravi.id, id, createdAt, revision - 1)] = draft
  assert.doesNotMatch(page(state, ravi), /Draft|<b>Tap/)
  storage[key(ravi.id, id, createdAt, revision)] = draft
  assert.match(page(state, ravi), /Draft &lt;\/textarea&gt;/)
  assert.match(page(state, ravi), /₹124/)
  assert.doesNotMatch(page(state, customer), /Draft/)
  clearBookingDrafts()
  assert.doesNotMatch(page(state, ravi), /Draft/)
  assert.equal(storage.unrelated, 'untouched')
})
test('timeline lists earlier events in order without disclosing previous workers',()=>{
  const sent=send(request(),asha,'decline');
  const timeline=plain(page(sent,customer)).split('Activity').at(-1);
  assert.match(timeline,/Visit requested.*Visit offered.*Worker declined.*Visit offered/);
  assert.doesNotMatch(page(sent,ravi),/Asha/);
  assert.doesNotMatch(page(sent,customer,false),/Asha/);
});
test('a formal pause keeps the pending quote readable and offers no decision',()=>{
  const paused=send(quoted(),customer,'issue',{reason:'Check terms'});
  const text=plain(page(paused,customer));
  assert.match(text,/Booking paused.*Replace tap washer.*Pending approval ₹650/);
  assert.doesNotMatch(text,/Approve ₹|Decline quote|Cancel booking/);
});

test('pause preserves the decision beside the price, and resuming cannot approve a declined change', () => {
  const approved = send(quoted(), customer, 'approve')
  const proposed = send(approved, ravi, 'quote', revision)
  const declined = send(proposed, customer, 'reject')
  for (const [state, label] of [[approved, 'Approved quote ₹650'], [proposed, 'Pending approval ₹700'], [declined, 'Declined quote ₹700']]) {
    const held = send(state, customer, 'issue', { reason: 'Check terms' })
    for (const actor of [customer, ravi]) {
      const html = page(held, actor)
      const decision = plain(html.split('class="bk-decision"')[1].split('</section>')[0])
      assert.ok(decision.includes(label), decision)
      assert.match(decision, /Work is on hold/)
      assert.doesNotMatch(html, /data-action="(done|approve|reject)"/)
    }
    if (state !== declined) continue
    const resumed = send(held, customer, 'resume')
    assert.equal(resumed.bookings[0].stage, 'TERMS_DECLINED')
    assert.match(plain(page(resumed, customer)), /Revision declined.*Declined quote ₹700/)
    assert.doesNotMatch(page(resumed, ravi), /Mark work done/)
    assert.match(page(resumed, ravi), /Change quote/)
    assert.throws(() => send(resumed, ravi, 'done'))
  }
})
