// Runs the app on Cloudflare's own runtime, on this computer, with a temporary database. Nothing is deployed.
// Usage: node scripts/cloudflare.mjs            API, sign-in, photo, rollback and restart checks
//        node scripts/cloudflare.mjs --browser  the same, then the full booking walkthrough
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const data = mkdtempSync(join(tmpdir(), 'localworks-cloudflare-'))
const free = async () => {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  probe.close()
  return port
}
const port = await free()
const origin = 'http://127.0.0.1:' + port
const wrangler = (process.env.LOCALWORKS_WRANGLER || 'npx wrangler@4').split(' ')
let worker

async function start() {
  let log = ''
  worker = spawn(wrangler[0], [...wrangler.slice(1), 'dev', '--ip', '127.0.0.1', '--port', port, '--inspector-port', await free(),
    '--persist-to', data, '--show-interactive-dev-session=false'], { cwd: root, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
  for (const stream of [worker.stdout, worker.stderr]) stream.on('data', chunk => { log += chunk })
  for (let i = 0; i < 240; i++) {
    if (worker.exitCode !== null) break
    if (await fetch(origin + '/api/state').then(reply => reply.ok, () => false)) return
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error('The Worker did not start.\n' + log.slice(-3000))
}
async function stop() {
  if (!worker || worker.exitCode !== null) return
  const ended = once(worker, 'exit')
  process.kill(-worker.pid, 'SIGTERM')
  await ended
}

async function visitor(cookie = '') {
  const client = { cookie }
  client.send = async (path, body, status = 200, headers = {}) => {
    const post = body !== undefined
    const reply = await fetch(origin + '/api/' + path, {
      method: post ? 'POST' : 'GET',
      headers: { Cookie: client.cookie, ...(post ? { Origin: origin, 'Content-Type': 'application/json', 'X-CSRF-Token': client.state.csrf } : {}), ...headers },
      body: post ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    })
    const result = await reply.json()
    assert.equal(reply.status, status, path + ' returned ' + reply.status + ' ' + (result.error || ''))
    client.reply = reply
    if (!reply.ok) return assert.deepEqual(Object.keys(result), ['error']), result
    const set = reply.headers.getSetCookie()[0]
    if (set) client.cookie = (client.setCookie = set).split(';')[0]
    return client.state = result
  }
  client.command = (body, key = crypto.randomUUID(), status) => client.send('command', body, status, { 'Idempotency-Key': key })
  await client.send('state')
  return client
}

// The smallest JPEG the photo rules accept, plus a comment that must not be kept.
function jpeg() {
  const part = (marker, ...bytes) => [0xff, marker, 0, bytes.length + 2, ...bytes]
  return Buffer.from([0xff, 0xd8, ...part(0xfe, ...Buffer.from('private note')), ...part(0xdb, 0, ...Array(64).fill(1)),
    ...part(0xc4, 0, ...Array(17).fill(0)), ...part(0xc0, 8, 0, 8, 0, 8, 1, 1, 0x11, 0), ...part(0xda, 1, 1, 0, 0, 63, 0), 1, 2, 3, 0xff, 0xd9])
}

try {
  await start()
  const page = await fetch(origin + '/')
  assert.equal(page.status, 200)
  for (const [name, value] of Object.entries((await import('../server/shared.mjs')).security)) {
    if (name !== 'Cache-Control') assert.equal(page.headers.get(name), value, name + ' on static pages')
  }
  for (const path of ['/server/index.mjs', '/_headers', '/wrangler.jsonc', '/package.json']) assert.equal((await fetch(origin + path)).status, 404, path)
  assert.equal((await fetch(origin + '/img/tap-800.webp')).headers.get('content-type'), 'image/webp')
  console.log('Pages, pictures and security headers passed')

  const secret = 'a-test-only-password'
  const customer = await visitor()
  assert.match(customer.setCookie, /^localworks-web=.+HttpOnly; SameSite=Strict/)
  assert.equal(customer.reply.headers.get('cache-control'), 'no-store')
  await customer.send('register', { name: 'Devi', role: 'customer', email: 'devi@example.test', password: secret, terms: true }, 403, { Origin: 'https://elsewhere.test' })
  await customer.send('register', { name: 'Devi', role: 'customer', email: 'devi@example.test', password: secret, terms: true }, 403, { 'X-CSRF-Token': 'wrong' })
  await customer.send('register', '{"name":', 400)
  await customer.send('register', JSON.stringify({ name: 'x'.repeat(20000) }), 413)
  await customer.send('nothing', undefined, 404)
  await customer.send('register', { name: 'Devi', role: 'customer', email: 'devi@example.test', password: secret, terms: true })
  assert.equal(customer.state.actor.name, 'Devi')
  const second = await visitor()
  await second.send('register', { name: 'Other', role: 'customer', email: 'DEVI@example.test', password: secret, terms: true }, 409)
  await second.send('login', { role: 'customer', email: 'devi@example.test', password: 'the-wrong-password' }, 401)
  await second.send('login', { role: 'customer', email: 'devi@example.test', password: secret })
  assert.equal(second.state.actor.id, customer.state.actor.id)
  console.log('Registration, sign-in, origin and request checks passed')

  const repairer = await visitor()
  await repairer.send('register', { name: 'Ravi', role: 'worker', trade: 'Plumbing', optedIn: true, email: 'ravi@example.test', password: secret, terms: true })
  await repairer.send('photo', { photo: 'unsupported' }, 400)
  await repairer.send('photo', { photo: 'data:image/jpeg;base64,' + jpeg().toString('base64') })
  const photo = repairer.state.workers.find(item => item.id === repairer.state.actor.id).photo
  const image = await fetch(origin + photo, { headers: { Cookie: repairer.cookie } })
  assert.equal(image.headers.get('content-type'), 'image/jpeg')
  const bytes = Buffer.from(await image.arrayBuffer())
  assert.ok(bytes.length > 100 && !bytes.includes('private note'), 'The photo is stored without its comment')
  assert.equal((await fetch(origin + photo)).status, 401)

  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  const request = { type: 'request', trade: 'Plumbing', task: 'Leaking tap', date, window: '09:00', mode: 'choose' }
  await customer.command(request, 'same-key-1')
  await customer.command(request, 'same-key-1')
  assert.equal(customer.state.bookings.length, 1, 'Repeating a request does not book twice')
  await customer.command({ ...request, task: 'Pipe repair' }, 'same-key-1', 409)
  const booking = customer.state.bookings[0]
  await customer.command({ type: 'hire', id: booking.id, revision: booking.revision, workerId: 'nobody' }, undefined, 409)
  await customer.send('state')
  assert.deepEqual(customer.state.bookings[0], booking, 'A refused change saves nothing')
  await customer.send('attach', { id: booking.id, photo: 'data:image/jpeg;base64,' + jpeg().toString('base64') })
  await customer.command({ type: 'hire', id: booking.id, revision: booking.revision, workerId: repairer.state.actor.id })
  const problem = origin + '/api/jobs/' + booking.id + '/' + customer.state.bookings[0].photos[0]
  assert.equal((await fetch(problem, { headers: { Cookie: repairer.cookie } })).status, 200, 'The invited worker sees the problem')
  assert.equal((await fetch(problem, { headers: { Cookie: second.cookie } })).status, 200)
  assert.equal((await fetch(problem)).status, 401)
  console.log('Photo, booking, repeat and refusal checks passed')

  await stop()
  await start()
  const back = await visitor(customer.cookie)
  assert.equal(back.state.actor.name, 'Devi')
  assert.equal(back.state.bookings.length, 1)
  assert.equal((await fetch(origin + photo, { headers: { Cookie: repairer.cookie } })).status, 200)
  console.log('Accounts, bookings and photos survived a restart')

  if (process.argv.includes('--browser')) {
    await stop()
    rmSync(data, { recursive: true, force: true })
    await start()
    const walk = spawn(process.execPath, ['scripts/browser.cjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, LOCALWORKS_URL: origin + '/' } })
    const [code] = await once(walk, 'exit')
    assert.equal(code, 0, 'Browser walkthrough')
  }
  console.log('PASS LocalWorks on the Cloudflare runtime')
} finally {
  await stop()
  rmSync(data, { recursive: true, force: true })
}
