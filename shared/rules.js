// Rules used by both the page and the server.
export const statuses = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled']
export const methods = ['delivery', 'pickup']
export const maxQty = 5

/** Off, in percent, for a product on promotion. */
export const percentOff = (p) => Math.round((1 - p.price / p.was) * 100)

/**
 * The config as it stands at `now`. During the promotion, reduced products get the lower `price` and keep the normal one
 * in `was`; outside its dates `promo` is null and every price is the normal one. Dates are whole days in Morocco (UTC+1).
 */
export function withPromo(config, now) {
  const { promo } = config
  const on = promo && now >= Date.parse(`${promo.from}T00:00:00+01:00`) && now <= Date.parse(`${promo.until}T23:59:59+01:00`)
  const products = config.products.map((p) => (on && promo.prices[p.id] < p.price ? { ...p, price: promo.prices[p.id], was: p.price } : p))
  const best = Math.max(0, ...products.filter((p) => p.was).map(percentOff))
  return { ...config, products, promo: best ? { ...promo, best } : null }
}

/** One thing on the shelf: a product in one colour and one size. */
export const variantKey = (id, color, size) => `${id}:${color}:${size}`

/** The product, colour and size behind a key, or null if the shop does not sell it. */
export function findVariant(config, key) {
  const [id, colorId, size, extra] = String(key).split(':')
  const product = config.products.find((p) => p.id === id)
  const color = product?.colors.find((c) => c.id === colorId)
  return color && product.sizes.includes(size) && extra === undefined ? { product, color, size } : null
}

export const inStock = (product, size, soldOut) => product.colors.some((c) => !soldOut.includes(variantKey(product.id, c.id, size)))

/** `sizes` holds the visitor's own shoe and clothing size; an empty choice filters nothing. */
export function filterProducts(config, { dept, audience, sizes, colors = [], min = 0, max = Infinity, sale = false }, soldOut = []) {
  return config.products.filter((p) => {
    const size = p.dept === 'clothes' ? sizes.clothes : sizes.shoes
    const wanted = p.colors.filter((c) => !colors.length || colors.includes(c.id))
    return (!dept || p.dept === dept) && (!audience || p.for.includes(audience)) && p.price >= min && p.price <= max && (!sale || p.was > p.price) && wanted.length > 0 &&
      (!size || (p.sizes.includes(size) && wanted.some((c) => !soldOut.includes(variantKey(p.id, c.id, size)))))
  })
}

export const sorts = ['featured', 'low', 'high', 'discount']
const saving = (p) => (p.was ? 1 - p.price / p.was : 0)

/** "featured" keeps the order of the config file. */
export function sortProducts(list, sort) {
  const by = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, discount: (a, b) => saving(b) - saving(a) }[sort]
  return by ? [...list].sort(by) : list
}

export function changeQty(cart, key, step) {
  const found = cart.find((l) => l.key === key)
  if (!found) return step > 0 ? [...cart, { key, qty: Math.min(step, maxQty) }] : cart
  const qty = Math.min(found.qty + step, maxQty)
  return qty <= 0 ? cart.filter((l) => l !== found) : cart.map((l) => (l === found ? { ...l, qty } : l))
}

/** Delivery is free from a set amount; pickup is always free. */
export function totals(cart, config, method) {
  const subtotal = cart.reduce((sum, l) => sum + findVariant(config, l.key).product.price * l.qty, 0)
  const fee = method === 'delivery' && subtotal > 0 && subtotal < config.delivery.freeFrom ? config.delivery.fee : 0
  return { subtotal, fee, total: subtotal + fee }
}

/** Moroccan mobile or landline, written 06…, +212 6… or 00212 6…; returns 0XXXXXXXXX or null. */
export function cleanPhone(value) {
  const digits = String(value ?? '').replace(/[\s.()-]/g, '').replace(/^(\+|00)212/, '0')
  return /^0[5-7]\d{8}$/.test(digits) ? digits : null
}

const text = (value, max) => String(value ?? '').trim().slice(0, max)

/** An order: { order } when it is complete, otherwise { errors: [field] }. Prices come from config only. */
export function checkOrder(config, body) {
  const name = text(body?.name, 60)
  const phone = cleanPhone(body?.phone)
  const method = methods.includes(body?.method) ? body.method : null
  const city = text(body?.city, 60)
  const address = text(body?.address, 160)
  const asked = Array.isArray(body?.lines) ? body.lines.slice(0, 30) : []
  const good = asked.filter((l) => findVariant(config, l?.key) && Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= maxQty)
  const unique = new Set(good.map((l) => l.key)).size === good.length
  const errors = [
    (!good.length || good.length !== asked.length || !unique) && 'lines',
    name.length < 2 && 'name',
    !phone && 'phone',
    !method && 'method',
    method === 'delivery' && city.length < 2 && 'city',
    method === 'delivery' && address.length < 6 && 'address',
  ].filter(Boolean)
  if (errors.length) return { errors }
  const lines = good.map((l) => ({ key: l.key, qty: l.qty, price: findVariant(config, l.key).product.price }))
  const delivery = method === 'delivery'
  return { order: { name, phone, method, city: delivery ? city : '', address: delivery ? address : '', note: text(body.note, 300), lines, ...totals(lines, config, method) } }
}

export const noteKinds = ['complaint', 'exchange', 'question', 'suggestion']

/** A message to the shop: { note } or { errors }. A complaint or an exchange needs a phone, so the shop can call back. */
export function checkNote(body) {
  const kind = noteKinds.includes(body?.kind) ? body.kind : null
  const name = text(body?.name, 60)
  const typed = text(body?.phone, 30)
  const phone = cleanPhone(typed)
  const message = text(body?.message, 800)
  const needsPhone = kind === 'complaint' || kind === 'exchange'
  const errors = [!kind && 'kind', message.length < 5 && 'message', name.length < 2 && 'name', (needsPhone ? !phone : typed && !phone) && 'phone'].filter(Boolean)
  if (errors.length) return { errors }
  return { note: { kind, name, phone: phone ?? '', order: text(body.order, 12).replace(/\D/g, ''), message } }
}

export const whatsappUrl = (number, message) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`

/** The ready-written WhatsApp message. `t` holds the texts of the chosen language. */
export function orderMessage({ config, order, number, lang, t }) {
  const lines = order.lines.map((l) => {
    const { product, color, size } = findVariant(config, l.key)
    return `• ${l.qty} × ${product.name[lang]} (${t.colors[color.id]}, ${t.size} ${size}): ${l.price * l.qty} ${t.dh}`
  })
  return [
    `${t.hello} ${config.name}, ${t.myOrder} ${number} :`,
    ...lines,
    order.method === 'delivery' ? `${t.delivery}: ${order.fee ? `${order.fee} ${t.dh}` : t.free}` : t.pickup,
    `${t.total}: ${order.total} ${t.dh}`,
    `${t.name}: ${order.name}`,
    order.method === 'delivery' ? `${t.address}: ${order.address}, ${order.city}` : null,
    order.note ? `${t.note}: ${order.note}` : null,
  ].filter(Boolean).join('\n')
}
