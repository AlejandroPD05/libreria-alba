import type { Book } from '../types'
import { percent } from '../utils'
import { Icon } from './Icon'

/** Portada plana: la imagen si existe, si no una tapa de cuero con letras doradas. */
export function Cover({ book, className = '', priority = false }: { book: Book; className?: string; priority?: boolean }) {
  return (
    <div className={`cover ${className}`} style={{ '--c': book.color } as React.CSSProperties}>
      {book.coverFront ? (
        <img src={book.coverFront} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} draggable={false} />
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

export function ProgressBar({ book, thin }: { book: Book; thin?: boolean }) {
  const pct = percent(book.pagesRead, book.totalPages)
  return (
    <span className={`pbar${thin ? ' pbar--thin' : ''}`} role="presentation">
      <span style={{ width: `${pct}%` }} />
    </span>
  )
}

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
  if (!onChange) {
    return (
      <span className="stars" aria-label={`${value} de 5 estrellas`} style={{ '--s': `${size}px` } as React.CSSProperties}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="stars__one" style={{ '--fill': `${Math.max(0, Math.min(1, value - i + 1)) * 100}%` } as React.CSSProperties}>
            <Icon name="star" size={size} filled />
          </span>
        ))}
      </span>
    )
  }
  return (
    <span className="stars stars--edit" role="radiogroup" aria-label="Valoración" style={{ '--s': `${size}px` } as React.CSSProperties}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="stars__one" style={{ '--fill': `${Math.max(0, Math.min(1, value - i + 1)) * 100}%` } as React.CSSProperties}>
          <Icon name="star" size={size} filled />
          {[i - 0.5, i].map((v, k) => (
            <button
              key={v}
              type="button"
              className={`stars__hit stars__hit--${k ? 'r' : 'l'}`}
              role="radio"
              aria-checked={value === v}
              aria-label={`${v} estrellas`}
              onClick={() => onChange(value === v ? undefined : v)}
            />
          ))}
        </span>
      ))}
    </span>
  )
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="Restar uno" disabled={value <= min}>
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} aria-label="Sumar uno">
        +
      </button>
    </div>
  )
}
