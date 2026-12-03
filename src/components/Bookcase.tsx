import { useState } from 'react'
import { useLibrary } from '../store'
import type { Book, Shelf } from '../types'
import { STATUS_LABEL } from '../types'
import { hash01, percent, inkOn } from '../utils'
import { BookForm } from './BookForm'
import { ShelfDialog } from './ShelfDialog'
import { ConfirmModal } from './Modal'
import { Icon } from './Icon'
import { DecorArt } from './decor/DecorArt'
import { DecorDialog } from './decor/DecorDialog'
import { DecorIcon } from './decor/DecorIcon'
import { shelfDecor, useFreshDecor } from './decor/decor'

export const NO_SHELF = '__sin-estanteria'

/**
 * Una estantería: un nicho de madera con la luz de la lámpara cayendo por la pared del fondo,
 * los lomos apoyados en la balda y una placa de latón con el nombre.
 * `data-settle` marca lo que se recoloca con movimiento al filtrar u ordenar (ver Library).
 * Al final de la balda se posan sus objetos de decoración (`shelf.decor`, hasta tres).
 */
export function Bookcase({ shelf, books: filtered, onOpenBook }: { shelf: Shelf; books?: Book[]; onOpenBook: (id: string) => void }) {
  const { state, dispatch } = useLibrary()
  const virtual = shelf.id === NO_SHELF
  const books = (filtered ?? state.books).filter((b) => (virtual ? b.shelfIds.length === 0 : b.shelfIds.includes(shelf.id)))
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [decorating, setDecorating] = useState(false)
  const decor = virtual ? [] : shelfDecor(shelf)
  const fresh = useFreshDecor(decor)

  return (
    <section className="bookcase" aria-labelledby={`shelf-${shelf.id}`} data-settle={`shelf:${shelf.id}`}>
      <header className="bookcase__head">
        <h2 id={`shelf-${shelf.id}`}>{shelf.name}</h2>
        {!virtual && <span className="tag">{shelf.kind === 'genero' ? 'género' : 'etiqueta'}</span>}
        <span className="muted small bookcase__count">
          {books.length} {books.length === 1 ? 'libro' : 'libros'}
        </span>
        {!virtual && <div className="bookcase__tools">
          <button type="button" className="icon-btn" onClick={() => setDecorating(true)} aria-label={`Decorar ${shelf.name}`} title="Decorar">
            <DecorIcon size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={() => setEditing(true)} aria-label={`Editar ${shelf.name}`} title="Editar">
            <Icon name="edit" size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={() => setDeleting(true)} aria-label={`Borrar ${shelf.name}`} title="Borrar">
            <Icon name="trash" size={17} />
          </button>
        </div>}
      </header>

      <div className="bookcase__case">
        <div className="bookcase__row">
          {books.map((b) => (
            <Spine key={b.id} book={b} settle={`${shelf.id}:${b.id}`} onClick={() => onOpenBook(b.id)} />
          ))}
          <button
            type="button"
            className="spine spine--add"
            data-settle={`${shelf.id}:+`}
            onClick={() => setAdding(true)}
            aria-label={`Añadir libro a ${shelf.name}`}
          >
            <span className="spine__plus">
              <Icon name="plus" size={22} />
            </span>
          </button>
          {books.length === 0 && <p className="bookcase__hint">Todavía no hay libros en esta estantería.</p>}
          {decor.length > 0 && (
            <div className="shelf-decor" aria-hidden="true">
              {decor.map((id) => (
                <span
                  key={id}
                  className={`shelf-decor__item shelf-decor__item--${id}${fresh.includes(id) ? ' is-fresh' : ''}`}
                  data-settle={`${shelf.id}:decor:${id}`}
                  style={fresh.includes(id) ? ({ '--i': fresh.indexOf(id) } as React.CSSProperties) : undefined}
                >
                  <DecorArt id={id} />
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="plank">
          <span className="plank__plate">{shelf.name}</span>
        </div>
      </div>

      {adding && <BookForm shelfId={virtual ? undefined : shelf.id} onClose={() => setAdding(false)} onCreated={onOpenBook} />}
      {editing && <ShelfDialog shelf={shelf} onClose={() => setEditing(false)} />}
      {decorating && <DecorDialog shelf={shelf} onClose={() => setDecorating(false)} />}
      {deleting && (
        <ConfirmModal
          title="Borrar estantería"
          message={`Se borrará la estantería «${shelf.name}». Sus libros se quedan en la biblioteca.`}
          confirmLabel="Borrar estantería"
          onConfirm={() => dispatch({ type: 'deleteShelf', id: shelf.id, withBooks: false })}
          onClose={() => setDeleting(false)}
        />
      )}
    </section>
  )
}

function Spine({ book, settle, onClick }: { book: Book; settle: string; onClick: () => void }) {
  const r = hash01(book.id)
  const width = Math.round(Math.min(64, Math.max(34, 24 + book.totalPages / 16)))
  const height = Math.round(182 + r * 52)
  const pct = percent(book.pagesRead, book.totalPages)
  const tilt = (book.status === 'por-leer' || book.status === 'deseado') && r > 0.8 ? -4 : 0

  return (
    <button
      type="button"
      className={`spine spine--${book.status}${tilt ? ' spine--leaning' : ''}`}
      data-vt-book={book.id}
      data-finish={book.finish}
      data-ribbon={book.ribbon}
      data-settle={settle}
      style={{ '--w': `${width}px`, '--h': `${height}px`, '--c': book.color, '--ink': inkOn(book.color), '--tilt': `${tilt}deg` } as React.CSSProperties}
      onClick={onClick}
      title={`${book.title}${book.author ? `, de ${book.author}` : ''}. ${STATUS_LABEL[book.status]}, ${pct}%`}
      aria-label={`${book.title}, ${STATUS_LABEL[book.status]}, ${pct}% leído`}
    >
      <span className="spine__shadow" aria-hidden />
      <span className="spine__band spine__band--head" aria-hidden />
      {book.ribbon && <span className="spine__ribbon" aria-hidden />}
      <span className="spine__title" style={{ fontSize: book.title.length <= 12 ? '1rem' : book.title.length <= 20 ? '0.86rem' : '0.76rem' }}>
        {book.title}
      </span>
      {book.author && book.title.length <= 16 && <span className="spine__author">{book.author.split(',')[0]}</span>}
      {(book.status === 'leyendo' || book.status === 'pausado') && (
        <span className="spine__progress" aria-hidden>
          <span style={{ transform: `scaleY(${pct / 100})` }} />
        </span>
      )}
      {book.status === 'terminado' && (
        <span className="spine__done" aria-hidden>
          <Icon name="check" size={13} />
        </span>
      )}
      <span className="spine__band spine__band--tail" aria-hidden />
    </button>
  )
}
