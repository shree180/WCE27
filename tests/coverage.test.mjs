import { strict as assert } from 'node:assert'
import { once } from 'node:events'
import { test } from 'node:test'
import { createApp } from '../server/index.mjs'

async function demo(t) {
  const server = createApp({ databasePath: ':memory:', publicOrigin: '', demoEnabled: true })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const origin = 'http://127.0.0.1:' + server.address().port
  const initial = await fetch(origin + '/api/state')
  const cookie = initial.headers.get('set-cookie').split(';')[0]
  let state = await initial.json()
  async function send(route, body, { status = 200, key = crypto.randomUUID(), discard = false } = {}) {
    const response = await fetch(origin + '/api/' + route, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, origin, 'Content-Type': 'application/json', 'X-CSRF-Token': state.csrf, 'Idempotency-Key': key },
      body: JSON.stringify(body),
    })
    assert.equal(response.status, status, body?.type ?? route)
    if (discard) return response.body.cancel()
    const data = await response.json()
    if (response.ok) state = data
    return data
  }
  return {
    read: () => send('state'),
    as: id => send('switch', { id }),
    post: (body, options) => send('command', body, options),
    act(type, fields = {}, status = 200) {
      const { id, revision } = state.bookings[0]
      return send('command', { type, id, revision, ...fields }, { status })
    },
  }
}

function visit(trade = 'Plumbing', task = 'Leaking tap', note = '') {
  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  return { type: 'request', trade, task, note, date, window: '09:00' }
}

test('discarded response, state refresh and identical retry retain one booking and one turn', async t => {
  const client = await demo(t)
  const request = visit()
  const key = crypto.randomUUID()
  await client.post(request, { key, discard: true })
  const restored = await client.read()
  assert.equal(restored.bookings.length, 1)
  assert.equal(restored.bookings[0].offers.length, 1)
  assert.deepEqual(await client.post(request, { key }), restored)
  await client.post({ ...request, note: 'Different' }, { key, status: 409 })
  assert.deepEqual(await client.read(), restored)
})

test('each demo trade receives only its own request and the saved note fits exactly', async t => {
  const client = await demo(t)
  const cases = [
    ['Plumbing', 'Leaking tap', 'w01'],
    ['Electrical', 'Switch or socket repair', 'w03'],
    ['Carpentry', 'Cupboard repair', 'w05'],
  ]
  const note = 'The tap leaks at the base.'.padStart(500, 'x')
  await client.post(visit('Plumbing', 'Leaking tap', note + '!'), { status: 400 })
  for (const [trade, task] of cases) await client.post(visit(trade, task, trade === 'Plumbing' ? note : ''))
  for (const [trade, task, worker] of cases) {
    const { bookings } = await client.as(worker)
    assert.equal(bookings.length, 1)
    assert.equal(bookings[0].trade, trade)
    assert.equal(bookings[0].task, task)
    assert.equal(bookings[0].note, trade === 'Plumbing' ? note : '')
    assert.equal(bookings[0].offerId, worker)
  }
})

test('a declined increase, a decrease and a scope-only revision all block completion until approved', async t => {
  const client = await demo(t)
  await client.post(visit())
  await client.as('w01')
  assert.deepEqual((await client.act('decline')).bookings, [])
  const [offer] = (await client.as('w02')).bookings
  assert.equal(offer.offers.length, 1)
  assert.equal(offer.offers[0].workerId, 'w02')
  await client.act('accept')
  await client.act('quote', { labour: 500, parts: 150 })
  await client.as('customer')
  await client.act('approve', { version: 1 })
  await client.as('w02')
  await client.act('quote', { labour: 500, parts: 200, reason: 'New washer kit' })
  await client.act('done', { version: 1 }, 409)
  await client.as('customer')
  const [declined] = (await client.act('reject', { version: 2 })).bookings
  assert.equal(declined.approvedVersion, null)
  assert.equal(declined.lastApprovedVersion, 1)
  await client.act('cancel', {}, 409)
  await client.as('w02')
  await client.act('done', { version: 1 }, 409)
  await client.act('quote', { labour: 500, parts: 100, reason: 'Smaller kit' })
  await client.act('done', { version: 3 }, 409)
  await client.as('customer')
  await client.act('approve', { version: 3 })
  await client.as('w02')
  await client.act('quote', { labour: 500, parts: 100, scope: 'Replace the washer', reason: 'Specify the part' })
  await client.act('done', { version: 3 }, 409)
  const [pending] = (await client.as('customer')).bookings
  assert.deepEqual(pending.quotes.map(q => q.total), [650, 700, 600, 600])
  assert.equal(pending.approvedVersion, null)
  assert.equal(pending.quotes[1].rejected, true)
  await client.act('approve', { version: 4 })
  await client.as('w02')
  await client.act('done', { version: 4 })
  await client.as('customer')
  const privateReason = 'Fictional private report'
  await client.act('issue', { reason: privateReason })
  await client.act('confirm', { version: 4 }, 409)
  const [paused] = (await client.as('w02')).bookings
  assert.equal(paused.paused, true)
  assert.equal(paused.receipt, null)
  assert.ok(!JSON.stringify(paused).includes(privateReason))
})
