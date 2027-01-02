import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import config, { dayMonth } from './shop.js'
import { changeQty, filterProducts, findVariant, sortProducts, sorts, totals, whatsappUrl } from '../shared/rules.js'
import { strings } from './i18n.js'
import { entries } from './entries.js'
import { common, texts } from './helper-texts.js'
import { reveal } from './search.js'
import Search from './Search.jsx'
import Helper, { HelperButton } from './Helper.jsx'
import { Drawer, MenuButton, Sidebar } from './Menu.jsx'
import Product from './Product.jsx'
import Cart from './Cart.jsx'
import Owner from './Owner.jsx'
import Hero from './Hero.jsx'
import Footer from './Footer.jsx'
import { terms } from './terms.js'
import Contact from './Contact.jsx'
import Filters, { highest, lowest } from './Filters.jsx'

const languages = { fr: ['FR', 'Français'], en: ['EN', 'English'], ar: ['ع', 'العربية'] }
// Some phones block storage (private browsing); the site must still work.
const read = (key) => { try { return JSON.parse(localStorage.getItem(`mode-${key}`)) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(`mode-${key}`, JSON.stringify(value)) } catch { /* ignore */ } }
const firstLang = () => [read('lang'), ...navigator.languages].map((c) => c?.slice(0, 2)).find((c) => strings[c]) ?? 'fr'
const firstDark = () => read('dark') ?? window.matchMedia('(prefers-color-scheme: dark)').matches
const firstCart = () => (read('cart') ?? []).filter((l) => findVariant(config, l.key))

const noFilters = { audience: '', colors: [], min: lowest, max: highest, sale: false }
const noSizes = { shoes: '', clothes: '' }

