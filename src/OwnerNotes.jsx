import { useState } from 'react'
import { whatsappUrl } from '../shared/rules.js'

/** How long someone has been waiting, in the reader's language. */
const since = (time, lang) => {
  const minutes = Math.round((time - Date.now()) / 60_000)
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  if (minutes > -60) return format.format(minutes, 'minute')
  return minutes > -1440 ? format.format(Math.round(minutes / 60), 'hour') : format.format(Math.round(minutes / 1440), 'day')
}

function Note({ n, t, lang, change }) {
  const [reply, setReply] = useState(n.reply)
  const send = (status) => change(`notes/${n.id}`, { method: 'PATCH', body: JSON.stringify({ status, reply }) })

  return (
    <li className={n.status === 'new' ? 'ticket waiting' : 'ticket'}>
      <h2>{t.noteKinds[n.kind]} <bdi>#{n.id}</bdi></h2>
      <p><bdi>{n.name}</bdi>, {since(n.createdAt, lang)}{n.order && <>, {t.orderNumber} <bdi>{n.order}</bdi></>}</p>
      <blockquote dir="auto">{n.message}</blockquote>
      {n.phone && (
        <div className="actions">
          <a className="button" href={`tel:${n.phone}`} dir="ltr">{n.phone}</a>
          <a className="button line" href={whatsappUrl(`212${n.phone.slice(1)}`, reply)} target="_blank" rel="noreferrer">WhatsApp</a>
        </div>
      )}
      <label className="field"><span>{t.answer}</span><textarea rows={3} maxLength={800} value={reply} onChange={(e) => setReply(e.target.value)} /></label>
      <button className="button" onClick={() => send('done')}>{t.answerAndClose}</button>
      {n.status === 'done' && <button className="link" onClick={() => send('new')}>{t.reopen}</button>}
      <button className="link" onClick={() => window.confirm(t.confirmRemoveNote.replace('{n}', n.name)) && change(`notes/${n.id}`, { method: 'DELETE' })}>{t.remove}</button>
    </li>
  )
}

export default function OwnerNotes({ notes, t, lang, change }) {
  if (!notes.length) return <p>{t.noNotes}</p>
  // Those still waiting come first, the longest wait at the top.
  const sorted = [...notes].sort((a, b) => (a.status === 'new' ? 0 : 1) - (b.status === 'new' ? 0 : 1) || (a.status === 'new' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt))
  return <ul className="grid">{sorted.map((n) => <Note key={n.id} n={n} t={t} lang={lang} change={change} />)}</ul>
}
