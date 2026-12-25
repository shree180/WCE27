import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';

function temporaryDatabase() {
  const path = mkdtempSync(join(tmpdir(), 'localworks-'));
  return { databasePath: join(path, 'test.sqlite'), remove: () => rmSync(path, { recursive: true }) };
}

async function serve(t, options = {}) {
  const { createApp } = await import('../server/index.mjs');
  const server = createApp({ databasePath: ':memory:', demoEnabled: true, publicOrigin: '', ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const stop = () => new Promise(resolve => server.close(resolve));
  t.after(() => server.listening ? stop() : undefined);
  return { origin: 'http://127.0.0.1:' + server.address().port, stop };
}

async function browser({ origin }, initialCookie = '') {
  const client = { cookie: initialCookie };
  async function send(path, body, status = 200, headers = {}) {
    const post = body !== undefined;
    const response = await fetch(origin + '/api/' + path, {
      method: post ? 'POST' : 'GET',
      headers: {
        Cookie: client.cookie,
        ...(post ? { Origin: origin, 'Content-Type': 'application/json', 'X-CSRF-Token': client.state.csrf } : {}),
        ...headers,
      },
      body: post ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const result = await response.json();
    assert.equal(response.status, status, path + ' returned ' + response.status + ' ' + (result.error || ''));
    if (!response.ok) {
      assert.ok(result.error);
      assert.deepEqual(Object.keys(result), ['error']);
      return result;
    }
    if (response.headers.has('set-cookie')) {
      client.setCookie = response.headers.get('set-cookie');
      client.cookie = client.setCookie.split(';')[0];
    }
    client.state = result;
    return result;
  }
  client.send = send;
  client.read = () => send('state');
  client.command = (body, key = crypto.randomUUID(), status) =>
    send('command', body, status, { 'Idempotency-Key': key });
  await client.read();
  return client;
}

function repair() {
  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  return { type: 'request', trade: 'Plumbing', task: 'Repair kitchen tap', date, window: '09:00' };
}

const account = { name: 'Devi', role: 'customer', email: 'devi@example.test', password: 'a-test-only-password', terms: true };

test('the web root serves only public assets and uses a restrictive content policy', async t => {
  const { origin } = await serve(t);
  const page = await fetch(origin + '/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  for (const path of ['/server/index.mjs', '/assets/..%2f..%2fserver/index.mjs', '/data/localworks.sqlite', '/.env']) {
    assert.equal((await fetch(origin + path)).status, 404);
  }
  const head = await fetch(origin + '/fonts/familjen-latin.woff2', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'font/woff2');
  assert.equal(await head.text(), '');
  const state = await fetch(origin + '/api/state');
  assert.equal(state.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(origin + '/api/logout')).status, 405);
});

test('demo survives SQLite restart, while a second browser gets a separate workspace', async t => {
  const { databasePath, remove } = temporaryDatabase();
  const options = { databasePath };
  const first = await serve(t, options);
  const a = await browser(first);
  assert.equal(a.state.demo, true);
  assert.equal(a.state.actor.role, 'customer');
  assert.match(a.setCookie, /HttpOnly/i);
  assert.match(a.setCookie, /SameSite=Strict/i);
  assert.ok(a.state.csrf.length >= 32);
  await a.command(repair());
  await a.send('switch', { id: 'w01' });
  assert.equal(a.state.actor.role, 'worker');
  await first.stop();
  const reopened = await serve(t, options);
  // Windows locks SQLite files until both servers have closed. Hooks run in registration order.
  t.after(remove);
  const resumed = await browser(reopened, a.cookie);
  assert.equal(resumed.state.actor.id, 'w01');
  assert.equal(resumed.state.bookings.length, 1);
  const b = await browser(reopened);
  assert.deepEqual(b.state.bookings, []);
  await b.command(repair());
  await resumed.send('reset', {});
  assert.deepEqual(resumed.state.bookings, []);
  assert.equal(resumed.state.actor.role, 'customer');
  assert.equal((await b.read()).bookings.length, 1);
});

test('invalid origin, token, content type, JSON, key and stale tab fail without changing state', async t => {
  const a = await browser(await serve(t));
  const anotherTab = a.state.csrf;
  await a.send('reset', {}, 403, { Origin: 'https://localworks.invalid' });
  await a.send('reset', {}, 403, { 'X-CSRF-Token': 'forged' });
  await a.send('reset', {}, 415, { 'Content-Type': 'text/plain' });
  await a.send('reset', 'bad json', 400);
  await a.send('reset', [], 400);
  await a.send('command', { note: 'x'.repeat(65536) }, 413);
  await a.send('command', repair(), 400);
  await a.send('switch', { id: 'other-account' }, 400);
  await a.send('switch', { id: 'w01' });
  await a.send('reset', {}, 403, { 'X-CSRF-Token': anotherTab });
  assert.equal((await a.read()).actor.id, 'w01');
  assert.deepEqual(a.state.bookings, []);
});

test('concurrent retries commit once, changed input conflicts, failed actions consume no keys', async t => {
  const a = await browser(await serve(t));
  const request = repair();
  await Promise.all([a.command(request, 'unique-001'), a.command(request, 'unique-001')]);
  await a.command({ ...request, task: 'Different task' }, 'unique-001', 409);
  assert.equal((await a.read()).bookings.length, 1);
  await a.command({ ...request, trade: 'Unknown' }, 'unique-002', 400);
  await a.command({ ...request, window: '15:00' }, 'unique-002');
  assert.equal(a.state.bookings.length, 2);
});

test('a command cannot supply nested data, an identity, an assignment or a server-calculated total', async t => {
  const a = await browser(await serve(t));
  for (const detail of [{ extra: { task: 'untrusted' } }, { role: 'worker' }, { assignedId: 'w02' }, { total: 500 }]) {
    await a.command({ ...repair(), ...detail }, crypto.randomUUID(), 400);
  }
  assert.deepEqual((await a.read()).bookings, []);
});

test('JSON amounts cannot disguise fractions or scientific notation as whole rupees', async t => {
  const a = await browser(await serve(t));
  await a.command(repair());
  await a.send('switch', { id: 'w01' });
  const { id } = a.state.bookings[0];
  await a.command({ type: 'accept', id, revision: 1 });
  for (const labour of ['5e2', '500.0', '500.000000000000001']) {
    const raw = '{"id":"' + id + '","revision":2,"type":"quote","parts":0,"labour":' + labour + '}';
    await a.command(raw, crypto.randomUUID(), 400);
  }
  assert.equal((await a.read()).bookings[0].quotes.length, 0);
  await a.command({ type: 'quote', id, revision: 2, labour: '500', parts: 0 });
  assert.equal(a.state.bookings[0].quotes[0].total, 500);
});

test('operation keys follow the demo actor through desk switches and forget previous runs on reset', async t => {
  const a = await browser(await serve(t));
  const request = repair();
  await a.command(request, 'same-key');
  const { id, revision } = a.state.bookings[0];
  const decline = { type: 'decline', id, revision };
  await a.send('switch', { id: 'w01' });
  await a.command(decline, 'same-key');
  await a.send('switch', { id: 'w02' });
  assert.equal(a.state.bookings[0].revision, 2);
  await a.send('switch', { id: 'w01' });
  await a.command(decline, 'same-key');
  assert.deepEqual(a.state.bookings, []);
  await a.send('switch', { id: 'customer' });
  await a.command(request, 'same-key');
  assert.equal(a.state.bookings.length, 1);
  assert.equal(a.state.bookings[0].offerId, 'w02');
  await a.send('reset', {});
  await a.command(request, 'same-key');
  assert.equal(a.state.bookings[0].offerId, 'w01');
});

test('a new session purges expired demo data without deleting the signed-in workspace', async t => {
  const { databasePath, remove } = temporaryDatabase();
  const app = await serve(t, { databasePath });
  const user = await browser(app);
  await user.send('register', account);
  await user.command(repair());
  const demo = await browser(app);
  await demo.command(repair());
  await app.stop();
  const db = new DatabaseSync(databasePath);
  db.exec('UPDATE sessions SET expires = 0 WHERE demo_actor IS NOT NULL');
  db.close();
  const next = await serve(t, { databasePath });
  t.after(remove);
  const fresh = await browser(next, demo.cookie);
  assert.notEqual(fresh.cookie, demo.cookie);
  assert.deepEqual(fresh.state.bookings, []);
  assert.equal((await browser(next, user.cookie)).state.bookings.length, 1);
  await next.stop();
  const storage = new DatabaseSync(databasePath, { readOnly: true });
  try {
    assert.equal(storage.prepare('SELECT count(*) AS n FROM workspaces').get().n, 2);
    assert.equal(storage.prepare('SELECT count(*) AS n FROM operations').get().n, 1);
  } finally {
    storage.close();
  }
});

test('registration leaves the demo behind, rotates sessions, and logout revokes access', async t => {
  const app = await serve(t);
  const a = await browser(app);
  const originalCookie = a.cookie;
  await a.command(repair());
  await a.send('register', account);
  assert.notEqual(a.cookie, originalCookie);
  assert.equal(a.state.demo, false);
  assert.deepEqual(a.state.workers, []);
  assert.deepEqual(a.state.bookings, []);
  assert.equal(a.state.actor.name, account.name);
  assert.equal(a.state.actor.email, undefined);
  await a.send('switch', { id: 'w01' }, 403);
  await a.send('reset', {}, 403);
  const signedIn = a.cookie;
  const user = a.state.actor;
  await a.send('logout', {});
  assert.ok(a.state.demo);
  assert.ok((await browser(app, signedIn)).state.demo);
  await a.send('login', { email: account.email, password: 'wrong password' }, 401);
  await a.send('login', { email: account.email.toUpperCase(), password: account.password });
  assert.deepEqual(a.state.actor, user);
});

test('demo-disabled guests need authentication and cannot use synthetic identities', async t => {
  const a = await browser(await serve(t, { demoEnabled: false }));
  assert.equal(a.state.demo, false);
  assert.equal(a.state.actor, null);
  assert.deepEqual(a.state.workers, []);
  await a.command(repair(), 'guest-action', 401);
  await a.send('switch', { id: 'w01' }, 404);
  await a.send('reset', {}, 404);
  await a.send('register', { ...account, role: 'admin' }, 400);
  await a.send('register', { ...account, password: 'short' }, 400);
  await a.send('register', { ...account, role: 'worker', trade: 'Unknown' }, 400);
  await a.send('register', account);
  assert.equal(a.state.actor.role, 'customer');
  await a.send('logout', {});
  assert.equal(a.state.actor, null);
  await a.send('register', account, 409);
});

test('authentication attempts are throttled independently of normal reads', async t => {
  const guest = await browser(await serve(t, { demoEnabled: false }));
  for (let i = 0; i < 12; i++) {
    await guest.send('login', { email: 'invalid' }, 400);
  }
  await guest.send('login', { email: 'invalid' }, 429);
  assert.equal((await guest.read()).actor, null);
});

test('shared workers opt in explicitly, customers see only their own jobs, two clients cannot both claim', async t => {
  const app = await serve(t, { demoEnabled: false });
  const [customer, other, worker, secondDevice] = await Promise.all(Array.from({ length: 4 }, () => browser(app)));
  const profile = { ...account, name: 'Anil', email: 'anil@example.test', role: 'worker', trade: 'Plumbing' };
  await customer.send('register', account);
  await other.send('register', { ...account, name: 'Tara', email: 'tara@example.test' });
  await worker.send('register', profile);
  assert.equal(worker.state.workers.length, 1);
  assert.equal(worker.state.workers[0].optedIn, false);
  await worker.command({ type: 'availability', optedIn: true });
  await secondDevice.send('login', { role: 'customer', email: profile.email, password: profile.password }, 401);
  await secondDevice.send('login', { role: 'worker', email: profile.email, password: profile.password });
  await customer.command(repair(), 'one-booking');
  const [choice] = customer.state.bookings;
  assert.equal(choice.stage, 'CHOOSING');
  assert.deepEqual((await worker.read()).bookings, []);
  await customer.command({ type: 'hire', id: choice.id, revision: choice.revision, workerId: worker.state.actor.id });
  assert.deepEqual((await other.read()).bookings, []);
  const [offer] = (await worker.read()).bookings;
  assert.equal(offer.id, customer.state.bookings[0].id);
  const accept = { type: 'accept', id: offer.id, revision: offer.revision };
  await worker.command(accept, 'claim-offer');
  await secondDevice.command(accept, 'claim-offer');
  await secondDevice.command(accept, 'stale-offer', 409);
  assert.equal((await customer.read()).bookings[0].revision, offer.revision + 1);
  assert.ok(!JSON.stringify(customer.state).includes(profile.email));
});

test('two SQLite connections race for a job, revise its price, then agree on the same receipt', async t => {
  const { databasePath, remove } = temporaryDatabase();
  const first = await serve(t, { databasePath });
  const second = await serve(t, { databasePath });
  t.after(remove);
  const customer = await browser(first);
  const worker = await browser(second);
  await customer.send('register', account);
  await worker.send('register', {
    ...account, role: 'worker', trade: 'Plumbing', optedIn: true, name: 'Anil', email: 'anil@example.test',
  });
  await customer.command(repair());
  const { id } = customer.state.bookings[0];
  const claim = async origin => {
    const response = await fetch(origin + '/api/command', {
      method: 'POST',
      headers: {
        Origin: origin, Cookie: worker.cookie, 'X-CSRF-Token': worker.state.csrf,
        'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({ type: 'accept', id, revision: 1 }),
    });
    await response.json();
    return response.status;
  };
  const claims = await Promise.all([claim(first.origin), claim(second.origin)]);
  assert.deepEqual(claims.sort(), [200, 409]);
  await worker.command({ type: 'quote', id, revision: 2, labour: 500, parts: 150 });
  const approve = { type: 'approve', id, revision: 3, version: 1 };
  await customer.command(approve, 'approval-1');
  await worker.command({ type: 'quote', id, revision: 4, labour: 500, parts: 200, reason: 'New washer' });
  await customer.command(approve, 'approval-1');
  assert.equal(customer.state.bookings[0].approvedVersion, null);
  await customer.command(approve, 'late-approval', 409);
  await worker.command({ type: 'done', id, revision: 5, version: 1 }, 'not-approved', 409);
  await customer.command({ type: 'approve', id, revision: 5, version: 2 });
  await worker.command({ type: 'done', id, revision: 6, version: 2 });
  await customer.command({ type: 'confirm', id, revision: 7, version: 2 });
  const { quotes, receipt } = customer.state.bookings[0];
  assert.deepEqual(quotes.map(q => q.total), [650, 700]);
  assert.equal(receipt.total, 700);
  assert.deepEqual((await worker.read()).bookings[0].receipt, receipt);
});

test('default marketplace persists bids across restarts and rechecks assignment and profile access', async t => {
  const { databasePath, remove } = temporaryDatabase();
  const config = { databasePath, demoEnabled: undefined };
  const first = await serve(t, config);
  const [customer, worker, rival] = await Promise.all([browser(first), browser(first), browser(first)]);
  assert.equal(customer.state.actor, null);
  assert.equal(customer.state.demo, false);
  await customer.send('register', account);
  const details = { ...account, role:'worker', trade:'Plumbing', optedIn:true };
  await worker.send('register', { ...details, name:'Sunil', email:'sunil@example.test', phone:'+910000000000' });
  await rival.send('register', { ...details, name:'Tara', email:'tara@example.test' });
  await customer.send('photo', {photo:null}, 403);
  await worker.send('photo', {photo:'unsupported'}, 400);
  await worker.command({ type:'profile', experience:9, sharePhone:false });
  await customer.command({ ...repair(), description:'Sink leak', note:'Private' });
  const [{id,revision}] = customer.state.bookings;
  assert.equal(customer.state.workers.find(w=>w.id===worker.state.actor.id).phone,'');
  await customer.command({id,revision,type:'openBids'});
  const bid={id,revision:revision+1,type:'bid',labour:500,parts:150,scope:'New washer'};
  await Promise.all([worker.command(bid),rival.command({...bid,labour:470})]);
  assert.equal((await worker.read()).bookings[0].bids.length,1);
  assert.equal(worker.state.bookings[0].note,undefined);
  assert.equal(worker.state.bookings[0].description,'Sink leak');
  await first.stop();
  const next=await serve(t,config);
  t.after(remove);
  const c=await browser(next,customer.cookie);
  const w=await browser(next,worker.cookie);
  assert.equal(c.state.bookings[0].bids.length,2);
  const choice={type:'acceptBid',id,revision:c.state.bookings[0].revision,workerId:w.state.actor.id};
  await c.command(choice,'choose-bid-1');
  await c.command(choice,'choose-bid-1');
  const [quote]=c.state.bookings[0].quotes;
  assert.equal(quote.total,650);
  assert.equal(quote.approved,false);
  assert.equal((await w.read()).bookings[0].note,'Private');
  assert.deepEqual((await browser(next,rival.cookie)).state.bookings,[]);
  const message={type:'message',id,revision:w.state.bookings[0].revision,body:'See you at noon'};
  await w.command(message,'message-key');
  await w.command(message,'message-key');
  assert.equal((await c.read()).bookings[0].messages.length,1);
  await w.command({type:'done',id,revision:message.revision,version:1},'premature-done',409);
});

test('static code is compressed only for clients that accept gzip, including HEAD', async t => {
  const { origin } = await serve(t, {databasePath: ':memory:'})
  const get = (enc, method = 'GET') => fetch(origin + '/booking.js', {
    method, headers: { 'Accept-Encoding': enc }
  })
  const plain = await get('gzip;q=0, identity')
  assert.equal(plain.headers.get('content-encoding'), null)
  assert.equal(plain.headers.get('vary'), 'Accept-Encoding')
  const packed = await get('gzip, deflate')
  assert.equal(packed.headers.get('content-encoding'), 'gzip')
  assert.ok(Number(packed.headers.get('content-length')) < Number(plain.headers.get('content-length')) / 2)
  assert.equal(await packed.text(), await plain.text())
  const head = await get('gzip', 'HEAD')
  assert.equal(head.headers.get('content-length'), packed.headers.get('content-length'))
  assert.equal(await head.text(), '')
})

test('Cloudflare sends the same security headers as this server', async () => {
  const { security } = await import('../server/shared.mjs');
  const lines = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').split('\n').filter(line => line.startsWith('  '));
  const { 'Cache-Control': perFile, ...expected } = security;
  assert.deepEqual(Object.fromEntries(lines.map(line => line.trim().split(/: (.*)/s, 2))), expected);
});

test('unchanged static files are revalidated without sending them again', async t => {
  const { origin } = await serve(t, {databasePath: ':memory:'})
  for (const path of ['/booking.js', '/fonts/familjen-latin.woff2']) {
    const get = (headers = {}, method = 'GET') => fetch(origin + path, { method, headers })
    const first = await get()
    const etag = first.headers.get('etag')
    assert.match(etag, /^W\/"[\w-]+"$/)
    assert.ok((await first.arrayBuffer()).byteLength > 0)
    for (const method of ['GET', 'HEAD']) {
      const again = await get({ 'If-None-Match': '"other", ' + etag }, method)
      assert.equal(again.status, 304)
      assert.equal(again.headers.get('etag'), etag)
      assert.equal((await again.arrayBuffer()).byteLength, 0)
    }
    assert.equal((await get({ 'If-None-Match': '"stale"' })).status, 200)
  }
})

test('job photos and terms are enforced by the server, not only the page', async t => {
  const server = await serve(t, { demoEnabled: false });
  const [customer, worker, stranger] = await Promise.all([browser(server), browser(server), browser(server)]);
  await customer.send('register', { ...account, terms: undefined }, 400);
  await customer.send('register', { ...account, terms: 'yes' }, 400);
  await customer.send('register', account);
  assert.equal(customer.state.actor.terms, true);
  await worker.send('register', { ...account, role: 'worker', trade: 'Plumbing', optedIn: true, name: 'Anil', email: 'anil@example.test' });
  await stranger.send('register', { ...account, role: 'worker', trade: 'Electrical', optedIn: true, name: 'Tara', email: 'tara@example.test' });
  await customer.command({ ...repair(), mode: 'choose' });
  const { id } = customer.state.bookings[0];
  const jpeg = (width, height, extra = 0) => {
    const part = (marker, ...bytes) => [0xff, marker, bytes.length + 2 >> 8, bytes.length + 2 & 255, ...bytes];
    return 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, ...part(0xe1, ...Buffer.from('GPS 18.53, 73.84')), ...part(0xdb, 0, ...Array(64).fill(1)),
      ...part(0xc4, 0, ...Array(17).fill(0)), ...part(0xc0, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0),
      ...part(0xda, 1, 1, 0, 0, 63, 0), 1, 2, 3, ...Array(extra).fill(7), 0xff, 0xd9]).toString('base64');
  };
  await customer.send('attach', { id, photo: jpeg(1280, 960) });
  await customer.send('attach', { id, photo: jpeg(1280, 960) });
  const [photo] = customer.state.bookings[0].photos;
  assert.equal(customer.state.bookings[0].photos.length, 1);
  await customer.send('attach', { id, photo: jpeg(1281, 960) }, 400);
  await customer.send('attach', { id, photo: jpeg(1280, 960, 300 * 1024) }, 400);
  await customer.send('attach', { id, photo: jpeg(1280, 960, 320 * 1024) }, 413);
  await customer.send('attach', { id, photo: 'data:image/png;base64,abcd' }, 400);
  await customer.send('attach', { id }, 400);
  await worker.send('attach', { id, photo: jpeg(10, 10) }, 404);
  const open = client => fetch(server.origin + '/api/jobs/' + id + '/' + photo, { headers: { Cookie: client.cookie } });
  assert.equal((await open(worker)).status, 404, 'not before the job is shared with them');
  await customer.command({ type: 'openBids', id, revision: 1 });
  const image = await open(worker);
  assert.equal(image.headers.get('content-type'), 'image/jpeg');
  assert.ok(!Buffer.from(await image.arrayBuffer()).includes('GPS'), 'location is removed');
  assert.equal((await open(stranger)).status, 404, 'another trade cannot see it');
  assert.equal((await open({ cookie: '' })).status, 401);
  await customer.command({ type: 'cancel', id, revision: 2 });
  assert.equal((await open(customer)).status, 404, 'cancelling deletes the photos');
});

test('someone who has not accepted the current terms can look but not book', async t => {
  const db = temporaryDatabase();
  t.after(db.remove);
  const server = await serve(t, { demoEnabled: false, databasePath: db.databasePath });
  const customer = await browser(server);
  await customer.send('register', account);
  const raw = new DatabaseSync(db.databasePath);
  raw.exec('UPDATE agreements SET version = 0');
  raw.close();
  await customer.read();
  assert.equal(customer.state.actor.terms, false);
  await customer.command(repair(), undefined, 403);
  await customer.send('terms', { accept: 'yes' }, 400);
  await customer.send('terms', { accept: true });
  await customer.command({ ...repair(), mode: 'choose' });
  assert.equal(customer.state.bookings.length, 1);
});
