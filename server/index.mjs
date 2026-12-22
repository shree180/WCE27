import { readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { extname, isAbsolute, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openStore, reject } from './store.mjs'

const root = fileURLToPath(new URL('../public/', import.meta.url))
const database = fileURLToPath(new URL('../data/localworks.sqlite', import.meta.url))
const bodyLimit = 16 * 1024
const actions = new Set(['command', 'photo', 'register', 'login', 'logout'])
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.avif': 'image/avif',
}

function securityHeaders(res) {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; '))
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Cache-Control', 'no-store')
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

// Compress static text only. The catalogue stays off the initial page.
const compress = promisify(gzip)
function acceptsGzip(header = '') {
  return header.split(',').some(value => {
    const [encoding, weight = 'q=1'] = value.trim().toLowerCase().split(/\s*;\s*/)
    return encoding === 'gzip' && Number(weight.replace(/^q=/, '')) > 0
  })
}

async function staticFile(path, req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') reject(405, 'Use GET or HEAD for public files.')
  const asset = path === '/' ? 'index.html' : path.slice(1)
  const type = types[extname(asset)]
  if (!type || !/^(?:[\w-]+\/)*[\w-][\w.-]*$/.test(asset)) reject(404, 'File not found.')
  let contents
  try {
    const file = await realpath(join(root, asset))
    const name = relative(root, file)
    if (isAbsolute(name) || name.startsWith('..')) reject(404, 'File not found.')
    contents = await readFile(file)
  } catch (error) {
    if (['ENOENT', 'EISDIR', 'ENOTDIR', 'EACCES'].includes(error.code)) reject(404, 'File not found.')
    throw error
  }
  // The browser asks each time, but an unchanged file costs one short reply instead of a download.
  // The tag is weak because gzip and plain copies share it.
  const etag = 'W/"' + createHash('sha256').update(contents).digest('base64url').slice(0, 22) + '"'
  res.setHeader('ETag', etag)
  res.setHeader('Cache-Control', 'no-cache')
  const compressible = contents.length >= 1024 && type.startsWith('text/')
  if (compressible) res.setHeader('Vary', 'Accept-Encoding')
  if ((req.headers['if-none-match'] ?? '').split(',').some(value => value.trim() === etag)) {
    res.writeHead(304)
    return res.end()
  }
  if (compressible) {
    if (acceptsGzip(req.headers['accept-encoding'])) {
      contents = await compress(contents)
      res.setHeader('Content-Encoding', 'gzip')
    }
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': contents.length })
  res.end(req.method === 'HEAD' ? undefined : contents)
}

async function parseBody(req, limit) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) {
    reject(415, 'Send UTF-8 JSON with Content-Type application/json.')
  }
  if (Number(req.headers['content-length']) > limit) reject(413, 'Request is too large.')
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) reject(413, 'Request is too large.')
    chunks.push(chunk)
  }
  let value
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    value = JSON.parse(text, (key, item, context) => {
      // Check the original spelling before floating-point rounding hides a decimal or exponent.
      if (typeof item === 'number' && (!Number.isSafeInteger(item) || !/^\d+$/.test(context.source))) {
        reject(400, 'Use whole numbers written with digits only.')
      }
      return item
    })
  } catch (error) {
    if (error.status) throw error
    reject(400, 'Send valid JSON.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) reject(400, 'Send one JSON object.')
  return value
}

function rateLimiter() {
  const counts = new Map()
  let reset = Date.now() + 60_000
  return (ip, route, res) => {
    const now = Date.now()
    if (now >= reset) {
      counts.clear()
      reset = now + 60_000
    }
    const usage = counts.get(ip) ?? { total: 0, auth: 0 }
    counts.set(ip, usage)
    const auth = route === 'login' || route === 'register'
    if (++usage.total > 240 || (auth && ++usage.auth > 12)) {
      res.setHeader('Retry-After', Math.ceil((reset - now) / 1000))
      reject(429, 'Too many attempts. Try again in a minute.')
    }
  }
}

function checkOrigin(req, canonical) {
  const host = req.headers.host?.toLowerCase()
  const port = req.socket.localPort === 80 ? '' : ':' + req.socket.localPort
  const allowed = canonical ? [canonical.host] : ['127.0.0.1', 'localhost', '[::1]'].map(name => name + port)
  if (!allowed.includes(host)) reject(403, 'Use the configured LocalWorks host.')
  const origin = canonical?.origin ?? 'http://' + host
  if ((req.method === 'POST' || req.headers.origin) && req.headers.origin !== origin) {
    reject(403, 'Open this page on the LocalWorks origin and try again.')
  }
}

export function createApp({
  databasePath = process.env.DATABASE_PATH || database,
  demoEnabled = false,
  publicOrigin = process.env.PUBLIC_ORIGIN,
} = {}) {
  const canonical = publicOrigin ? new URL(publicOrigin) : null
  if (canonical && (!['http:', 'https:'].includes(canonical.protocol) || canonical.origin !== publicOrigin)) {
    throw new Error('PUBLIC_ORIGIN must be an HTTP(S) origin without a trailing slash.')
  }
  const secure = canonical?.protocol === 'https:'
  const cookieName = secure ? '__Host-localworks' : 'localworks-web'
  const store = openStore(databasePath, demoEnabled)
  const limit = rateLimiter()
  const config = { requestTimeout: 20_000, headersTimeout: 10_000, maxHeaderSize: 16_384 }
  const server = createServer(config, async (req, res) => {
    securityHeaders(res)
    try {
      checkOrigin(req, canonical)
      const path = req.url.split('?')[0]
      if (!path.startsWith('/api/')) return await staticFile(path, req, res)
      const route = path.slice(5)
      limit(req.socket.remoteAddress, route, res)
      const photo = /^photos\/([a-f0-9-]{36})\/([a-f0-9-]{36})$/.exec(route)
      if (!photo && route !== 'state' && !actions.has(route) &&
          !(demoEnabled && ['reset', 'switch'].includes(route))) reject(404, 'No such endpoint.')
      const method = route === 'state' || photo ? 'GET' : 'POST'
      if (req.method !== method) {
        res.setHeader('Allow', method)
        reject(405, 'Use ' + method + ' for this endpoint.')
      }
      const body = method === 'POST' ? await parseBody(req, route === 'photo' ? 176 * 1024 : bodyLimit) : undefined
      const cookies = (req.headers.cookie ?? '').split(';').map(part => part.trim())
      const context = {
        cookie: cookies.find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1),
        csrf: req.headers['x-csrf-token'],
        key: req.headers['idempotency-key'],
      }
      if (photo) {
        const data = store.photo(context.cookie, photo[1], photo[2])
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': data.length })
        return res.end(data)
      }
      const result = await store.handle(route, context, body)
      if (result.cookie) {
        res.setHeader('Set-Cookie', cookieName + '=' + result.cookie +
          '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + result.maxAge + (secure ? '; Secure' : ''))
      }
      json(res, 200, result.body)
    } catch (error) {
      req.resume()
      if (res.destroyed || res.headersSent) return
      if (error.status === 413) res.setHeader('Connection', 'close')
      if (error.status) return json(res, error.status, { error: error.message })
      if (error.code === 'ERR_SQLITE_ERROR') {
        return json(res, 503, { error: 'Storage is unavailable. Reload and retry the same action.' })
      }
      console.error('LocalWorks request failed:', error.code || error.name)
      json(res, 500, { error: 'Could not complete this action. Refresh and try again.' })
    }
  })
  server.on('close', store.close)
  return server
}

if (import.meta.main ?? (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)) {
  const port = Number(process.env.PORT ?? 4396)
  const host = process.env.HOST || '127.0.0.1'
  const server = createApp()
  server.listen(port, host, () => {
    console.log('LocalWorks listening on ' + (process.env.PUBLIC_ORIGIN || 'http://' + host + ':' + server.address().port))
  })
  process.once('SIGINT', () => server.close())
  process.once('SIGTERM', () => server.close())
}
