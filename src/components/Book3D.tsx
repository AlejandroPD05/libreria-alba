import { useRef, useState } from 'react'
import type { Book } from '../types'
import { clamp } from '../utils'
import { GeneratedCover } from './Bits'
import { Barcode } from './Barcode'

const W = 230
const H = 340

type Face = 'portada' | 'dorso' | 'contraportada'
const PRESETS: Record<Face, number> = { portada: -18, dorso: 90, contraportada: 180 }

export function Book3D({ book }: { book: Book }) {
  const D = Math.round(clamp(book.totalPages / 9, 22, 64))
  const [rot, setRot] = useState({ x: -8, y: -18 })
  const [animating, setAnimating] = useState(true)
  const drag = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null)

  const goTo = (face: Face) => {
    setAnimating(true)
    // Gira por el camino más corto desde la rotación actual.
    const target = PRESETS[face]
    const turns = Math.round((rot.y - target) / 360)
    setRot({ x: -6, y: target + turns * 360 })
  }

  const face = (() => {
    const y = ((rot.y % 360) + 360) % 360
    if (y > 45 && y < 135) return 'dorso'
    if (y >= 135 && y <= 225) return 'contraportada'
    return 'portada'
  })()

  return (
    <div className="book3d">
      <div
        className="book3d__stage"
        tabIndex={0}
        role="img"
        aria-label={`Libro en 3D: ${book.title}. Arrastra o usa las flechas para girarlo.`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, rx: rot.x, ry: rot.y }
          setAnimating(false)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          setRot({
            x: clamp(d.rx - (e.clientY - d.y) * 0.35, -55, 55),
            y: d.ry + (e.clientX - d.x) * 0.55,
          })
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 45 : 15
          const map: Record<string, [number, number]> = {
            ArrowLeft: [0, -step],
            ArrowRight: [0, step],
            ArrowUp: [step, 0],
            ArrowDown: [-step, 0],
          }
          const m = map[e.key]
          if (!m) return
          e.preventDefault()
          setAnimating(true)
          setRot((r) => ({ x: clamp(r.x + m[0], -55, 55), y: r.y + m[1] }))
        }}
      >
        <div
          className={`book3d__book${animating ? ' is-animating' : ''}`}
          style={
            {
              '--w': `${W}px`,
              '--h': `${H}px`,
              '--d': `${D}px`,
              '--c': book.color,
              transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
            } as React.CSSProperties
          }
        >
          <div className="b3-face b3-front">
            {book.coverFront ? <img src={book.coverFront} alt="" draggable={false} /> : <GeneratedCover book={book} />}
          </div>
          <div className="b3-face b3-back">
            {book.coverBack ? <img src={book.coverBack} alt="" draggable={false} /> : <GeneratedBack book={book} />}
          </div>
          <div className="b3-face b3-spine">
            <span className="b3-spine__title">{book.title}</span>
            {book.author && <span className="b3-spine__author">{book.author.split(',')[0]}</span>}
            {book.publisher && <span className="b3-spine__publisher">{book.publisher}</span>}
          </div>
          <div className="b3-face b3-pages b3-pages--side" />
          <div className="b3-face b3-pages b3-pages--top" />
          <div className="b3-face b3-pages b3-pages--bottom" />
        </div>
        <div className="book3d__shadow" aria-hidden />
      </div>

      <div className="segmented segmented--small" aria-label="Ver cara del libro">
        {(Object.keys(PRESETS) as Face[]).map((f) => (
          <button key={f} type="button" className={face === f ? 'is-on' : ''} onClick={() => goTo(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>
      <p className="muted small book3d__hint">Arrastra el libro para girarlo</p>
    </div>
  )
}

/** Contraportada compuesta con los datos reales: sinopsis, editorial y el código de barras del ISBN. */
function GeneratedBack({ book }: { book: Book }) {
  return (
    <div className="gen-cover gen-cover--back">
      <p>{book.synopsis || 'Añade una sinopsis o una foto de la contraportada desde «Editar» para verla aquí.'}</p>
      <div className="gen-cover__foot">
        {book.publisher && <span className="gen-cover__publisher">{book.publisher}</span>}
        <Barcode isbn={book.isbn} />
      </div>
    </div>
  )
}
