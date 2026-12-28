import { useCallback, useEffect, useState } from 'react'
import config from './shop.js'
import OwnerNotes from './OwnerNotes.jsx'
import { findVariant, statuses, variantKey, whatsappUrl } from '../shared/rules.js'

const savedKey = () => { try { return sessionStorage.getItem('mode-key') ?? '' } catch { return '' } }
const dayOf = (time) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca' }).format(time)

export default function Owner({ t, lang, tools }) {
  const [key, setKey] = useState(savedKey)
  const [typed, setTyped] = useState('')
  const [list, setList] = useState(null)
  const [soldOut, setSoldOut] = useState([])
  const [error, setError] = useState('')
  const [notes, setNotes] = useState([])
  const [tab, setTab] = useState('orders')
  const [filter, setFilter] = useState('all')

  const api = useCallback((path, options) => fetch(`/api/owner/${path}`, { ...options, headers: { Authorization: `Bearer ${encodeURIComponent(key)}` } }), [key])
  const load = useCallback(async () => {
    if (!key) return
    try {
      const [orders, shop, messages] = await Promise.all([api('orders'), fetch('/api/shop'), api('notes')])
      if (orders.status === 401) { setKey(''); setError(t.wrong); return }
      if (orders.status === 429) { setKey(''); setError(t.lockedOut); return }
      if (!orders.ok || !shop.ok || !messages.ok) throw new Error()
      setNotes(await messages.json())
      setList(await orders.json())
      setSoldOut((await shop.json()).soldOut)
      setError('')
      try { sessionStorage.setItem('mode-key', key) } catch { /* ignore */ }
    } catch { setError(t.loadError) }
  }, [api, key, t])
  useEffect(() => { load(); const timer = setInterval(load, 20000); return () => clearInterval(timer) }, [load])

  async function change(path, options) {
    try {
      if (!(await api(path, options)).ok) throw new Error()
    } catch { setError(t.loadError) }
    load()
  }

  if (!key) return (
    <main className="wrap signin">
      {tools}
      <h1>{t.owner}</h1>
      <form onSubmit={(e) => { e.preventDefault(); setError(''); setKey(typed) }}>
        <label className="field"><span>{t.password}</span><input type="password" autoComplete="current-password" value={typed} onChange={(e) => setTyped(e.target.value)} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button">{t.signIn}</button>
      </form>
      <p><a href="#">{t.back}</a></p>
    </main>
  )

  const all = list ?? []
  const shown = all.filter((o) => filter === 'all' || o.status === filter)
  const sum = (orders) => orders.reduce((s, o) => s + o.total, 0)
  const kept = all.filter((o) => o.status !== 'cancelled')
  const figures = [[t.today, kept.filter((o) => dayOf(o.createdAt) === dayOf(Date.now()))], [t.week, kept.filter((o) => o.createdAt > Date.now() - 7 * 86_400_000)]]

  return (
    <main className="wrap owner">
      <div className="ownerhead">
        <a href="#">{t.back}</a>
        <button className="link" onClick={() => { try { sessionStorage.removeItem('mode-key') } catch { /* ignore */ } setKey(''); setList(null); setTyped('') }}>{t.signOut}</button>
        {tools}
      </div>
      <h1>{t.owner}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!list && !error && <p role="status">{t.loading}</p>}
      {list && <>
        <dl className="figures">
          {figures.map(([label, orders]) => <div key={label}><dt>{label}</dt><dd>{sum(orders)} {t.dh}</dd><dd>{t.orders}: {orders.length}</dd></div>)}
        </dl>
        <div className="filters" role="group">
          {['orders', 'messages', 'stock'].map((v) => {
            const waiting = v === 'messages' ? notes.filter((n) => n.status === 'new').length : 0
            return <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>{t[v]}{waiting > 0 && ` (${waiting})`}</button>
          })}
        </div>

        {tab === 'messages' ? <OwnerNotes notes={notes} t={t} lang={lang} change={change} /> : tab === 'orders' ? <>
          <div className="filters small" role="group" aria-label={t.statusLabel}>
            {['all', ...statuses].map((s) => <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s === 'all' ? t.all : t.status[s]} ({s === 'all' ? all.length : all.filter((o) => o.status === s).length})</button>)}
          </div>
          {!shown.length && <p>{t.noOrders}</p>}
          <ul className="grid">
            {shown.map((o) => (
              <li key={o.id} className="ticket">
                <h2><bdi>#{o.id}</bdi> <bdi>{o.name}</bdi></h2>
                <p>{new Date(o.createdAt).toLocaleString(lang === 'ar' ? 'ar-MA' : lang, { timeZone: 'Africa/Casablanca', dateStyle: 'medium', timeStyle: 'short' })}</p>
                <ul>
                  {o.lines.map((l) => {
                    const v = findVariant(config, l.key)
                    return <li key={l.key}>{l.qty} × {v ? `${v.product.name[lang]}, ${t.colors[v.color.id]}, ${v.size}` : l.key}</li>
                  })}
                </ul>
                <p><strong>{o.total} {t.dh}</strong>, {t[o.method]}</p>
                {o.method === 'delivery' && <p dir="auto">{o.address}, {o.city}</p>}
                {o.note && <blockquote dir="auto">{o.note}</blockquote>}
                <div className="actions">
                  <a className="button" href={`tel:${o.phone}`} dir="ltr">{o.phone}</a>
                  <a className="button line" href={whatsappUrl(`212${o.phone.slice(1)}`, '')} target="_blank" rel="noreferrer">WhatsApp</a>
                </div>
                <label className="field"><span>{t.statusLabel}</span>
                  <select value={o.status} onChange={(e) => change(`orders/${o.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) })}>{statuses.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}</select>
                </label>
                <button className="link" onClick={() => window.confirm(t.confirmRemove.replace('{n}', o.name)) && change(`orders/${o.id}`, { method: 'DELETE' })}>{t.remove}</button>
              </li>
            ))}
          </ul>
        </> : <>
          <p>{t.stockHelp}</p>
          <ul className="grid">
            {config.products.map((p) => (
              <li key={p.id} className="ticket">
                <h2>{p.name[lang]}</h2>
                {p.colors.map((c) => (
                  <div key={c.id} className="stockrow">
                    <p>{t.colors[c.id]}</p>
                    <div className="sizes">
                      {p.sizes.map((s) => {
                        const k = variantKey(p.id, c.id, s)
                        const gone = soldOut.includes(k)
                        return <button key={s} className={gone ? 'gone' : ''} aria-pressed={!gone} aria-label={`${s}: ${gone ? t.soldOut : t.stock}`} onClick={() => change('stock', { method: 'PUT', body: JSON.stringify({ key: k, soldOut: !gone }) })}><bdi>{s}</bdi></button>
                      })}
                    </div>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </>}
      </>}
    </main>
  )
}
