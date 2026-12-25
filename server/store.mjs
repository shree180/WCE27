import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { apply, makeWorker, project, seed } from './domain.mjs'
import { jobImage, profileImage } from './photo.mjs'
import { reject, TERMS } from './shared.mjs'

const deriveKey = promisify(scrypt)
const hash = value => createHash('sha256').update(value).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const SHARED = 'shared'
const commandFields = {
  request: ['trade', 'area', 'task', 'note', 'description', 'date', 'window', 'mode'],
  availability: ['optedIn'],
  profile: ['experience', 'bio', 'phone', 'sharePhone', 'windows'],
  hire: ['workerId'], openBids: [], closeBids: [],
  bid: ['labour', 'parts', 'scope', 'arrive', 'minutes'], editBid: ['labour', 'parts', 'scope', 'arrive', 'minutes'],
  withdrawBid: [], pass: [], unpass: [], acceptBid: ['workerId', 'total'],
  accept: [], decline: [], withdrawInvite: [], message: ['body'],
  reschedule: ['date', 'window'],
  quote: ['labour', 'parts', 'scope', 'reason'],
  approve: ['version'], reject: ['version'], done: ['version'], confirm: ['version'],
  reopen: ['reason'], release: ['reason'],
  cancel: ['reason'], issue: ['reason'], resume: [], review: ['score', 'comment'],
}

function commandDigest(body) {
  const type = body.type
  if (typeof type !== 'string' || !Object.hasOwn(commandFields, type)) reject(400, 'Choose a supported action.')
  const allowed = ['type', ...commandFields[type]]
  if (!['request', 'availability', 'profile'].includes(type)) allowed.push('id', 'revision')
  const keys = Object.keys(body).sort()
  if (keys.some(key => !allowed.includes(key) ||
    (typeof body[key] === 'object' && !(key === 'experience' && body[key] === null)))) {
    reject(400, 'Check the fields for this action.')
  }
  return hash(JSON.stringify(keys.map(key => [key, body[key]])))
}

export const tables = `
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK(role IN ('customer', 'worker')), salt BLOB NOT NULL, password_hash BLOB NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS profile_photos (
    account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    version TEXT NOT NULL, image BLOB NOT NULL CHECK(length(image) BETWEEN 1 AND 131072)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS job_photos (
    booking TEXT NOT NULL, id TEXT NOT NULL, image BLOB NOT NULL CHECK(length(image) BETWEEN 1 AND 307200),
    PRIMARY KEY(booking, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS agreements (
    account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, version INTEGER NOT NULL, at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY, snapshot TEXT NOT NULL CHECK(json_valid(snapshot))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, csrf TEXT NOT NULL, expires INTEGER NOT NULL,
    workspace TEXT REFERENCES workspaces(id), account TEXT REFERENCES accounts(id), demo_actor TEXT,
    CHECK ((workspace IS NULL AND account IS NULL AND demo_actor IS NULL) OR
           (workspace IS 'shared' AND account IS NOT NULL AND demo_actor IS NULL) OR
           (workspace IS NOT NULL AND workspace != 'shared' AND account IS NULL AND demo_actor IS NOT NULL))
  ) STRICT;
  CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
  CREATE INDEX IF NOT EXISTS session_workspace ON sessions(workspace);
  CREATE TABLE IF NOT EXISTS operations (
    workspace TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    actor TEXT NOT NULL, operation_key TEXT NOT NULL, digest TEXT NOT NULL,
    PRIMARY KEY(workspace, actor, operation_key)
  ) STRICT;
  INSERT OR IGNORE INTO workspaces VALUES ('shared', '{"workers":[],"bookings":[],"issues":[]}');
`

