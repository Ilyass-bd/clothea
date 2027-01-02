// The server: a Cloudflare Worker with a D1 (SQLite) database. It only handles /api/*.
import { adviceApi } from './advice-api.js'
import { guard } from './guard.js'
import settings from '../site.config.json' with { type: 'json' }
import { checkNote, checkOrder, findVariant, statuses, withPromo } from '../shared/rules.js'
import { alert } from './alerts.js'

const day = 86_400_000
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const sha256 = async (value) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))

/** Compares hashes so the answer time does not reveal the password. */
async function isOwner(request, env) {
  if (!env.OWNER_KEY) return false
  // Headers only carry plain letters, so the page encodes the password (accents, Arabic).
  let given
  try { given = decodeURIComponent((request.headers.get('Authorization') ?? '').replace(/^Bearer /, '')) } catch { return false }
  const [a, b] = await Promise.all([sha256(given), sha256(env.OWNER_KEY)])
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0
}

async function soldOut(env) {
  const { results } = await env.DB.prepare('SELECT key FROM sold_out').all()
  return results.map((r) => r.key)
}

async function createOrder(request, env, now, notify) {
  const raw = await request.text()
  if (raw.length > 8_000) return json({ error: 'too-large' }, 413)
  let body
  try { body = JSON.parse(raw) } catch { return json({ error: 'invalid', fields: [] }, 400) }
  // Robots fill the hidden field; they are told all went well and nothing is saved.
  if (body?.website) return json({ ok: true }, 201)
  const { order, errors } = checkOrder(withPromo(settings, now), body)
  if (errors) return json({ error: 'invalid', fields: errors }, 400)
  const gone = await soldOut(env)
  const missing = order.lines.filter((l) => gone.includes(l.key)).map((l) => l.key)
  if (missing.length) return json({ error: 'sold-out', keys: missing }, 409)

  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM orders WHERE phone = ? AND created_at > ?').bind(order.phone, now - 600_000).first()
  if (recent.n >= 3) return json({ error: 'too-many' }, 429)

  // Personal details are not kept for ever.
  await env.DB.prepare('DELETE FROM orders WHERE created_at < ?').bind(now - 90 * day).run()
  const code = crypto.randomUUID()
  const saved = await env.DB.prepare('INSERT INTO orders (code, created_at, status, phone, data) VALUES (?, ?, ?, ?, ?) RETURNING id')
    .bind(code, now, 'new', order.phone, JSON.stringify(order)).first()
  // No name, phone or address: those stay in the owner area.
  await notify(`New order ${saved.id}: ${order.total} DH, ${order.method}.`)
  return json({ id: saved.id, code, order }, 201)
}

async function createNote(request, env, now, notify) {
  const raw = await request.text()
  if (raw.length > 6_000) return json({ error: 'too-large' }, 413)
  let body
  try { body = JSON.parse(raw) } catch { return json({ error: 'invalid', fields: [] }, 400) }
  if (body?.website) return json({ ok: true }, 201)
  const { note, errors } = checkNote(body)
  if (errors) return json({ error: 'invalid', fields: errors }, 400)

  // Messages without a phone share one, wider, limit.
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM notes WHERE phone = ? AND created_at > ?').bind(note.phone, now - 600_000).first()
  if (recent.n >= (note.phone ? 3 : 20)) return json({ error: 'too-many' }, 429)

  await env.DB.prepare('DELETE FROM notes WHERE created_at < ?').bind(now - 180 * day).run()
  const code = crypto.randomUUID()
  const saved = await env.DB.prepare('INSERT INTO notes (code, created_at, status, phone, data) VALUES (?, ?, ?, ?, ?) RETURNING id')
    .bind(code, now, 'new', note.phone, JSON.stringify(note)).first()
  await notify(`New ${note.kind}, message ${saved.id}.`)
  return json({ id: saved.id, code }, 201)
}

