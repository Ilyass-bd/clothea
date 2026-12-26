// Runs the server against a real SQLite database in memory, shaped like Cloudflare D1.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { handle } from './index.js'
import config from '../site.config.json' with { type: 'json' }
import { changeQty, filterProducts, orderMessage, sortProducts, totals, variantKey, withPromo } from '../shared/rules.js'
import { strings } from '../src/i18n.js'

const during = Date.parse('2027-01-15T23:00:00+01:00')
const after = Date.parse('2027-01-16T00:00:01+01:00')
const onOffer = withPromo(config, during)

function env() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  const prepare = (sql) => {
    let values = []
    const statement = {
      bind: (...v) => { values = v; return statement },
      first: async () => db.prepare(sql).get(...values) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...values) }),
      run: async () => db.prepare(sql).run(...values),
    }
    return statement
  }
  return { DB: { prepare }, OWNER_KEY: 'test-only-key' }
}

const call = (e, method, path, body, key, now) => handle(new Request(`http://test${path}`, {
  method, body: body && JSON.stringify(body), headers: key ? { Authorization: `Bearer ${encodeURIComponent(key)}` } : {},
}), e, now)
const runner = variantKey('runner', 'white', '42')
const entry = { name: 'Test', phone: '+212 6 00 00 00 00', method: 'delivery', city: 'Casablanca', address: '3 rue Exemple', lines: [{ key: runner, qty: 1 }] }

test('the server sets the price and adds delivery under the free amount', async () => {
  const reply = await call(env(), 'POST', '/api/orders', { ...entry, total: 1, lines: [{ key: runner, qty: 1, price: 1 }] }, undefined, during)
  assert.equal(reply.status, 201)
  assert.equal((await reply.json()).order.total, 319 + 35)
})

test('the promotion ends by itself, on the page and in orders', async () => {
  const price = async (now) => (await (await call(env(), 'POST', '/api/orders', entry, undefined, now)).json()).order.subtotal
  assert.equal(await price(during), 319)
  assert.equal(await price(after), 399)
  assert.equal(await price(Date.parse('2026-12-25T23:59:59+01:00')), 399)
  assert.equal(withPromo(config, after).promo, null)
  assert.ok(withPromo(config, after).products.every((p) => !p.was))
  // Every reduction names a real product and really lowers its price.
  for (const [id, lower] of Object.entries(config.promo.prices)) assert.ok(lower < config.products.find((p) => p.id === id)?.price, id)
})

test('delivery is free from 500 and pickup is always free', () => {
  assert.equal(totals([{ key: runner, qty: 2 }], config, 'delivery').fee, 0)
  assert.equal(totals([{ key: runner, qty: 1 }], config, 'pickup').fee, 0)
})

test('wrong or incomplete orders are refused', async () => {
  const bad = [{ lines: [] }, { lines: [{ key: 'runner:white:99', qty: 1 }] }, { lines: [{ key: runner, qty: 6 }] }, { lines: [{ key: runner, qty: 1 }, { key: runner, qty: 1 }] }, { phone: '12' }, { address: '' }, { method: 'post' }]
  for (const change of bad) assert.equal((await call(env(), 'POST', '/api/orders', { ...entry, ...change })).status, 400)
})

test('a sold out size cannot be ordered, and can be put back', async () => {
  const e = env()
  await call(e, 'PUT', '/api/owner/stock', { key: runner, soldOut: true }, e.OWNER_KEY)
  const refused = await call(e, 'POST', '/api/orders', entry)
  assert.equal(refused.status, 409)
  assert.deepEqual((await refused.json()).keys, [runner])
  await call(e, 'PUT', '/api/owner/stock', { key: runner, soldOut: false }, e.OWNER_KEY)
  assert.equal((await call(e, 'POST', '/api/orders', entry)).status, 201)
})

test('the owner area needs the password', async () => {
  const e = env()
  for (const key of [undefined, 'wrong']) {
    assert.equal((await call(e, 'GET', '/api/owner/orders', undefined, key)).status, 401)
    assert.equal((await call(e, 'PUT', '/api/owner/stock', { key: runner, soldOut: true }, key)).status, 401)
  }
})

test('the customer follows the status with their code', async () => {
  const e = env()
  const { id, code } = await (await call(e, 'POST', '/api/orders', entry)).json()
  await call(e, 'PATCH', `/api/owner/orders/${id}`, { status: 'shipped' }, e.OWNER_KEY)
  assert.deepEqual(await (await call(e, 'GET', `/api/orders/${code}`)).json(), { id, status: 'shipped' })
})

test('one phone cannot flood the shop, and robots save nothing', async () => {
  const e = env()
  for (let i = 0; i < 3; i++) assert.equal((await call(e, 'POST', '/api/orders', entry)).status, 201)
  assert.equal((await call(e, 'POST', '/api/orders', entry)).status, 429)
  await call(e, 'POST', '/api/orders', { ...entry, phone: '0611111111', website: 'spam' })
  assert.equal((await (await call(e, 'GET', '/api/owner/orders', undefined, e.OWNER_KEY)).json()).length, 3)
})

test('choosing a size hides what is not available in it', () => {
  const pick = (soldOut) => filterProducts(config, { dept: 'shoes', audience: '', sizes: { shoes: '45', clothes: '' } }, soldOut).map((p) => p.id)
  assert.deepEqual(pick([]), ['boot'])
  assert.deepEqual(pick(['boot:brown:45', 'boot:black:45']), [])
  assert.equal(changeQty([{ key: runner, qty: 5 }], runner, 1)[0].qty, 5)
})

