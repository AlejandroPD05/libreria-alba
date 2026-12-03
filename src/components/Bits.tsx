import { useState } from 'react'
import type { Book } from '../types'
import { reducedMotion } from '../motion'
import { percent, inkOn } from '../utils'
import { Icon } from './Icon'
import { pop } from './ficha/anim'

/**
 * Portada plana: la imagen si existe, si no una tapa de cuero con letras doradas. El acabado del
 * libro (`data-finish`, rewards.css) solo se pinta sobre la tapa generada, nunca encima de una foto.
 */
export function Cover({ book, className = '', priority = false }: { book: Book; className?: string; priority?: boolean }) {
  // Una portada enlazada (Google Books) puede no cargar sin conexión: entonces, la tapa generada.
  const [broken, setBroken] = useState<string | null>(null)
  return (
    <div className={`cover ${className}`} data-finish={book.finish} style={{ '--c': book.color, '--ink': inkOn(book.color) } as React.CSSProperties}>
      {book.coverFront && broken !== book.coverFront ? (
        <img
          src={book.coverFront}
          alt=""
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          draggable={false}
          onError={() => setBroken(book.coverFront ?? null)}
        />
      ) : (
        <GeneratedCover book={book} />
      )}
    </div>
  )
}

export function GeneratedCover({ book }: { book: Book }) {
  return (
    <div className="gen-cover">
      <div className="gen-cover__frame">
        <span className="gen-cover__orn" aria-hidden>
          ❦
        </span>
        <strong>{book.title}</strong>
        <span className="gen-cover__rule" aria-hidden />
        <span className="gen-cover__author">{book.author || 'Anónimo'}</span>
      </div>
    </div>
  )
}

/** Barra de progreso: el relleno ocupa toda la pista y se escala, así la tinta fluye sin animar el ancho. */
export function ProgressBar({ book, thin }: { book: Book; thin?: boolean }) {
  const pct = percent(book.pagesRead, book.totalPages)
  return (
    <span className={`pbar${thin ? ' pbar--thin' : ''}${pct >= 100 ? ' is-full' : ''}`} role="presentation">
      <span className="pbar__fill" style={{ '--pct': pct / 100 } as React.CSSProperties} />
    </span>
  )
}

const fill = (value: number, i: number) => `${Math.max(0, Math.min(1, value - i + 1)) * 100}%`

/** Motas doradas que salen de la estrella al puntuar: seis, cortas y dentro de su caja. */
const FLECKS = [0, 60, 120, 180, 240, 300]

/** Valoración de 0 a 5 en medias estrellas. */
export function Stars({
  value = 0,
  onChange,
  size = 22,
}: {
  value?: number
  onChange?: (v: number | undefined) => void
  size?: number
}) {
  // Al pasar el ratón (o enfocar con el teclado) se previsualiza la nota antes de elegirla.
  const [hover, setHover] = useState<number | null>(null)
  const [burst, setBurst] = useState<{ star: number; n: number } | null>(null)
  if (!onChange) {
    return (
      <span className="stars" aria-label={`${value} de 5 estrellas`} style={{ '--s': `${size}px` } as React.CSSProperties}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="stars__one" style={{ '--fill': fill(value, i) } as React.CSSProperties}>
            <Icon name="star" size={size} filled />
          </span>
        ))}
      </span>
    )
  }
  const shown = hover ?? value
  return (
    <span
      className={`stars stars--edit${hover !== null && hover !== value ? ' is-preview' : ''}`}
      role="radiogroup"
      aria-label="Valoración"
      style={{ '--s': `${size}px` } as React.CSSProperties}
      onPointerLeave={() => setHover(null)}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="stars__one" style={{ '--fill': fill(shown, i) } as React.CSSProperties}>
          <Icon name="star" size={size} filled />
          {[i - 0.5, i].map((v, k) => (
            <button
              key={v}
              type="button"
              className={`stars__hit stars__hit--${k ? 'r' : 'l'}`}
              role="radio"
              aria-checked={value === v}
              aria-label={`${v} estrellas`}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(v)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHover(v)}
              onBlur={() => setHover(null)}
              onClick={(e) => {
                const next = value === v ? undefined : v
                onChange(next)
                setHover(null)
                if (next === undefined) return
                pop(e.currentTarget.parentElement, 0.62)
                if (!reducedMotion()) setBurst((b) => ({ star: i, n: (b?.n ?? 0) + 1 }))
              }}
            />
          ))}
          {burst?.star === i && (
            <span key={burst.n} className="stars__burst" aria-hidden onAnimationEnd={(e) => e.target !== e.currentTarget && 'last' in (e.target as HTMLElement).dataset && setBurst(null)}>
              {FLECKS.map((a, k) => (
                <span key={a} style={{ '--a': `${a + i * 17}deg` } as React.CSSProperties} data-last={k === FLECKS.length - 1 ? '' : undefined} />
              ))}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

/** Contador con − y +: la cifra rueda hacia arriba al sumar y hacia abajo al restar. */
export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  // Estado derivado durante el render: al cambiar `value`, la cifra anterior sale y la nueva entra.
  const [roll, setRoll] = useState<{ value: number; from: number | null; dir: 'up' | 'down'; n: number }>({ value, from: null, dir: 'up', n: 0 })
  if (roll.value !== value) setRoll({ value, from: roll.value, dir: value > roll.value ? 'up' : 'down', n: roll.n + 1 })
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="Restar uno" disabled={value <= min}>
        <Icon name="minus" size={16} />
      </button>
      <output aria-live="polite" className="stepper__roll" data-dir={roll.dir}>
        {roll.from !== null && !reducedMotion() && (
          <span
            key={`o${roll.n}`}
            className="stepper__num stepper__num--out"
            aria-hidden
            onAnimationEnd={() => setRoll((r) => (r.n === roll.n ? { ...r, from: null } : r))}
          >
            {roll.from}
          </span>
        )}
        <span key={`i${roll.n}`} className={`stepper__num${roll.n ? ' stepper__num--in' : ''}`}>
          {value}
        </span>
      </output>
      <button type="button" onClick={() => onChange(value + 1)} aria-label="Sumar uno">
        <Icon name="plus" size={16} />
      </button>
    </div>
  )
}
