import { useEffect, useRef } from 'react'
import type { Book } from '../../types'
import { spineSize } from '../../utils'
import { DecorArt } from './DecorArt'
import { TOP_PLACES, layoutDecor, type PlacedDecor } from './decor'

/**
 * La estantería en pequeño, para ver dónde queda cada objeto antes de guardar. `focus` es el último
 * objeto que se ha tocado: si está en una parte de la balda que no se ve, la balda se desplaza hasta él.
 * Es decorativa: lo que enseña ya lo dicen los desplegables de cada objeto.
 */
export function DecorPreview({ name, books, decor, focus }: { name: string; books: Book[]; decor: PlacedDecor[]; focus: string | null }) {
  const row = useRef<HTMLDivElement>(null)
  const { top, start, after, end } = layoutDecor(decor, books)
  const place = decor.find((d) => d.id === focus)?.place

  useEffect(() => {
    const el = row.current
    const item = focus && el?.querySelector<HTMLElement>(`[data-decor="${focus}"]`)
    if (!el || !item) return
    el.scrollLeft = item.offsetLeft + item.offsetWidth / 2 - el.clientWidth / 2
  }, [focus, place])

  const objects = (ids: string[]) =>
    ids.map((id) => (
      <span key={id} data-decor={id} className={`shelf-decor__item shelf-decor__item--${id}`}>
        <DecorArt id={id} />
      </span>
    ))

  return (
    <div className="decor-preview" aria-hidden="true">
      <div className="bookcase__top">
        {TOP_PLACES.map((p) => (
          <div key={p} className={`bookcase__spot bookcase__spot--${p}`}>
            {objects(top[p])}
          </div>
        ))}
      </div>
      <div className="bookcase__case">
        {/* Se desplaza, pero no es una parada del teclado: aquí no hay nada que leer ni que pulsar. */}
        <div className="bookcase__row" ref={row} tabIndex={-1}>
          {objects(start)}
          {books.map((b) => {
            const { width, height } = spineSize(b)
            return [
              <span key={b.id} className="decor-preview__spine" style={{ '--w': `${width}px`, '--h': `${height}px`, '--c': b.color } as React.CSSProperties} />,
              ...objects(after.get(b.id) ?? []),
            ]
          })}
          {end.length > 0 && <div className="shelf-decor">{objects(end)}</div>}
        </div>
        <div className="plank">
          <span className="plank__plate">{name}</span>
        </div>
      </div>
    </div>
  )
}
