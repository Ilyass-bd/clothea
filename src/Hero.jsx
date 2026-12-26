import { useEffect, useRef, useState } from 'react'

const seconds = 6

/** The picture slider. It turns by itself, stops while you use it, and can be swiped or paused. */
export default function Hero({ slides, t }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [held, setHeld] = useState(false)
  const start = useRef(null)
  const running = !paused && !held
  const go = (step) => setIndex((i) => (i + step + slides.length) % slides.length)

  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => go(1), seconds * 1000)
    return () => clearTimeout(timer)
  }, [index, running])

  function swipe(e) {
    const moved = e.clientX - start.current
    start.current = null
    // In Arabic the next picture is on the other side.
    if (Math.abs(moved) > 50) go((moved < 0) === (document.documentElement.dir !== 'rtl') ? 1 : -1)
  }

  return (
    <section className="hero" aria-roledescription="carousel" aria-label={t.shopNow}
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      onPointerDown={(e) => { start.current = e.clientX }} onPointerUp={(e) => start.current !== null && swipe(e)}>
      {slides.map((s, i) => (
        <div key={s.photo} className={i === index ? 'slide on' : 'slide'} aria-hidden={i !== index} inert={i !== index}>
          <img src={`/photos/${s.photo}.jpg`} alt="" width="1600" height="900" draggable="false" style={{ objectPosition: s.focus }} />
          <div className="caption">
            {i === 0 ? <h1>{s.title}</h1> : <h2>{s.title}</h2>}
            <p>{s.lead}</p>
            <button onClick={s.action}>{s.button}</button>
          </div>
        </div>
      ))}
      <div className="controls">
        <div className="bars">
          {slides.map((s, i) => (
            <button key={s.photo} aria-label={`${t.picture} ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)}>
              <i className={i === index && running ? 'filling' : ''} style={{ animationDuration: `${seconds}s` }} />
            </button>
          ))}
        </div>
        <button className="arrow" onClick={() => setPaused(!paused)} aria-label={paused ? t.play : t.pause}>{paused ? '▶' : '❚❚'}</button>
        <button className="arrow" onClick={() => go(-1)} aria-label={t.previous}><span>‹</span></button>
        <button className="arrow" onClick={() => go(1)} aria-label={t.next}><span>›</span></button>
      </div>
    </section>
  )
}
