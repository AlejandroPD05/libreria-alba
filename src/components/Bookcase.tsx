import { Fragment, useRef, useState } from 'react'
import { useLibrary } from '../store'
import type { Book, Shelf, ShelfSort } from '../types'
import { STATUS_LABEL } from '../types'
import { percent, inkOn, spineSize } from '../utils'
import { BookForm } from './BookForm'
import { ShelfDialog } from './ShelfDialog'
import { ConfirmModal } from './Modal'
import { Icon } from './Icon'
import { DecorArt } from './decor/DecorArt'
import { DecorDialog } from './decor/DecorDialog'
import { DecorIcon } from './decor/DecorIcon'
import { MAX_DECOR, TOP_PLACES, layoutDecor, shelfDecor, useFreshDecor } from './decor/decor'
import { SHELF_SORTS, sortOf } from '../sorting'
import { reducedMotion } from '../motion'

export const NO_SHELF = '__sin-estanteria'

/**
 * Una estantería: un nicho de madera con la luz de la lámpara cayendo por la pared del fondo,
 * los lomos apoyados en la balda y una placa de latón con el nombre.
 * `data-settle` marca lo que se recoloca con movimiento al filtrar u ordenar (ver Library).
 * Sus objetos de decoración (`shelf.decor`) se posan donde diga `shelf.decorAt`: encima del mueble, al
 * principio de la balda, detrás de un libro o, sin decir nada, al final.
 * `books` llega ya ordenado con el orden de la estantería (`shelf.sort`, por autor si no tiene). «Sin
 * estantería» no existe en la cuenta: su orden lo guarda la Biblioteca en el dispositivo (`onSort`).
 * `onReorder` avisa justo antes de cambiar el orden, para que los libros se deslicen a su sitio nuevo.
 */
export function Bookcase({
  shelf,
  books,
  onOpenBook,
  onReorder,
  onSort,
}: {
  shelf: Shelf
  books: Book[]
  onOpenBook: (id: string) => void
  onReorder?: () => void
  onSort?: (sort: ShelfSort) => void
}) {
  const { dispatch } = useLibrary()
  const row = useRef<HTMLDivElement>(null)
  const virtual = shelf.id === NO_SHELF
  const sort = sortOf(shelf)
  const changeSort = (next: ShelfSort) => {
    if (next === sort) return
    onReorder?.()
    // Los primeros son los que se buscan: si la balda estaba desplazada, vuelve al principio.
    row.current?.scrollTo({ left: 0, behavior: reducedMotion() ? 'instant' : 'smooth' })
    if (onSort) onSort(next)
    else dispatch({ type: 'setShelfSort', id: shelf.id, sort: next })
  }
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [decorating, setDecorating] = useState(false)
  const decor = virtual ? [] : shelfDecor(shelf)
  const fresh = useFreshDecor(decor)
  const { top, start, after, end } = layoutDecor(decor, books)
  const onTop = TOP_PLACES.reduce((n, p) => n + top[p].length, 0)

  /** `at` va en la clave: al cambiar de sitio un objeto se posa en el nuevo, no se desliza por el mueble. */
  const objects = (ids: string[], at: string) =>
    ids.map((id) => (
      <span
        key={`${id}@${at}`}
        className={`shelf-decor__item shelf-decor__item--${id}${fresh.includes(id) ? ' is-fresh' : ''}`}
        data-settle={`${shelf.id}:decor:${id}@${at}`}
        style={fresh.includes(id) ? ({ '--i': fresh.indexOf(id) } as React.CSSProperties) : undefined}
        aria-hidden="true"
      >
        <DecorArt id={id} />
      </span>
    ))

  return (
    <section className="bookcase" aria-labelledby={`shelf-${shelf.id}`} data-settle={`shelf:${shelf.id}`}>
      <header className="bookcase__head">
        <h2 id={`shelf-${shelf.id}`}>{shelf.name}</h2>
        {!virtual && <span className="tag">{shelf.kind === 'genero' ? 'género' : 'etiqueta'}</span>}
        <span className="muted small bookcase__count">
          {books.length} {books.length === 1 ? 'libro' : 'libros'}
        </span>
        <div className="bookcase__tools">
          {books.length > 1 && (
            <label className="shelf-sort" title="Ordenar los libros">
              <Icon name="sort" size={15} />
              <select value={sort} onChange={(e) => changeSort(e.target.value as ShelfSort)} aria-label={`Ordenar ${shelf.name} por`}>
                {SHELF_SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!virtual && (
            <>
              <button type="button" className="icon-btn" onClick={() => setDecorating(true)} aria-label={`Decorar ${shelf.name}`} title="Decorar">
                <DecorIcon size={17} />
              </button>
              <button type="button" className="icon-btn" onClick={() => setEditing(true)} aria-label={`Editar ${shelf.name}`} title="Editar">
                <Icon name="edit" size={17} />
              </button>
              <button type="button" className="icon-btn" onClick={() => setDeleting(true)} aria-label={`Borrar ${shelf.name}`} title="Borrar">
                <Icon name="trash" size={17} />
              </button>
            </>
          )}
        </div>
      </header>

      {onTop > 0 && (
        <div className={`bookcase__top${onTop >= MAX_DECOR ? ' is-full' : ''}`} aria-hidden="true">
          {TOP_PLACES.map((p) => (
            <div key={p} className={`bookcase__spot bookcase__spot--${p}`}>
              {objects(top[p], p)}
            </div>
          ))}
        </div>
      )}
      <div className="bookcase__case">
        <div className="bookcase__row" ref={row}>
          {objects(start, 'inicio')}
          {books.map((b) => (
            <Fragment key={b.id}>
              <Spine book={b} settle={`${shelf.id}:${b.id}`} onClick={() => onOpenBook(b.id)} />
              {objects(after.get(b.id) ?? [], b.id)}
            </Fragment>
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
          {end.length > 0 && <div className="shelf-decor">{objects(end, 'final')}</div>}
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
  const { width, height } = spineSize(book)
  const pct = percent(book.pagesRead, book.totalPages)

  return (
    <button
      type="button"
      className={`spine spine--${book.status}`}
      data-vt-book={book.id}
      data-finish={book.finish}
      data-ribbon={book.ribbon}
      data-settle={settle}
      style={{ '--w': `${width}px`, '--h': `${height}px`, '--c': book.color, '--ink': inkOn(book.color) } as React.CSSProperties}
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
