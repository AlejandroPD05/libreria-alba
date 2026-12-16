import { useEffect, useState } from 'react'
import { useLibrary } from '../store'
import type { Book } from '../types'
import { reducedMotion } from '../motion'
import { Cover, Stars } from './Bits'
import { Modal } from './Modal'

/** Margen para que se cierre el diálogo anterior y se vea estampar el sello de «Terminado». */
const WAIT = 900

/**
 * Pregunta las estrellas de un libro justo después de terminarlo, se haya terminado desde donde se
 * haya terminado (`justFinished` de la biblioteca). Va una sola vez, en App.
 */
export function RatePrompt() {
  const { state, justFinished, clearFinished } = useLibrary()
  const [open, setOpen] = useState<string | null>(null)
  const book = state.books.find((b) => b.id === justFinished)
  // Si mientras tanto se borra o deja de estar terminado, ya no hay nada que preguntar.
  const gone = !!justFinished && book?.status !== 'terminado'

  useEffect(() => {
    if (!justFinished) return setOpen(null)
    if (gone) return clearFinished()
    const id = window.setTimeout(() => setOpen(justFinished), reducedMotion() ? 0 : WAIT)
    return () => window.clearTimeout(id)
  }, [justFinished, gone, clearFinished])

  if (!book || gone || open !== book.id) return null
  return <RateDialog key={book.id} book={book} onClose={clearFinished} />
}

const stars = (v: number) => `${v.toLocaleString('es')} ${v === 1 ? 'estrella' : 'estrellas'}`

function RateDialog({ book, onClose }: { book: Book; onClose: () => void }) {
  const { dispatch } = useLibrary()
  const [rating, setRating] = useState(book.rating)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) return
    if (rating !== book.rating) dispatch({ type: 'updateBook', id: book.id, patch: { rating } })
    onClose()
  }

  return (
    <Modal title="¡Libro terminado!" onClose={onClose}>
      <form className="form rate" onSubmit={submit}>
        <Cover book={book} className="rate__cover" priority />
        <p className="rate__ask">¿Cuántas estrellas le das a «{book.title}»?</p>
        <Stars value={rating} size={44} onChange={setRating} />
        <p className="muted small rate__value" role="status">
          {rating ? stars(rating) : 'Toca la mitad izquierda de una estrella para dar media.'}
        </p>
        {book.rating !== undefined && <p className="muted small">Ya le habías puesto {stars(book.rating)}.</p>}
        <div className="form-actions rate__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Ahora no
          </button>
          <button type="submit" className="btn" disabled={!rating}>
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  )
}
