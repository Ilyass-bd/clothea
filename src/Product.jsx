import { useState } from 'react'
import { inStock, percentOff, variantKey } from '../shared/rules.js'

export default function Product({ id, product, lang, t, soldOut, mySize, prefer, onAdd }) {
  const [colorId, setColor] = useState('')
  const [picked, setPicked] = useState('')
  const has = (color, size) => !soldOut.includes(variantKey(product.id, color, size))
  // Until a swatch is tapped, show a colour from the filter; never one that lacks the visitor's size.
  const liked = product.colors.filter((c) => !prefer.length || prefer.includes(c.id))
  const chosen = product.colors.find((c) => c.id === colorId) ?? liked[0] ?? product.colors[0]
  const color = mySize && !has(chosen.id, mySize) ? liked.find((c) => has(c.id, mySize)) ?? chosen : chosen
  const wanted = picked || mySize
  const size = product.sizes.includes(wanted) && has(color.id, wanted) ? wanted : ''
  const gone = !product.sizes.some((s) => inStock(product, s, soldOut))
  const colorGone = !product.sizes.some((s) => has(color.id, s))

  return (
    <li className="product" id={id} tabIndex={-1}>
      <div className="photo">
        <img src={`/photos/${color.photo ?? product.photo}`} alt={`${product.name[lang]}, ${t.colors[color.id]}`} loading="lazy" width="720" height="960" />
        {product.was && <span className="badge"><b dir="ltr">−{percentOff(product)}%</b> {t.promo}</span>}
      </div>
      <h3>{product.name[lang]}</h3>
      <p className="info">{product.info[lang]}</p>
      <p className="price"><strong>{product.price} {t.dh}</strong>{product.was && <><s>{product.was} {t.dh}</s><span className="save">{t.save.replace('{n}', product.was - product.price)}</span></>}</p>
      {product.colors.length > 1 && <div className="swatches" role="group" aria-label={t.color}>
        {product.colors.map((c) => <button key={c.id} style={{ background: c.hex }} aria-label={t.colors[c.id]} title={t.colors[c.id]} aria-pressed={c.id === color.id} onClick={() => setColor(c.id)} />)}
        <span>{t.colors[color.id]}</span>
      </div>}
      <div className="sizes" role="group" aria-label={t.size}>
        {product.sizes.map((s) => <button key={s} disabled={!has(color.id, s)} aria-pressed={size === s} onClick={() => setPicked(s)}><bdi>{s}</bdi></button>)}
      </div>
      <button className="button" disabled={!size} onClick={() => onAdd(variantKey(product.id, color.id, size))} aria-label={size ? `${t.add}: ${product.name[lang]}` : undefined}>
        {size ? t.add : gone ? t.soldOut : colorGone ? t.soldOutColor : t.chooseSize}
      </button>
    </li>
  )
}
