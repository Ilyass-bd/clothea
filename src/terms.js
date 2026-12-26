import config from '../site.config.json'

/** The delivery and exchange sentences, filled from site.config.json so there is one place to change them. */
export function terms(t, lang) {
  const { city, cityDays, otherDays } = config.delivery
  const days = config.exchangeDays
  return {
    delivery: t.deliveryTime.replace('{city}', city[lang]).replace('{a}', cityDays).replace('{b}', otherDays),
    exchange: t.exchangeShort.replace('{n}', days),
    rules: t.exchangeRules.map((line) => line.replace('{n}', days)),
  }
}
