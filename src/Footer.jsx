import { terms } from './terms.js'
import config from './shop.js'
import { whatsappUrl } from '../shared/rules.js'
import MadeBy from './MadeBy.jsx'

/** Only says what the shop really does: its delivery rule, payment on receipt, pickup, and how to reach it. */
export default function Footer({ t, lang, tools, browse, write }) {
  const phone = config.phone.replaceAll(' ', '')
  const services = [
    [t.freeFrom.replace('{n}', config.delivery.freeFrom), t.underThat.replace('{n}', config.delivery.fee)],
    [t.payOnReceipt, t.payOnReceiptText],
    [t.pickup, config.address[lang]],
  ]

  return (
    <footer className="foot" id="contact" tabIndex={-1}>
      <ul className="wrap services">
        {services.map(([title, text]) => <li key={title}><h2>{title}</h2><p>{text}</p></li>)}
      </ul>

      <div className="wrap foot-main">
        <div className="foot-talk">
          <p className="foot-lead">{t.question}</p>
          <a className="foot-cta" href={whatsappUrl(config.whatsappNumber, `${t.hello} ${config.name}`)} target="_blank" rel="noreferrer">{t.whatsappUs}</a>
          <button className="foot-write" onClick={write}>{t.writeUs}</button>
        </div>
        <nav aria-label={t.footShop}>
          <h2>{t.footShop}</h2>
          <ul>
            {config.departments.map((d) => <li key={d}><button onClick={() => browse(d)}>{t[d]}</button></li>)}
            {config.promo && <li><button onClick={() => browse('', { sale: true })}>{t.onSale}</button></li>}
          </ul>
        </nav>
        <div>
          <h2>{t.contact}</h2>
          <ul>
            <li><a href={`tel:${phone}`} dir="ltr">{config.phone}</a></li>
            <li>{config.address[lang]}</li>
            <li>{config.hours[lang]}</li>
          </ul>
        </div>
      </div>

      <details className="wrap size-guide policy">
        <summary>{t.policyTitle}</summary>
        <p>{terms(t, lang).delivery}</p>
        <ul>{terms(t, lang).rules.map((line) => <li key={line}>{line}</li>)}</ul>
        <button className="foot-write" onClick={() => write('exchange')}>{t.askExchange}</button>
      </details>

      <details className="wrap size-guide">
        <summary>{t.guide}</summary>
        <p>{t.guideText}</p>
        <div className="guide">
          <table>
            <tbody>
              <tr><th scope="row">{t.shoeSize}</th>{config.sizeGuide.map(([s]) => <td key={s}>{s}</td>)}</tr>
              <tr><th scope="row">{t.footLength}</th>{config.sizeGuide.map(([s, cm]) => <td key={s}>{cm}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </details>

      <svg className="wordmark" viewBox="0 0 1000 215" aria-hidden="true" focusable="false" direction="ltr">
        <text x="0" y="205" textLength="1000" lengthAdjust="spacingAndGlyphs">{config.name.toUpperCase()}</text>
      </svg>

      <div className="wrap foot-base">
        <p><bdi>© {new Date().getFullYear()} {config.name}</bdi></p>
        <a href="#/owner">{t.owner}</a>
        {tools}
        <button onClick={() => window.scrollTo({ top: 0 })}>{t.backTop} ↑</button>
      </div>
    <MadeBy lang={lang} /></footer>
  )
}
