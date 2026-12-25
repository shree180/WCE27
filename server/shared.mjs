// Rules both servers follow: Node in index.mjs, and Cloudflare in ../cloudflare/worker.mjs.
export const actions = new Set(['command', 'photo', 'attach', 'terms', 'register', 'login', 'logout'])
export const bodyLimit = route => ({ photo: 176, attach: 410 }[route] ?? 16) * 1024
export const photoRoute = /^photos\/([a-f0-9-]{36})\/([a-f0-9-]{36})$/
export const jobPhotoRoute = /^jobs\/(LW-\d{1,9})\/([a-f0-9]{32})$/
// Raise this when public/terms.js changes in a way people must agree to again.
export const TERMS = 1

// ../public/_headers repeats these for the files Cloudflare serves by itself. A test keeps the two the same.
export const security = {
  'Content-Security-Policy': [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cache-Control': 'no-store',
}

export function reject(status, message, extra) {
  throw Object.assign(new Error(message), { status, ...extra })
}

// Read a JSON object from the request's chunks, stopping as soon as it grows past the limit.
export async function readJson(type, length, chunks, limit) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(type ?? '')) {
    reject(415, 'Send UTF-8 JSON with Content-Type application/json.')
  }
  if (Number(length) > limit) reject(413, 'Request is too large.')
  const parts = []
  let size = 0
  for await (const chunk of chunks) {
    size += chunk.length
    if (size > limit) reject(413, 'Request is too large.')
    parts.push(chunk)
  }
  let value
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts))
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

export function rateLimiter() {
  const counts = new Map()
  let reset = Date.now() + 60_000
  return (visitor, route) => {
    const now = Date.now()
    if (now >= reset) {
      counts.clear()
      reset = now + 60_000
    }
    const usage = counts.get(visitor) ?? { total: 0, auth: 0 }
    counts.set(visitor, usage)
    const auth = route === 'login' || route === 'register'
    if (++usage.total > 240 || (auth && ++usage.auth > 12)) {
      reject(429, 'Too many attempts. Try again in a minute.', { retryAfter: Math.ceil((reset - now) / 1000) })
    }
  }
}

// Cookies, the CSRF token and the repeat key a request carries.
export function readContext(header, cookieName) {
  const cookies = (header('cookie') ?? '').split(';').map(part => part.trim())
  return {
    cookie: cookies.find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1),
    csrf: header('x-csrf-token') ?? undefined,
    key: header('idempotency-key') ?? undefined,
  }
}

export const sessionCookie = (name, { cookie, maxAge }, secure) =>
  name + '=' + cookie + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + (secure ? '; Secure' : '')

export function explain(error) {
  if (error.status) return [error.status, error.message]
  if (error.code === 'ERR_SQLITE_ERROR' || /SQLITE_/.test(error.message)) {
    return [503, 'Storage is unavailable. Reload and retry the same action.']
  }
  console.error('LocalWorks request failed:', error.code || error.name)
  return [500, 'Could not complete this action. Refresh and try again.']
}