export async function handle(request, env, now = Date.now(), ctx) {
  const { pathname, origin } = new URL(request.url)
  // The customer does not wait for Telegram, and a failed alert never loses an order.
  const notify = async (text) => {
    const sending = alert(env, `${text}\n${origin}/#/owner`)
    if (ctx) ctx.waitUntil(sending)
    else await sending
  }
  const route = `${request.method} ${pathname}`

  if (route === 'POST /api/orders') return createOrder(request, env, now, notify)
  if (route === 'POST /api/notes') return createNote(request, env, now, notify)
  // The sender reads the shop's answer with the secret code they received.
  const sent = route.match(/^GET \/api\/notes\/([0-9a-f-]{36})$/)
  if (sent) {
    const row = await env.DB.prepare('SELECT id, status, reply FROM notes WHERE code = ?').bind(sent[1]).first()
    return row ? json(row) : json({ error: 'not-found' }, 404)
  }
  if (route === 'GET /api/shop') return json({ soldOut: await soldOut(env) })
  // The customer follows their order with the secret code they received.
  const track = route.match(/^GET \/api\/orders\/([0-9a-f-]{36})$/)
  if (track) {
    const row = await env.DB.prepare('SELECT id, status FROM orders WHERE code = ?').bind(track[1]).first()
    return row ? json(row) : json({ error: 'not-found' }, 404)
  }

  if (!pathname.startsWith('/api/owner/')) return json({ error: 'not-found' }, 404)
  if (!(await isOwner(request, env))) return json({ error: 'password' }, 401)

  if (route === 'GET /api/owner/orders') {
    const { results } = await env.DB.prepare('SELECT id, created_at, status, data FROM orders ORDER BY id DESC LIMIT 500').all()
    return json(results.map((r) => ({ id: r.id, createdAt: r.created_at, status: r.status, ...JSON.parse(r.data) })))
  }
  if (route === 'GET /api/owner/notes') {
    const { results } = await env.DB.prepare('SELECT id, created_at, status, reply, data FROM notes ORDER BY id DESC LIMIT 500').all()
    return json(results.map((r) => ({ id: r.id, createdAt: r.created_at, status: r.status, reply: r.reply, ...JSON.parse(r.data) })))
  }
  const answer = route.match(/^(PATCH|DELETE) \/api\/owner\/notes\/(\d+)$/)
  if (answer?.[1] === 'DELETE') {
    await env.DB.prepare('DELETE FROM notes WHERE id = ?').bind(Number(answer[2])).run()
    return json({ ok: true })
  }
  if (answer) {
    const { status, reply } = await request.json().catch(() => ({}))
    if (!['new', 'done'].includes(status) || typeof reply !== 'string') return json({ error: 'invalid' }, 400)
    const row = await env.DB.prepare('UPDATE notes SET status = ?, reply = ? WHERE id = ? RETURNING id, status, reply').bind(status, reply.trim().slice(0, 800), Number(answer[2])).first()
    return row ? json(row) : json({ error: 'not-found' }, 404)
  }
  if (route === 'PUT /api/owner/stock') {
    const { key, soldOut: gone } = await request.json().catch(() => ({}))
    if (!findVariant(settings, key) || typeof gone !== 'boolean') return json({ error: 'invalid' }, 400)
    await env.DB.prepare(gone ? 'INSERT OR IGNORE INTO sold_out (key) VALUES (?)' : 'DELETE FROM sold_out WHERE key = ?').bind(key).run()
    return json({ soldOut: await soldOut(env) })
  }
  const change = route.match(/^(PATCH|DELETE) \/api\/owner\/orders\/(\d+)$/)
  if (change?.[1] === 'PATCH') {
    const { status } = await request.json().catch(() => ({}))
    if (!statuses.includes(status)) return json({ error: 'invalid' }, 400)
    const row = await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ? RETURNING id, status').bind(status, Number(change[2])).first()
    return row ? json(row) : json({ error: 'not-found' }, 404)
  }
  if (change) {
    await env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(Number(change[2])).run()
    return json({ ok: true })
  }
  return json({ error: 'not-found' }, 404)
}

// The advice chat touches neither the database nor the owner area.
export default { fetch: (request, env, ctx) => new URL(request.url).pathname === '/api/advice' ? adviceApi(request, env) : guard('clothea', request, env, () => handle(request, env, Date.now(), ctx)) }
