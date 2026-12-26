import raw from '../site.config.json'
import { withPromo } from '../shared/rules.js'

/** The shop's settings, with today's prices. */
const config = withPromo(raw, Date.now())
export default config

// A page left open past the start or end of a promotion reloads, so it never shows a price the server no longer gives.
setInterval(() => { if (Boolean(withPromo(raw, Date.now()).promo) !== Boolean(config.promo)) location.reload() }, 60_000)

/** "26 December", in the visitor's language. */
export const dayMonth = (date, lang) => new Date(`${date}T12:00:00Z`).toLocaleDateString({ fr: 'fr-FR', en: 'en-GB', ar: 'ar-MA' }[lang], { day: 'numeric', month: 'long', timeZone: 'UTC' })
