import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { useLibrary } from '../store'
import { STATUSES, STATUS_LABEL, type Book, type ReadingStatus, type Shelf } from '../types'
import { percent } from '../utils'
import { nameForTransition, noteOrigin, reducedMotion, transition } from '../motion'
import { Bookcase, NO_SHELF } from '../components/Bookcase'
import { BookForm } from '../components/BookForm'
import { ShelfDialog } from '../components/ShelfDialog'
import { Cover, ProgressBar, Stars } from '../components/Bits'
import { Icon } from '../components/Icon'
import { useSegmentThumb } from '../components/formularios/useSegmentThumb'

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

// ---------------------------------------------------------------- Recolocar los libros

type Pos = { x: number; y: number }
const SETTLE = '[data-settle]'
const SETTLE_ID = 'settle'

/** Lee un token de movimiento de tokens.css (duración en ms o curva). */
function motionToken(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Posición de maqueta (sin transformaciones) más lo que añada una recolocación a medias. */
function measure(root: HTMLElement, live: boolean) {
  const map = new Map<string, Pos>()
  for (const el of root.querySelectorAll<HTMLElement>(SETTLE)) {
    let x = el.offsetLeft
    let y = el.offsetTop
    if (live && el.getAnimations().some((a) => a.id === SETTLE_ID)) {
      const [tx = '0', ty = '0'] = getComputedStyle(el).translate.split(' ')
      x += parseFloat(tx) || 0
      y += parseFloat(ty) || 0
    }
    map.set(el.dataset.settle!, { x, y })
  }
  return map
}

/**
 * Cuando cambia lo que se ve (filtro, búsqueda, orden o estanterías), los libros se recolocan
 * como quien ordena una balda: los que siguen se deslizan a su sitio nuevo (con un pequeño arco
 * si cambian de hueco) y los que entran se posan desde un poco más arriba, uno tras otro.
 * No se anima al entrar en la página: solo cuando cambia el conjunto.
 */
function useSettle(root: RefObject<HTMLElement | null>, signature: string) {
  const before = useRef<Map<string, Pos> | null>(null)
  const sig = useRef(signature)
  const skipping = useRef(false)

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const changed = sig.current !== signature
    sig.current = signature
    const prev = before.current
    if (changed && prev && !skipping.current) settle(el, prev)
    skipping.current = false
    before.current = measure(el, false)
  }, [root, signature])

  useLayoutEffect(() => {
    // Con otra anchura las posiciones guardadas ya no valen.
    const forget = () => (before.current = null)
    window.addEventListener('resize', forget)
    return () => window.removeEventListener('resize', forget)
  }, [])

  return {
    /** Justo antes de cambiar lo que se muestra: dónde está cada libro ahora mismo. */
    snap: useCallback(() => {
      if (root.current) before.current = measure(root.current, true)
    }, [root]),
    /** El próximo cambio no se anima (al cambiar de vista ya hay fundido). */
    skip: useCallback(() => {
      skipping.current = true
    }, []),
  }
}

function settle(root: HTMLElement, prev: Map<string, Pos>) {
  const reduce = reducedMotion()
  const medium = parseFloat(motionToken('--dur-medium', '320'))
  const short = parseFloat(motionToken('--dur-short', '200'))
  const stagger = parseFloat(motionToken('--stagger', '45')) || 0
  const spring = motionToken('--ease-spring', 'ease-out')
  const out = motionToken('--ease-out', 'ease-out')
  let placed = 0
  for (const el of root.querySelectorAll<HTMLElement>(SETTLE)) {
    for (const a of el.getAnimations()) if (a.id === SETTLE_ID) a.cancel()
    const key = el.dataset.settle!
    const section = key.startsWith('shelf:') || key === 'add-shelf'
    const was = prev.get(key)
    if (!was) {
      // Nuevo en la balda: se posa desde arriba. Las estanterías nuevas solo aparecen; sus libros se posan.
      const fadeOnly = reduce || section
      const delay = section ? 0 : Math.min(placed++, 7) * stagger
      const frames = fadeOnly
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, translate: '0 -14px' },
            { opacity: 1, translate: '0 0', offset: 0.6 },
            { opacity: 1, translate: '0 0' },
          ]
      el.animate(frames, { duration: fadeOnly ? short : medium + 60, delay, easing: fadeOnly ? out : spring, fill: 'backwards', id: SETTLE_ID })
      continue
    }
    if (reduce) continue
    const dx = was.x - el.offsetLeft
    const dy = was.y - el.offsetTop
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
    // Un libro que cambia de hueco en la misma balda se levanta un poco al pasar por encima de los demás.
    const arc = !section && Math.abs(dy) < 1 ? Math.min(10, Math.abs(dx) / 10) : 0
    const frames = arc
      ? [{ translate: `${dx}px 0` }, { translate: `${dx * 0.45}px ${-arc}px`, offset: 0.5 }, { translate: '0 0' }]
      : [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }]
    el.animate(frames, { duration: medium, easing: arc ? 'ease-in-out' : out, id: SETTLE_ID })
  }
}

