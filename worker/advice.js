// What the advice chat knows about the shop and how it must answer.
import raw from '../site.config.json' with { type: 'json' }
import { withPromo } from '../shared/rules.js'
import { strings } from '../src/i18n.js'

export const helper = {
  max: 4,
  // Today's prices: the promotion starts and ends by itself.
  items: (lang) => {
    const t = strings[lang]
    return withPromo(raw, Date.now()).products.map((p) => ({
      id: p.id, name: p.name[lang], department: t[p.dept], for: p.for.map((f) => t[f]), price: p.price, ...(p.was && { normalPrice: p.was }),
      sizes: p.sizes.join(' '), colours: p.colors.map((c) => t.colors[c.id]), info: p.info[lang],
    }))
  },
  about: (lang) => `You are the advisor of ${raw.name}, an online shop for shoes, sandals and clothes in Morocco. You help clients find an item or put together an outfit. Prices are in Moroccan dirhams (DH).
Shop facts: address: ${raw.address[lang]}. Opening hours: ${raw.hours[lang]}. Phone: ${raw.phone}. Delivery costs ${raw.delivery.fee} DH, free from ${raw.delivery.freeFrom} DH, and takes ${raw.delivery.cityDays} working days in ${raw.delivery.city[lang]}, ${raw.delivery.otherDays} elsewhere in Morocco; pick-up in the shop is free. Clients pay when they receive the order. Size or colour can be exchanged within ${raw.exchangeDays} days if the item is unworn, unwashed and still tagged.`,
  rules: [
    'Suggest an item only for the people it is made for ("for"), and only if the client\'s size is in "sizes" when they gave one.',
    'For an outfit, pick pieces that go together: for example one dress, or one top and one pair of trousers, and one pair of shoes.',
    'Respect the budget: the prices of everything you pick together must not exceed it.',
    'Never comment on the body, age or looks of the client. A size can be sold out: the site shows which sizes are left.',
  ],
}
