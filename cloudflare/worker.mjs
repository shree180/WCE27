// LocalWorks on Cloudflare. The files in ../public are served by Cloudflare itself; only /api/ reaches this code.
// One Durable Object holds the shared workspace. It runs one copy at a time with its own SQLite database,
// so two people booking at the same moment always see the same data.
import { Buffer } from 'node:buffer'
import { DurableObject } from 'cloudflare:workers'
import { openStore, tables } from '../server/store.mjs'
import { actions, bodyLimit, explain, jobPhotoRoute, photoRoute, rateLimiter, readContext, readJson, reject, security, sessionCookie } from '../server/shared.mjs'

const toSql = value => ArrayBuffer.isView(value)
  ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : value
const fromSql = value => value instanceof ArrayBuffer ? Buffer.from(value) : value

function openStorage(storage) {
  storage.transactionSync(() => storage.sql.exec(tables))
  const rows = (text, values) => storage.sql.exec(text, ...values.map(toSql)).toArray()
  return {
    prepare: text => ({
      run: (...values) => { rows(text, values) },
      get(...values) {
        const [row] = rows(text, values)
        return row && Object.fromEntries(Object.entries(row).map(([key, value]) => [key, fromSql(value)]))
      },
    }),
    transaction: fn => storage.transactionSync(fn),
    close() {},
  }
}

export class LocalWorks extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.store = openStore(openStorage(ctx.storage))
    this.limit = rateLimiter()
  }

  async fetch(request) {
    try {
      return await this.answer(request)
    } catch (error) {
      const [status, message] = explain(error)
      return Response.json({ error: message }, { status, headers: {
        ...security, ...(error.retryAfter && { 'Retry-After': error.retryAfter }), ...(error.allow && { Allow: error.allow }),
      } })
    }
  }

  async answer(request) {
    const { protocol, hostname, origin, pathname } = new URL(request.url)
    const secure = protocol === 'https:'
    if (!secure && !['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) reject(403, 'Open LocalWorks over HTTPS.')
    const sender = request.headers.get('origin')
    if ((request.method === 'POST' || sender) && sender !== origin) {
      reject(403, 'Open this page on the LocalWorks origin and try again.')
    }
    const route = pathname.slice('/api/'.length)
    this.limit(request.headers.get('cf-connecting-ip'), route)
    const photo = photoRoute.exec(route) ?? jobPhotoRoute.exec(route)
    if (!photo && route !== 'state' && !actions.has(route)) reject(404, 'No such endpoint.')
    const method = route === 'state' || photo ? 'GET' : 'POST'
    if (request.method !== method) reject(405, 'Use ' + method + ' for this endpoint.', { allow: method })

    const body = method === 'POST' ? await readJson(request.headers.get('content-type'),
      request.headers.get('content-length'), request.body ?? [], bodyLimit(route)) : undefined
    const cookieName = secure ? '__Host-localworks' : 'localworks-web'
    const context = readContext(name => request.headers.get(name), cookieName)
    if (photo) {
      return new Response(this.store[route.startsWith('jobs/') ? 'jobPhoto' : 'photo'](context.cookie, photo[1], photo[2]), { headers: { ...security, 'Content-Type': 'image/jpeg' } })
    }
    const result = await this.store.handle(route, context, body)
    const headers = new Headers(security)
    if (result.cookie) headers.set('Set-Cookie', sessionCookie(cookieName, result, secure))
    return Response.json(result.body, { headers })
  }
}

export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    // The object is created near the first visitor. The hint keeps it in Asia, close to Shivaji Nagar.
    return env.WORKSPACE.get(env.WORKSPACE.idFromName('shared'), { locationHint: 'apac' }).fetch(request)
  },
}
