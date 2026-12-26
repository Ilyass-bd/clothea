import { useEffect, useRef, useState } from 'react'
import { checkNote, noteKinds } from '../shared/rules.js'

const errorKeys = { message: 'errorMessage', name: 'errorName', phone: 'errorPhone' }
const empty = { kind: 'complaint', name: '', phone: '', order: '', message: '', website: '' }

/** Where a customer complains, asks for an exchange, asks something or suggests. No account needed. */
export default function Contact({ open, kind, onClose, t, orderNumber, onSent }) {
  const dialog = useRef(null)
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState([])
  const [failure, setFailure] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)

  useEffect(() => {
    if (open && !dialog.current.open) { dialog.current.showModal(); setForm((f) => ({ ...f, kind: kind ?? f.kind, order: f.order || String(orderNumber ?? '') })) }
    if (!open && dialog.current.open) dialog.current.close()
    if (!open) { setSent(null); setFailure(''); setErrors([]) }
  }, [open])

  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setErrors((list) => list.filter((x) => x !== key)) }

  async function submit(e) {
    e.preventDefault()
    const elements = e.currentTarget.elements
    const found = checkNote(form).errors ?? []
    setErrors(found)
    setFailure('')
    if (found.length) { elements[found[0]]?.focus(); return }
    setSending(true)
    try {
      const reply = await fetch('/api/notes', { method: 'POST', body: JSON.stringify(form) })
      if (reply.status === 429) setFailure(t.errorTooMany)
      else {
        const body = await reply.json()
        if (!reply.ok || !body.code) throw new Error()
        setSent(body)
        setForm(empty)
        onSent({ id: body.id, code: body.code })
      }
    } catch { setFailure(t.errorNote) }
    setSending(false)
  }

  const field = (key, label, props) => (
    <label className="field">
      <span>{label}</span>
      {props.rows ? <textarea name={key} value={form[key]} onChange={set(key)} aria-invalid={errors.includes(key)} {...props} /> : <input name={key} value={form[key]} onChange={set(key)} aria-invalid={errors.includes(key)} {...props} />}
      {errors.includes(key) && <em role="alert">{t[errorKeys[key]]}</em>}
    </label>
  )
  const needsPhone = form.kind === 'complaint' || form.kind === 'exchange'

  return (
    <dialog ref={dialog} className="sheet" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} aria-labelledby="contact-title">
      <div className="sheet-body">
        <header>
          <h2 id="contact-title">{sent ? t.noteSent.replace('{n}', sent.id) : t.writeUs}</h2>
          <button className="round" onClick={onClose} aria-label={t.close}>×</button>
        </header>
        {sent ? (
          <div role="status" className="sent">
            <p>{t.noteSentText}</p>
            <button className="button" onClick={onClose}>{t.done}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="hint">{t.writeUsText}</p>
            <fieldset className="chips-field">
              <legend>{t.about}</legend>
              <div className="chips">
                {noteKinds.map((k) => <button type="button" key={k} aria-pressed={form.kind === k} onClick={() => setForm({ ...form, kind: k })}>{t.noteKinds[k]}</button>)}
              </div>
            </fieldset>
            {field('message', t.yourMessage, { rows: 5, maxLength: 800 })}
            {field('name', t.name, { autoComplete: 'name', maxLength: 60 })}
            {field('phone', needsPhone ? t.phone : t.phoneOptional, { type: 'tel', autoComplete: 'tel', inputMode: 'tel', dir: 'ltr', maxLength: 20 })}
            {field('order', t.orderNumber, { inputMode: 'numeric', maxLength: 12 })}
            <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} />
            {failure && <p className="error" role="alert">{failure}</p>}
            <button className="button" disabled={sending}>{sending ? t.sending : t.sendNote}</button>
          </form>
        )}
      </div>
    </dialog>
  )
}
