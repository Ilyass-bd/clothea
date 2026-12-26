import { useEffect, useRef } from 'react'
import config from './shop.js'

const sizesOf = (isClothes) => [...new Set(config.products.filter((p) => (p.dept === 'clothes') === isClothes).flatMap((p) => p.sizes))]
const order = ['4', '6', '8', '10', 'S', 'M', 'L', 'XL', 'XXL']
const shoeSizes = sizesOf(false).sort((a, b) => a - b)
const clothSizes = sizesOf(true).sort((a, b) => order.indexOf(a) - order.indexOf(b))
const colors = [...new Map(config.products.flatMap((p) => p.colors).map((c) => [c.id, c.hex]))]
const prices = config.products.map((p) => p.price)
export const lowest = Math.floor(Math.min(...prices) / 10) * 10
export const highest = Math.ceil(Math.max(...prices) / 10) * 10

/** The filter panel. Choices apply at once, so the button at the bottom only closes it. */
export default function Filters({ open, onClose, t, filters, change, clear, count }) {
  const dialog = useRef(null)
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal()
    if (!open && dialog.current.open) dialog.current.close()
  }, [open])

  const { audience, sizes, min, max, sale } = filters
  const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])
  const share = (value) => ((value - lowest) / (highest - lowest)) * 100
  const sizeRow = (label, key, list) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="chips">
        {list.map((s) => <button key={s} aria-pressed={sizes[key] === s} onClick={() => change({ sizes: { ...sizes, [key]: sizes[key] === s ? '' : s } })}><bdi>{s}</bdi></button>)}
      </div>
    </fieldset>
  )

  return (
    <dialog ref={dialog} className="sheet" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} aria-labelledby="filters-title">
      <div className="sheet-body filter-body">
        <header>
          <h2 id="filters-title">{t.filters}</h2>
          <button className="round" onClick={onClose} aria-label={t.close}>×</button>
        </header>

        <fieldset>
          <legend>{t.audience}</legend>
          <div className="chips">
            {['', ...config.audiences].map((v) => <button key={v} aria-pressed={audience === v} onClick={() => change({ audience: v })}>{v ? t[v] : t.all}</button>)}
          </div>
        </fieldset>

        <fieldset>
          <legend>{t.price}</legend>
          <p className="range-values"><bdi>{min} {t.dh}</bdi><bdi>{max} {t.dh}</bdi></p>
          <div className="range" style={{ '--from': `${share(min)}%`, '--to': `${share(max)}%` }}>
            <input type="range" min={lowest} max={highest} step="10" value={min} aria-label={t.priceFrom} onChange={(e) => change({ min: Math.min(Number(e.target.value), max - 10) })} />
            <input type="range" min={lowest} max={highest} step="10" value={max} aria-label={t.priceTo} onChange={(e) => change({ max: Math.max(Number(e.target.value), min + 10) })} />
          </div>
        </fieldset>

        {sizeRow(t.shoeSize, 'shoes', shoeSizes)}
        {sizeRow(t.clothSize, 'clothes', clothSizes)}

        <fieldset>
          <legend>{t.color}</legend>
          <div className="chips colors">
            {colors.map(([id, hex]) => <button key={id} aria-pressed={filters.colors.includes(id)} onClick={() => change({ colors: toggle(filters.colors, id) })}><i style={{ background: hex }} />{t.colors[id]}</button>)}
          </div>
        </fieldset>

        {config.promo && <label className="switch"><input type="checkbox" checked={sale} onChange={(e) => change({ sale: e.target.checked })} />{t.onSale}</label>}

        <div className="filter-foot">
          <button className="link" onClick={clear}>{t.clearAll}</button>
          <button className="button" onClick={onClose}>{t.show.replace('{n}', count)}</button>
        </div>
      </div>
    </dialog>
  )
}
