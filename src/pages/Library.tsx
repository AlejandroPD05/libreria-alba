import { useState } from 'react'
import { useLibrary } from '../store'
import { STATUSES, STATUS_LABEL, type Book, type ReadingStatus, type Shelf } from '../types'
import { percent } from '../utils'
import { Bookcase, NO_SHELF } from '../components/Bookcase'
import { BookForm } from '../components/BookForm'
import { ShelfDialog } from '../components/ShelfDialog'
import { Cover, ProgressBar, Stars } from '../components/Bits'
import { Icon } from '../components/Icon'

type Sort = 'recientes' | 'titulo' | 'autor' | 'progreso' | 'valoracion'
const SORT_LABEL: Record<Sort, string> = {
  recientes: 'Añadidos recientemente',
  titulo: 'Título',
  autor: 'Autor',
  progreso: 'Progreso',
  valoracion: 'Valoración',
}
const VIEW_KEY = 'libreria.view'

const collator = new Intl.Collator('es', { sensitivity: 'base' })
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function sortBooks(books: Book[], sort: Sort) {
  const list = [...books]
  switch (sort) {
    case 'titulo':
      return list.sort((a, b) => collator.compare(a.title, b.title))
    case 'autor':
      return list.sort((a, b) => collator.compare(a.author, b.author))
    case 'progreso':
      return list.sort((a, b) => b.pagesRead / b.totalPages - a.pagesRead / a.totalPages)
    case 'valoracion':
      return list.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
    default:
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
}

export function Library({ onOpenBook }: { onOpenBook: (id: string) => void }) {
  const { state } = useLibrary()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<ReadingStatus | 'todos'>('todos')
  const [sort, setSort] = useState<Sort>('recientes')
  const [view, setView] = useState<'estanterias' | 'cuadricula'>(() =>
    localStorage.getItem(VIEW_KEY) === 'cuadricula' ? 'cuadricula' : 'estanterias',
  )
  const [adding, setAdding] = useState(false)
  const [creatingShelf, setCreatingShelf] = useState(false)

  const q = norm(query.trim())
  const filtered = sortBooks(
    state.books.filter(
      (b) => (status === 'todos' || b.status === status) && (!q || norm(`${b.title} ${b.author} ${b.isbn ?? ''}`).includes(q)),
    ),
    sort,
  )
  const filtering = status !== 'todos' || !!q
  const count = (s: ReadingStatus) => state.books.filter((b) => b.status === s).length
  const loose = filtered.filter((b) => b.shelfIds.length === 0)
  const looseShelf: Shelf = { id: NO_SHELF, name: 'Sin estantería', kind: 'etiqueta', createdAt: '' }

  const changeView = (v: typeof view) => {
    setView(v)
    localStorage.setItem(VIEW_KEY, v)
  }

  return (
    <div className="library-page">
      <header className="page-head">
        <div>
          <h1>Biblioteca</h1>
          <p className="page-head__meta">
            {state.books.length} {state.books.length === 1 ? 'volumen' : 'volúmenes'}
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn btn--ghost" onClick={() => setCreatingShelf(true)}>
            <Icon name="shelf" size={17} /> Estantería
          </button>
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            <Icon name="plus" size={17} /> Añadir libro
          </button>
        </div>
      </header>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por título, autor o ISBN" aria-label="Buscar en la biblioteca" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar">
          {(Object.keys(SORT_LABEL) as Sort[]).map((s) => (
            <option key={s} value={s}>
              {SORT_LABEL[s]}
            </option>
          ))}
        </select>
        <div className="segmented segmented--icons" role="radiogroup" aria-label="Vista">
          <button type="button" role="radio" aria-checked={view === 'estanterias'} className={view === 'estanterias' ? 'is-on' : ''} onClick={() => changeView('estanterias')} title="Estanterías">
            <Icon name="shelf" size={18} />
          </button>
          <button type="button" role="radio" aria-checked={view === 'cuadricula'} className={view === 'cuadricula' ? 'is-on' : ''} onClick={() => changeView('cuadricula')} title="Cuadrícula">
            <Icon name="grid" size={18} />
          </button>
        </div>
        <div className="chips toolbar__status">
          <button type="button" className={`chip${status === 'todos' ? ' is-on' : ''}`} onClick={() => setStatus('todos')}>
            Todos <span className="chip__n">{state.books.length}</span>
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`chip${status === s ? ' is-on' : ''}`} onClick={() => setStatus(s)}>
              {STATUS_LABEL[s]} <span className="chip__n">{count(s)}</span>
            </button>
          ))}
        </div>
      </div>

      {state.books.length === 0 && state.shelves.length === 0 && (
        <div className="empty">
          <p className="empty__orn" aria-hidden="true">
            ❦
          </p>
          <h2>Las estanterías esperan</h2>
          <p className="muted">Crea una estantería por género o con tu propia etiqueta, o añade directamente tu primer libro.</p>
          <div className="bookcase bookcase--empty">
            <div className="bookcase__row">
              <button type="button" className="spine spine--add" onClick={() => setCreatingShelf(true)} aria-label="Crear la primera estantería">
                <span aria-hidden="true">+</span>
              </button>
            </div>
            <div className="plank">
              <span className="plank__plate">Tu primera estantería</span>
            </div>
          </div>
        </div>
      )}

      {filtering && filtered.length === 0 && state.books.length > 0 && <p className="muted empty-line">Ningún libro coincide con el filtro.</p>}

      {view === 'estanterias' ? (
        <div className="library">
          {state.shelves.map((s) => {
            const books = filtered.filter((b) => b.shelfIds.includes(s.id))
            if (filtering && books.length === 0) return null
            return <Bookcase key={s.id} shelf={s} books={filtered} onOpenBook={onOpenBook} />
          })}
          {loose.length > 0 && <Bookcase shelf={looseShelf} books={filtered} onOpenBook={onOpenBook} />}
          {!filtering && state.shelves.length > 0 && (
            <button type="button" className="add-shelf" onClick={() => setCreatingShelf(true)}>
              + Nueva estantería
            </button>
          )}
        </div>
      ) : (
        <ul className="book-grid">
          {filtered.map((b) => (
            <li key={b.id}>
              <button type="button" className="book-tile" onClick={() => onOpenBook(b.id)}>
                <Cover book={b} />
                <span className="book-tile__title">{b.title}</span>
                <span className="book-tile__author">{b.author}</span>
                {b.status === 'leyendo' || b.status === 'pausado' ? (
                  <span className="book-tile__progress">
                    <ProgressBar book={b} thin /> <small>{percent(b.pagesRead, b.totalPages)}%</small>
                  </span>
                ) : b.rating ? (
                  <Stars value={b.rating} size={13} />
                ) : (
                  <span className={`status-dot status-dot--${b.status}`}>{STATUS_LABEL[b.status]}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding && <BookForm initialStatus={status !== 'todos' ? status : undefined} onClose={() => setAdding(false)} onCreated={onOpenBook} />}
      {creatingShelf && <ShelfDialog onClose={() => setCreatingShelf(false)} />}
    </div>
  )
}
