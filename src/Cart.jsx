import { terms } from './terms.js'
import { useEffect, useRef, useState } from 'react'
import config from '../site.config.json'
import { changeQty, checkOrder, findVariant, orderMessage, totals, whatsappUrl } from '../shared/rules.js'

const errorKeys = { name: 'errorName', phone: 'errorPhone', city: 'errorCity', address: 'errorAddress' }
const empty = { name: '', phone: '', city: '', address: '', note: '', method: 'delivery', website: '' }

export default function Cart({ open, onClose, cart, setCart, lang, t, onPlaced, onSoldOut }) {
  const dialog = useRef(null)
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState([])
  const [failure, setFailure] = useState('')
  const [sending, setSending] = useState(false)
  const [placed, setPlaced] = useState(null)

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal()
    if (!open && dialog.current.open) dialog.current.close()
    if (!open) { setPlaced(null); setFailure('') }
  }, [open])

  const { subtotal, fee, total } = totals(cart, config, form.method)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    const elements = e.currentTarget.elements
    const found = checkOrder(config, { ...form, lines: cart }).errors ?? []
    setErrors(found)
    setFailure('')
    if (found.length) { elements[found.find((f) => errorKeys[f])]?.focus(); return }
    setSending(true)
    try {
      const reply = await fetch('/api/orders', { method: 'POST', body: JSON.stringify({ ...form, lines: cart }) })
      const body = await reply.json()
      if (reply.status === 409) {
        setCart(cart.filter((l) => !body.keys.includes(l.key)))
        onSoldOut()
        setFailure(t.errorSoldOut)
      } else if (reply.status === 429) setFailure(t.errorTooMany)
      else if (!reply.ok || !body.order) throw new Error()
      else {
        setPlaced(body)
        setCart([])
        onPlaced({ id: body.id, code: body.code })
      }
    } catch { setFailure(t.errorSend) }
    setSending(false)
  }

  const field = (key, props) => (
    <label className="field">
      <span>{t[key]}</span>
      {props.rows ? <textarea name={key} value={form[key]} onChange={set(key)} {...props} /> : <input name={key} value={form[key]} onChange={set(key)} aria-invalid={errors.includes(key)} {...props} />}
      {errors.includes(key) && <em role="alert">{t[errorKeys[key]]}</em>}
    </label>
  )

  return (
    <dialog ref={dialog} className="sheet" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} aria-labelledby="cart-title">
      <div className="sheet-body">
        <header>
          <h2 id="cart-title">{placed ? t.placed.replace('{n}', placed.id) : t.yourCart}</h2>
          <button className="round" onClick={onClose} aria-label={t.close}>×</button>
        </header>
        {failure && <p className="error" role="alert">{failure}</p>}

        {placed ? (
          <div role="status">
            <p>{t.placedText}</p>
            <pre className="bubble" dir="auto">{orderMessage({ config, order: placed.order, number: placed.id, lang, t })}</pre>
            <a className="button" href={whatsappUrl(config.whatsappNumber, orderMessage({ config, order: placed.order, number: placed.id, lang, t }))} target="_blank" rel="noreferrer">{t.sendWhatsapp}</a>
            <button className="link" onClick={onClose}>{t.done}</button>
          </div>
        ) : !cart.length ? (
          <div className="empty">
            <p>{t.empty}</p>
            <button className="button" onClick={onClose}>{t.browse}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <ul className="lines">
              {cart.map((l) => {
                const { product, color, size } = findVariant(config, l.key)
                const name = product.name[lang]
                return (
                  <li key={l.key}>
                    <img src={`/photos/${color.photo ?? product.photo}`} alt="" />
                    <div>
                      <strong>{name}</strong>
                      <small>{t.colors[color.id]}, {t.size} {size}, {product.price * l.qty} {t.dh}</small>
                    </div>
                    <div className="qty">
                      <button type="button" className="round" onClick={() => setCart(changeQty(cart, l.key, -1))} aria-label={`${t.less}: ${name}`}>−</button>
                      <span>{l.qty}</span>
                      <button type="button" className="round" onClick={() => setCart(changeQty(cart, l.key, 1))} aria-label={`${t.more}: ${name}`}>+</button>
                    </div>
                  </li>
                )
              })}
            </ul>

            <fieldset className="choice">
              <legend>{t.method}</legend>
              {['delivery', 'pickup'].map((m) => <label key={m}><input type="radio" name="method" value={m} checked={form.method === m} onChange={set('method')} />{t[m]}</label>)}
            </fieldset>

            <dl className="sum">
              <div><dt>{t.subtotal}</dt><dd>{subtotal} {t.dh}</dd></div>
              {form.method === 'delivery' && <div><dt>{t.delivery}</dt><dd>{fee ? `${fee} ${t.dh}` : t.free}</dd></div>}
              <div className="grand"><dt>{t.total}</dt><dd>{total} {t.dh}</dd></div>
            </dl>
            {fee > 0 && <p className="hint">{t.freeHint.replace('{n}', config.delivery.freeFrom - subtotal)}</p>}
            <p className="hint">{form.method === 'delivery' && <>{terms(t, lang).delivery} </>}{terms(t, lang).exchange}</p>

            {field('name', { autoComplete: 'name', maxLength: 60 })}
            {field('phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', dir: 'ltr', maxLength: 20 })}
            {form.method === 'delivery' && field('city', { autoComplete: 'address-level2', maxLength: 60 })}
            {form.method === 'delivery' && field('address', { autoComplete: 'street-address', maxLength: 160 })}
            {field('note', { rows: 2, maxLength: 300 })}
            <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} />
            <button className="button" disabled={sending}>{sending ? t.sending : t.order}</button>
            <p className="hint">{t.payLater}</p>
          </form>
        )}
      </div>
    </dialog>
  )
}