// ---------------------------------------------------------------- Página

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
  const page = useRef<HTMLDivElement>(null)
  const shown = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const viewToggle = useSegmentThumb(view)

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

  const signature = [
    view,
    state.shelves.map((s) => s.id).join(),
    filtered.map((b) => `${b.id}:${b.shelfIds.join('+')}`).join(),
  ].join('|')
  const { snap, skip } = useSettle(page, signature)

  const changeQuery = (v: string) => {
    snap()
    setQuery(v)
  }
  const changeStatus = (s: typeof status) => {
    if (s === status) return
    snap()
    setStatus(s)
  }
  const changeSort = (s: Sort) => {
    snap()
    setSort(s)
  }
  const clearFilters = () => {
    snap()
    setQuery('')
    setStatus('todos')
  }

  // Cambiar de vista: la vista anterior se funde en la nueva (View Transition, solo esa zona).
  const changeView = (v: typeof view) => {
    if (v === view) return
    localStorage.setItem(VIEW_KEY, v)
    skip()
    const vt = 'startViewTransition' in document && document.visibilityState === 'visible'
    if (vt) nameForTransition(shown.current, 'library-view')
    transition('library-view', () => flushSync(() => setView(v)))
  }

  /** La tinta del chip empieza donde se pulsa. */
  const inkFrom = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--ink-x', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--ink-y', `${e.clientY - r.top}px`)
  }

  return (
    <div className="library-page" ref={page}>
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
        <div className={`search${query ? ' has-query' : ''}`}>
          <Icon name="search" size={18} />
          <input
            ref={search}
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault()
                changeQuery('')
              }
            }}
            placeholder="Buscar por título, autor o ISBN"
            aria-label="Buscar en la biblioteca"
          />
          {query && (
            <button
              type="button"
              className="icon-btn search__clear"
              onClick={() => {
                changeQuery('')
                search.current?.focus()
              }}
              aria-label="Borrar la búsqueda"
              title="Borrar la búsqueda"
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
        <select value={sort} onChange={(e) => changeSort(e.target.value as Sort)} aria-label="Ordenar">
          {(Object.keys(SORT_LABEL) as Sort[]).map((s) => (
            <option key={s} value={s}>
              {SORT_LABEL[s]}
            </option>
          ))}
        </select>
        <div className="segmented segmented--icons view-toggle" role="radiogroup" aria-label="Vista" ref={viewToggle}>
          <button type="button" role="radio" aria-checked={view === 'estanterias'} className={view === 'estanterias' ? 'is-on' : ''} onClick={() => changeView('estanterias')} title="Estanterías">
            <Icon name="shelf" size={18} />
          </button>
          <button type="button" role="radio" aria-checked={view === 'cuadricula'} className={view === 'cuadricula' ? 'is-on' : ''} onClick={() => changeView('cuadricula')} title="Cuadrícula">
            <Icon name="grid" size={18} />
          </button>
        </div>
        <div className="chips toolbar__status">
          <button type="button" className={`chip${status === 'todos' ? ' is-on' : ''}`} aria-pressed={status === 'todos'} onPointerDown={inkFrom} onClick={() => changeStatus('todos')}>
            Todos <span className="chip__n">{state.books.length}</span>
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`chip${status === s ? ' is-on' : ''}`} aria-pressed={status === s} onPointerDown={inkFrom} onClick={() => changeStatus(s)}>
              {STATUS_LABEL[s]} <span className="chip__n">{count(s)}</span>
            </button>
          ))}
        </div>
      </div>

      {state.books.length === 0 && state.shelves.length === 0 && (
        <div className="empty library-empty">
          <p className="empty__orn" aria-hidden="true">
            ❦
          </p>
          <h2>Las estanterías esperan</h2>
          <p className="muted">Crea una estantería por género o con tu propia etiqueta, o añade directamente tu primer libro.</p>
          <div className="bookcase bookcase--empty">
            <div className="bookcase__case">
              <div className="bookcase__row">
                <button type="button" className="spine spine--add" onClick={() => setCreatingShelf(true)} aria-label="Crear la primera estantería">
                  <span className="spine__plus">
                    <Icon name="plus" size={22} />
                  </span>
                </button>
              </div>
              <div className="plank">
                <span className="plank__plate">Tu primera estantería</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {filtering && filtered.length === 0 && state.books.length > 0 && (
        <div className="no-match" role="status">
          <p>Ningún libro coincide con el filtro.</p>
          <button type="button" className="link-btn" onClick={clearFilters}>
            Quitar filtros
          </button>
        </div>
      )}

      <div className="library-view" ref={shown}>
        {view === 'estanterias' ? (
          <div className="library">
            {state.shelves.map((s) => {
              const books = filtered.filter((b) => b.shelfIds.includes(s.id))
              if (filtering && books.length === 0) return null
              return <Bookcase key={s.id} shelf={s} books={filtered} onOpenBook={onOpenBook} />
            })}
            {loose.length > 0 && <Bookcase shelf={looseShelf} books={filtered} onOpenBook={onOpenBook} />}
            {!filtering && state.shelves.length > 0 && (
              <button type="button" className="add-shelf" data-settle="add-shelf" onClick={() => setCreatingShelf(true)}>
                <Icon name="plus" size={18} /> Nueva estantería
              </button>
            )}
          </div>
        ) : (
          <ul className="book-grid">
            {filtered.map((b) => (
              <li key={b.id} data-settle={b.id}>
                <button
                  type="button"
                  className="book-tile"
                  onClick={(e) => {
                    // El libro vuela desde la portada aunque se pulse el título.
                    const cover = e.currentTarget.querySelector<HTMLElement>('[data-vt-book]')
                    if (cover) noteOrigin(cover)
                    onOpenBook(b.id)
                  }}
                >
                  <span className="book-tile__cover" data-vt-book={b.id}>
                    <Cover book={b} />
                  </span>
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
      </div>

      {adding && <BookForm initialStatus={status !== 'todos' ? status : undefined} onClose={() => setAdding(false)} onCreated={onOpenBook} />}
      {creatingShelf && <ShelfDialog onClose={() => setCreatingShelf(false)} />}
    </div>
  )
}