// `db` is the file in sqlite.mjs or the Durable Object in ../cloudflare/worker.mjs.
// Both answer prepare(sql).get() and .run(), and transaction(fn), which undoes everything if fn throws.
export function openStore(db, demoEnabled = false) {
  const { transaction } = db
  let lastCleanup = 0
  let hashesRunning = 0

  function read(id) {
    const row = db.prepare('SELECT snapshot FROM workspaces WHERE id = ?').get(id)
    const data = JSON.parse(row.snapshot)
    if (!Array.isArray(data?.workers) || !Array.isArray(data.bookings) || !Array.isArray(data.issues)) {
      reject(503, 'Stored data could not be loaded. No changes were saved.')
    }
    // Old live bookings retain their existing assignment or offer, but future handoffs
    // are controlled by the customer, including after a decline or reschedule.
    if (!demoEnabled && id === SHARED) {
      for (const booking of data.bookings) {
        booking.mode ??= 'choose'
        booking.bids ??= []
      }
    }
    return data
  }

  function save(id, state) {
    db.prepare('UPDATE workspaces SET snapshot = ? WHERE id = ?').run(JSON.stringify(state), id)
  }

  function findSession(cookie) {
    if (!cookie) return
    const session = db.prepare(
      'SELECT s.*, a.name, a.role FROM sessions s LEFT JOIN accounts a ON a.id = s.account ' +
      'WHERE token_hash = ? AND expires > ?'
    ).get(hash(cookie), Date.now())
    if (session && (session.account || Boolean(session.demo_actor) === demoEnabled)) return session
  }

  function requireSession({ cookie, csrf }) {
    const session = findSession(cookie)
    if (!session) reject(401, 'Your session ended. Reload to continue.')
    if (csrf !== session.csrf) reject(403, 'Your view changed. Reload before trying again.')
    return session
  }

  const agreed = account => db.prepare('SELECT version FROM agreements WHERE account = ?').get(account)?.version >= TERMS

  function agree(account) {
    db.prepare('INSERT INTO agreements VALUES (?, ?, ?) ON CONFLICT(account) DO UPDATE SET version = excluded.version, at = excluded.at')
      .run(account, TERMS, Date.now())
  }

  function actorFor(session, state) {
    if (session.account) return { id: session.account, name: session.name, role: session.role, terms: agreed(session.account) }
    if (!session.demo_actor) return null
    if (session.demo_actor === 'customer') return { id: 'customer', name: 'Customer', role: 'customer' }
    const worker = state.workers.find(w => w.id === session.demo_actor)
    if (!worker) reject(400, 'Choose a worker from this demo.')
    return { id: worker.id, name: worker.name, role: 'worker' }
  }

  function view(session, state = session.workspace ? read(session.workspace) : null) {
    const actor = actorFor(session, state)
    const demo = Boolean(session.demo_actor)
    const data = actor ? project(state, actor, demo) : { workers: [], bookings: [] }
    return { body: { actor, demo, csrf: session.csrf, ...data } }
  }

  function issueSession(account = null) {
    const now = Date.now()
    if (now - lastCleanup > 900_000) {
      db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now)
      db.prepare('DELETE FROM workspaces WHERE id <> ? AND NOT EXISTS (SELECT 1 FROM sessions WHERE workspace = workspaces.id)').run(SHARED)
      lastCleanup = now
    }
    const demo = !account && demoEnabled
    const workspace = account ? SHARED : demo ? randomUUID() : null
    if (demo) db.prepare('INSERT INTO workspaces VALUES (?, ?)').run(workspace, JSON.stringify(seed()))
    const cookie = token()
    const maxAge = demo ? 7 * 86400 : 86400
    db.prepare('INSERT INTO sessions (token_hash, csrf, expires, workspace, account, demo_actor) VALUES (?, ?, ?, ?, ?, ?)')
      .run(hash(cookie), token(), now + maxAge * 1000, workspace, account, demo ? 'customer' : null)
    return { ...view(findSession(cookie)), cookie, maxAge }
  }

  async function credentials(route, body) {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const { password, role } = body
    if (email.length > 254 || !/^[^\s@\u0000-\u001F]+@[^\s@\u0000-\u001F]+\.[^\s@\u0000-\u001F]+$/.test(email)) {
      reject(400, 'Enter a valid email.')
    }
    if (typeof password !== 'string' || !password.trim() || password.length > 128) {
      reject(400, 'Enter a password up to 128 characters.')
    }
    const register = route === 'register'
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const id = randomUUID()
    let worker
    if ((register || !demoEnabled || role !== undefined) && !['customer', 'worker'].includes(role)) {
      reject(400, 'Choose customer or worker.')
    }
    if (register) {
      if (body.terms !== true) reject(400, 'Read and accept the terms to create an account.')
      if (password.length < 10) reject(400, 'Use at least 10 characters for your password.')
      if (!name || name.length > 60 || /[\u0000-\u001F<>@]/.test(name)) reject(400, 'Enter a display name up to 60 characters.')
      if (role === 'worker') worker = makeWorker(id, name, body.trade, body.optedIn, body)
    }

    if (hashesRunning >= 4) reject(429, 'Sign-in is busy. Try again in a minute.')
    const account = !register && db.prepare('SELECT * FROM accounts WHERE email = ?').get(email)
    const salt = account?.salt ?? randomBytes(16)
    hashesRunning++
    try {
      // Pay the same scrypt cost even for unknown login emails.
      const digest = await deriveKey(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
      if (register) return { id, email, name, role, worker, salt, digest }
      if (!account || !timingSafeEqual(digest, account.password_hash) || (role && role !== account.role)) {
        reject(401, 'Check your sign-in type, email and password.')
      }
      return { id: account.id }
    } finally {
      hashesRunning--
    }
  }

  function register({ id, email, name, role, worker, salt, digest }) {
    if (db.prepare('SELECT 1 FROM accounts WHERE email = ?').get(email)) {
      reject(409, 'This email is already registered. Try signing in.')
    }
    db.prepare('INSERT INTO accounts (id, name, email, role, salt, password_hash) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, name, email, role, salt, digest)
    agree(id)
    if (worker) {
      const state = read(SHARED)
      state.workers.push(worker)
      save(SHARED, state)
    }
  }

  function command(session, body, key) {
    if (!session.workspace) reject(401, 'Sign in to manage bookings.')
    if (!key || !/^[A-Za-z0-9_.:-]{8,128}$/.test(key)) reject(400, 'Provide a unique Idempotency-Key for this action.')
    const state = read(session.workspace)
    const actor = actorFor(session, state)
    const digest = commandDigest(body)
    if (session.account && !actor.terms) reject(403, 'Accept the latest terms to continue.')
    const scope = [session.workspace, actor.id, key]
    const prior = db.prepare('SELECT digest FROM operations WHERE workspace = ? AND actor = ? AND operation_key = ?').get(...scope)
    if (prior) {
      if (prior.digest !== digest) reject(409, 'This action key was already used for a different request.')
      // Return only the actor's current projection, even if their permissions changed since the first call.
      return view(session, state)
    }
    const input = !demoEnabled && body.type === 'request' && body.mode === undefined
      ? { ...body, mode: 'choose' } : body
    const next = apply(state, actor, input)
    save(session.workspace, next)
    if (body.type === 'cancel') db.prepare('DELETE FROM job_photos WHERE booking = ?').run(body.id)
    db.prepare('INSERT INTO operations VALUES (?, ?, ?, ?)').run(...scope, digest)
    return view(session, next)
  }

  function demoChange(session, route, body) {
    if (!demoEnabled || !session.demo_actor) reject(403, 'This action is unavailable.')
    if (route === 'reset') {
      save(session.workspace, seed())
      db.prepare('DELETE FROM operations WHERE workspace = ?').run(session.workspace)
    }
    const id = route === 'reset' ? 'customer' : body.id
    if (typeof id !== 'string') reject(400, 'Select a demo profile.')
    session.demo_actor = id
    session.csrf = token()
    const result = view(session)
    db.prepare('UPDATE sessions SET demo_actor = ?, csrf = ? WHERE token_hash = ?').run(id, session.csrf, session.token_hash)
    return result
  }

  function updatePhoto(session, body) {
    if (!session.account || session.role !== 'worker') reject(403, 'Sign in as a worker to edit this photo.')
    if (Object.keys(body).length !== 1 || !Object.hasOwn(body, 'photo')) reject(400, 'Choose one profile photo.')
    const state = read(SHARED)
    const worker = state.workers.find(w => w.id === session.account && w.active)
    if (!worker) reject(403, 'Your worker profile is unavailable.')
    if (body.photo === null) {
      db.prepare('DELETE FROM profile_photos WHERE account = ?').run(worker.id)
      worker.photo = null
    } else {
      const bytes = profileImage(body.photo)
      const version = randomUUID()
      db.prepare('INSERT INTO profile_photos VALUES (?, ?, ?) ON CONFLICT(account) ' +
        'DO UPDATE SET version = excluded.version, image = excluded.image').run(worker.id, version, bytes)
      worker.photo = '/api/photos/' + worker.id + '/' + version
    }
    save(SHARED, state)
    return view(session, state)
  }

  // A customer adds or removes a picture of the problem. The id comes from the picture itself, so a repeated upload adds nothing.
  function attach(session, body) {
    if (!session.account) reject(401, 'Sign in to add a photo.')
    const { id, photo, remove } = body
    if (Object.keys(body).length !== 2 || typeof id !== 'string' || (photo === undefined) === (remove === undefined)) {
      reject(400, 'Choose one photo.')
    }
    const state = read(SHARED)
    const actor = actorFor(session, state)
    if (!actor.terms) reject(403, 'Accept the latest terms to continue.')
    const image = photo !== undefined && jobImage(photo)
    const key = image ? hash(image).slice(0, 32) : remove
    const next = apply(state, actor, { type: image ? 'attach' : 'detach', id, photo: key })
    if (image) db.prepare('INSERT OR IGNORE INTO job_photos VALUES (?, ?, ?)').run(id, key, image)
    else db.prepare('DELETE FROM job_photos WHERE booking = ? AND id = ?').run(id, key)
    save(SHARED, next)
    return view(session, next)
  }

  // Whoever can see the job can see its photos, and nobody else.
  function jobPhoto(cookie, booking, id) {
    return transaction(() => {
      const session = findSession(cookie)
      if (!session?.account) reject(401, 'Sign in to see this photo.')
      const row = view(session).body.bookings.some(b => b.id === booking && b.photos?.includes(id)) &&
        db.prepare('SELECT image FROM job_photos WHERE booking = ? AND id = ?').get(booking, id)
      if (!row) reject(404, 'Photo unavailable.')
      return row.image
    }, false)
  }

  function photo(cookie, account, version) {
    return transaction(() => {
      const session = findSession(cookie)
      if (!session?.account) reject(401, 'Sign in to see this profile.')
      const path = '/api/photos/' + account + '/' + version
      if (!view(session).body.workers.some(w => w.id === account && w.photo === path)) {
        reject(404, 'Photo unavailable.')
      }
      const row = db.prepare('SELECT image FROM profile_photos WHERE account = ? AND version = ?').get(account, version)
      if (!row) reject(404, 'Photo unavailable.')
      return row.image
    }, false)
  }

  async function handle(route, context, body) {
    if (route === 'state') {
      return transaction(() => {
        const current = findSession(context.cookie)
        return current ? view(current) : issueSession()
      }, !context.cookie)
    }
    let account
    if (route === 'register' || route === 'login') {
      requireSession(context)
      account = await credentials(route, body)
    }
    return transaction(() => {
      const session = requireSession(context)
      if (route === 'command') return command(session, body, context.key)
      if (route === 'photo') return updatePhoto(session, body)
      if (route === 'attach') return attach(session, body)
      if (route === 'terms') {
        if (!session.account) reject(401, 'Sign in to accept the terms.')
        if (body.accept !== true) reject(400, 'Accept the terms to continue.')
        agree(session.account)
        return view(session)
      }
      if (route === 'switch' || route === 'reset') return demoChange(session, route, body)
      if (route === 'register') register(account)
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(session.token_hash)
      if (session.demo_actor) db.prepare('DELETE FROM workspaces WHERE id = ?').run(session.workspace)
      return issueSession(account?.id)
    })
  }

  return { handle, photo, jobPhoto, close: db.close }
}