test('price, colour and sale filters work together, and sorting keeps the list', () => {
  const find = (choice) => filterProducts(onOffer, { dept: '', audience: '', sizes: { shoes: '', clothes: '' }, ...choice }).map((p) => p.id)
  assert.ok(find({ min: 90, max: 160 }).every((id) => { const p = onOffer.products.find((x) => x.id === id); return p.price >= 90 && p.price <= 160 }))
  assert.deepEqual(find({ colors: ['black'] }), ['sandal', 'jeans'])
  assert.deepEqual(find({ sale: true }), ['runner', 'heel', 'hoodie', 'dress'])
  assert.deepEqual(find({ sale: true, max: 300 }), ['heel', 'hoodie', 'dress'])
  assert.equal(sortProducts(onOffer.products, 'discount')[0].id, 'hoodie')
  const low = sortProducts(config.products, 'low').map((p) => p.price)
  assert.deepEqual(low, [...low].sort((a, b) => a - b))
  assert.equal(sortProducts(config.products, 'high')[0].price, Math.max(...low))
  assert.equal(sortProducts(config.products, 'featured'), config.products)
})

test('a complaint reaches the owner and the customer reads the answer', async () => {
  const e = env()
  const note = { kind: 'complaint', name: 'Sara', phone: '0600000000', order: '#12', message: 'La taille ne va pas.' }
  assert.equal((await call(e, 'POST', '/api/notes', { ...note, phone: '' })).status, 400)
  assert.equal((await call(e, 'POST', '/api/notes', { ...note, kind: 'suggestion', phone: '' })).status, 201)
  const { id, code } = await (await call(e, 'POST', '/api/notes', note)).json()
  assert.equal((await call(e, 'GET', '/api/owner/notes')).status, 401)
  assert.equal((await call(e, 'PATCH', `/api/owner/notes/${id}`, { status: 'done', reply: 'x' })).status, 401)
  const [first] = await (await call(e, 'GET', '/api/owner/notes', undefined, e.OWNER_KEY)).json()
  assert.equal(first.order, '12')
  await call(e, 'PATCH', `/api/owner/notes/${id}`, { status: 'done', reply: 'On vous l’échange.' }, e.OWNER_KEY)
  assert.deepEqual(await (await call(e, 'GET', `/api/notes/${code}`)).json(), { id, status: 'done', reply: 'On vous l’échange.' })
  for (let i = 0; i < 2; i++) await call(e, 'POST', '/api/notes', note)
  assert.equal((await call(e, 'POST', '/api/notes', note)).status, 429)
})

test('an order and a complaint alert the owner without personal details, even if Telegram fails', async (t) => {
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, options) => { sent.push(JSON.parse(options.body)); return new Response('{}') })
  t.mock.method(console, 'error', () => {})
  const e = { ...env(), TELEGRAM_BOT_TOKEN: 'test-token', TELEGRAM_CHAT_ID: '1' }
  await call(e, 'POST', '/api/orders', entry, undefined, during)
  await call(e, 'POST', '/api/notes', { kind: 'complaint', name: 'Sara', phone: '0600000000', message: 'La taille ne va pas.' })
  assert.equal(sent.length, 2)
  assert.match(sent[0].text, /New order 1: 354 DH/)
  assert.match(sent[1].text, /New complaint, message 1\.\nhttp:\/\/test\/#\/owner/)
  assert.doesNotMatch(JSON.stringify(sent), /Sara|0600|Exemple|taille/)
  globalThis.fetch.mock.mockImplementation(async () => { throw new Error('offline') })
  assert.equal((await call(e, 'POST', '/api/orders', entry)).status, 201)
})

test('the owner password may hold accents, Arabic and signs', async () => {
  for (const key of ['été-100%', 'كلمة السر', 'a+b c&d']) {
    const e = { ...env(), OWNER_KEY: key }
    assert.equal((await call(e, 'GET', '/api/owner/orders', undefined, key)).status, 200)
    assert.equal((await call(e, 'GET', '/api/owner/orders', undefined, key + 'x')).status, 401)
  }
  const broken = new Request('http://test/api/owner/orders', { headers: { Authorization: 'Bearer %E0%' } })
  assert.equal((await handle(broken, env())).status, 401)
})

test('the three languages have the same texts and name every colour', () => {
  const keys = (l) => Object.keys(strings[l]).sort()
  assert.deepEqual(keys('en'), keys('fr'))
  assert.deepEqual(keys('ar'), keys('fr'))
  for (const lang of ['fr', 'en', 'ar']) {
    for (const p of config.products) for (const c of p.colors) assert.ok(strings[lang].colors[c.id], `${lang} ${c.id}`)
    const order = { method: 'pickup', name: 'Sara', note: '', fee: 0, total: 349, lines: [{ key: runner, qty: 1, price: 349 }] }
    assert.match(orderMessage({ config, order, number: 7, lang, t: strings[lang] }), /349/)
  }
})

test('both themes keep text readable (WCAG AA)', () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
  for (const c of [config.colors, config.darkColors]) {
    for (const [fg, bg] of [['ink', 'bg'], ['ink', 'card'], ['muted', 'bg'], ['muted', 'card'], ['accent', 'bg'], ['accent', 'card'], ['accentInk', 'accent'], ['markInk', 'mark']]) {
      assert.ok(ratio(c[fg], c[bg]) >= 4.5, `${fg} on ${bg} is ${ratio(c[fg], c[bg]).toFixed(2)}`)
    }
  }
})
