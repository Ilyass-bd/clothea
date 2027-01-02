// What the search bar can find. `text` holds every language, because clients mix them.
import raw from '../site.config.json' with { type: 'json' }
import { withPromo } from '../shared/rules.js'
import { strings } from './i18n.js'

const all = (text) => Object.values(text).join(' ')

export const entries = (lang) => withPromo(raw, Date.now()).products.map((p) => ({
  id: p.id,
  name: p.name[lang],
  info: `${strings[lang][p.dept]} · ${p.for.map((f) => strings[lang][f]).join(', ')}`,
  text: [all(p.name), all(p.info), ...Object.values(strings).flatMap((t) => [t[p.dept], ...p.for.map((f) => t[f]), ...p.colors.map((c) => t.colors[c.id])])].join(' '),
  price: `${p.price} ${strings[lang].dh}`,
  photo: `photos/${p.photo ?? p.colors[0].photo}`,
}))