export default function App() {
  const [lang, setLang] = useState(firstLang)
  const [dark, setDark] = useState(firstDark)
  const [hash, setHash] = useState(location.hash)
  const [sizes, setSizes] = useState(() => ({ shoes: '', clothes: '', ...read('sizes') }))
  const [dept, setDept] = useState('')
  const [chosen, setChosen] = useState(noFilters)
  const [sort, setSort] = useState('featured')
  const [filtering, setFiltering] = useState(false)
  const [cart, setCart] = useState(firstCart)
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [helper, setHelper] = useState(false)
  const [notice, setNotice] = useState(0)
  const [soldOut, setSoldOut] = useState([])
  const [last, setLast] = useState(() => read('last'))
  const [status, setStatus] = useState('')
  const [writing, setWriting] = useState(false)
  const [lastNote, setLastNote] = useState(() => read('note'))
  const [answer, setAnswer] = useState(null)
  const t = strings[lang]
  const words = texts[lang]

  useEffect(() => {
    if (!lastNote) return
    const check = () => fetch(`/api/notes/${lastNote.code}`).then((r) => { if (r.status === 404) { setLastNote(null); setAnswer(null); write('note', null) } return r.ok ? r.json() : null }).then((n) => n && setAnswer(n)).catch(() => {})
    check()
    const timer = setInterval(check, 30000)
    return () => clearInterval(timer)
  }, [lastNote, hash])

  useEffect(() => {
    const follow = () => setHash(location.hash)
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.title = config.name
  }, [lang])
  // Before the first paint, so colours never flash.
  useLayoutEffect(() => {
    const colors = dark ? config.darkColors : config.colors
    for (const [key, value] of Object.entries(colors)) document.documentElement.style.setProperty(`--${key}`, value)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]').content = colors.bg
  }, [dark])
  useEffect(() => write('cart', cart), [cart])
  useEffect(() => write('sizes', sizes), [sizes])

  const loadStock = useCallback(() => {
    fetch('/api/shop').then((r) => (r.ok ? r.json() : null)).then((shop) => shop && setSoldOut(shop.soldOut)).catch(() => {})
  }, [])
  useEffect(() => { if (hash !== '#/owner') loadStock() }, [hash, loadStock])

  useEffect(() => {
    if (!last) return
    // An order the shop has deleted is forgotten, so the page stops asking for it.
    const check = () => fetch(`/api/orders/${last.code}`).then((r) => { if (r.status === 404) { setLast(null); setStatus(''); write('last', null) } return r.ok ? r.json() : null }).then((o) => o && setStatus(o.status)).catch(() => {})
    check()
    const timer = setInterval(check, 30000)
    return () => clearInterval(timer)
  }, [last, hash])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(0), 1800)
    return () => clearTimeout(timer)
  }, [notice])

  const tools = (
    <div className="tools">
      <div role="group" aria-label={t.language} className="languages">
        {Object.entries(languages).map(([code, [label, full]]) => <button key={code} lang={code} aria-label={full} aria-pressed={lang === code} onClick={() => { setLang(code); write('lang', code) }}>{label}</button>)}
      </div>
      <button className="theme" aria-label={t.darkMode} aria-pressed={dark} onClick={() => { setDark(!dark); write('dark', !dark) }}>{dark ? '☀' : '☾'}</button>
    </div>
  )

  if (hash === '#/owner') return <Owner t={t} lang={lang} tools={tools} />

  const filters = { ...chosen, sizes }
  const change = ({ sizes: next, ...rest }) => { if (next) setSizes(next); setChosen((now) => ({ ...now, ...rest })) }
  const clear = () => { setChosen(noFilters); setSizes(noSizes) }
  const shown = sortProducts(filterProducts(config, { dept, ...filters }, soldOut), sort)
  const count = cart.reduce((sum, l) => sum + l.qty, 0)
  const browse = (value, extra = {}) => { setDept(value); setChosen({ ...noFilters, ...extra }); document.getElementById('items').scrollIntoView() }

  // Everything is shown again first, in case a filter hides the article.
  const show = (id) => { setDept(''); clear(); reveal(`item-${id}`) }
  const go = (value, extra) => { setDept(value); setChosen({ ...noFilters, ...extra }); reveal('items', 'start') }
  const countOf = (test) => config.products.filter(test).length
  const groups = [
    { title: t.dept, links: ['', ...config.departments].map((v) => ({
      label: v ? t[v] : t.all, count: countOf((p) => !v || p.dept === v), current: dept === v && !chosen.audience && !chosen.sale, onClick: () => go(v),
    })) },
    { title: t.audience, links: config.audiences.map((a) => ({ label: t[a], count: countOf((p) => p.for.includes(a)), current: chosen.audience === a, onClick: () => go('', { audience: a }) })) },
    { links: [
      config.promo && { label: t.onSale, count: countOf((p) => p.was), current: chosen.sale, onClick: () => go('', { sale: true }) },
      { label: words.button, onClick: () => setHelper(true) },
      { label: t.writeUs, onClick: () => setWriting(true) },
      { label: words.contact, onClick: () => reveal('contact', 'start') },
    ].filter(Boolean) },
  ]
  const suggestion = (id) => {
    const p = config.products.find((x) => x.id === id)
    return p && {
      name: p.name[lang], info: p.info[lang], price: `${p.price} ${t.dh}`, photo: `/photos/${p.photo ?? p.colors[0].photo}`,
      show: () => show(id), act: { label: words.pick, run: () => show(id) },
    }
  }

  // Each choice in force, with the way to undo it.
  const active = [
    chosen.audience && [t[chosen.audience], { audience: '' }],
    (chosen.min > lowest || chosen.max < highest) && [`${chosen.min}–${chosen.max} ${t.dh}`, { min: lowest, max: highest }],
    sizes.shoes && [`${t.shoeSize} ${sizes.shoes}`, { sizes: { ...sizes, shoes: '' } }],
    sizes.clothes && [`${t.size} ${sizes.clothes}`, { sizes: { ...sizes, clothes: '' } }],
    ...chosen.colors.map((id) => [t.colors[id], { colors: chosen.colors.filter((c) => c !== id) }]),
    chosen.sale && [t.onSale, { sale: false }],
  ].filter(Boolean)

  const promo = config.promo && Object.entries({ p: config.promo.best, a: dayMonth(config.promo.from, lang), b: dayMonth(config.promo.until, lang) }).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t.promoText)

  const slides = [
    { photo: 'hero-1', focus: '50% 25%', title: t.title, lead: t.lead, button: t.shopNow, action: () => browse('') },
    { photo: 'hero-2', focus: '50% 20%', title: t.slideTitle2, lead: t.slideLead2, button: t.clothes, action: () => browse('clothes') },
    promo && { photo: 'hero-3', focus: '50% 40%', title: t.slideTitle3, lead: promo, button: t.seeOffers, action: () => browse('', { sale: true }) },
  ].filter(Boolean)

  return (
    <>
      <a className="skip" href="#items" onClick={(e) => { e.preventDefault(); document.getElementById('items').focus() }}>{t.skip}</a>
      {promo && <p className="promo"><span>{promo}</span> <button onClick={() => browse('', { sale: true })}>{t.seeOffers}</button></p>}
      <header className="top wrap">
        <MenuButton label={words.menu} onClick={() => setMenu(true)} />
        <span className="brand"><bdi>{config.name}</bdi></span>
        {tools}
        <button className="cart-button" onClick={() => setOpen(true)}>{t.cart} <span>{count}</span></button>
        <Search lang={lang} entries={entries(lang)} onPick={show} onHelp={() => setHelper(true)} />
      </header>

      <main>
        {last && status && (
          <p className="wrap tracking" role="status">
            {t.lastOrder.replace('{n}', last.id)}: <strong>{t.status[status]}</strong>
            <button className="link" onClick={() => setWriting(true)}>{t.problem}</button>
            <button className="link" onClick={() => { setLast(null); setStatus(''); write('last', null) }}>{t.close}</button>
          </p>
        )}
        {lastNote && answer && (
          <div className="wrap tracking" role="status">
            <p>{t.yourNote.replace('{n}', lastNote.id)}: <strong>{answer.reply ? t.shopAnswered : answer.status === 'done' ? t.noteDone : t.noteReceived}</strong>
              <button className="link" onClick={() => { setLastNote(null); setAnswer(null); write('note', null) }}>{t.close}</button></p>
            {answer.reply && <blockquote dir="auto">{answer.reply}</blockquote>}
          </div>
        )}
        <Hero slides={slides} t={t} />

        <nav className="wrap tiles" aria-label={t.dept}>
          {[['shoes', 'boot'], ['sandals', 'slide'], ['clothes', 'hoodie']].map(([value, photo]) => (
            <button key={value} onClick={() => browse(value)}><img src={`/photos/${photo}.webp`} alt="" width="720" height="960" /><span>{t[value]}</span></button>
          ))}
        </nav>

        <div className="with-sidebar">
          <Sidebar label={words.menu} groups={groups} />
          <section className="wrap" id="items" tabIndex={-1}>
            <div className="toolbar">
              <div className="filters" role="group" aria-label={t.dept}>
                {['', ...config.departments].map((v) => <button key={v} aria-pressed={dept === v} onClick={() => setDept(v)}>{v ? t[v] : t.all}</button>)}
              </div>
              <div className="tool-row">
                <button className="filter-button" aria-haspopup="dialog" onClick={() => setFiltering(true)}>{t.filters}{active.length > 0 && <span>{active.length}</span>}</button>
                <label className="sort"><span>{t.sort}</span>
                  <select value={sort} onChange={(e) => setSort(e.target.value)}>{sorts.map((s) => <option key={s} value={s}>{t.sorts[s]}</option>)}</select>
                </label>
              </div>
            </div>
            {active.length > 0 && (
              <div className="active">
                {active.map(([label, undo]) => <button key={label} onClick={() => change(undo)} aria-label={`${t.remove}: ${label}`}><bdi>{label}</bdi> ×</button>)}
                <button className="link" onClick={clear}>{t.clearAll}</button>
              </div>
            )}
            <p className="count" role="status">{t.found.replace('{n}', shown.length)}</p>
            <p className="terms">{terms(t, lang).delivery} {terms(t, lang).exchange}{promo && ` ${t.promoAfter}`}</p>
            {!shown.length && <p>{t.none} <button className="link" onClick={() => { setDept(''); clear() }}>{t.reset}</button></p>}
            <ul className="grid">
              {shown.map((p) => (
                <Product key={p.id} id={`item-${p.id}`} product={p} lang={lang} t={t} soldOut={soldOut} prefer={chosen.colors} mySize={p.dept === 'clothes' ? sizes.clothes : sizes.shoes}
                  onAdd={(key) => { setCart((now) => changeQty(now, key, 1)); setNotice(Date.now()) }} />
              ))}
            </ul>
          </section>
        </div>
      </main>

      <Footer t={t} lang={lang} tools={tools} browse={browse} write={(kind) => setWriting(kind === 'exchange' ? kind : true)} />

      <div className="toast" role="status">{notice ? t.added : ''}</div>
      {count > 0 && !open && (
        <button className="bar" onClick={() => setOpen(true)}>
          <span>{t.viewCart} ({count})</span>
          <span>{totals(cart, config, 'pickup').total} {t.dh}</span>
        </button>
      )}
      <HelperButton lang={lang} raised={count > 0} onClick={() => setHelper(true)} />
      <Drawer open={menu} onClose={() => setMenu(false)} label={words.menu} closeLabel={common[lang].close} groups={groups} />
      <Helper open={helper} onClose={() => setHelper(false)} lang={lang} item={suggestion} contactUrl={(text) => whatsappUrl(config.whatsappNumber, text)} />
      <Filters open={filtering} onClose={() => setFiltering(false)} t={t} filters={filters} change={change} clear={clear} count={shown.length} />
      <Contact open={Boolean(writing)} kind={writing === 'exchange' ? writing : undefined} onClose={() => setWriting(false)} t={t} orderNumber={last?.id} onSent={(note) => { setLastNote(note); setAnswer({ status: 'new', reply: '' }); write('note', note) }} />
      <Cart open={open} onClose={() => setOpen(false)} cart={cart} setCart={setCart} lang={lang} t={t}
        onSoldOut={loadStock} onPlaced={(placed) => { setLast(placed); setStatus('new'); write('last', placed) }} />
    </>
  )
}
