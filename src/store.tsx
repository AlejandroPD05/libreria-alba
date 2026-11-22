import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { get, set } from 'idb-keyval'
import type { Book, BookDraft, Goals, LibraryState, Note, NoteType, ReadingStatus, Shelf, ShelfKind } from './types'
import { SPINE_COLORS, uid } from './utils'

const STORAGE_KEY = 'libreria.v2'
const LEGACY_KEY = 'libreria.v1'
const EMPTY: LibraryState = { version: 2, shelves: [], books: [], notes: [], goals: {} }

type Action =
  | { type: 'load'; state: LibraryState }
  | { type: 'addShelf'; name: string; kind: ShelfKind }
  | { type: 'updateShelf'; id: string; name: string; kind: ShelfKind }
  | { type: 'deleteShelf'; id: string; withBooks: boolean }
  | { type: 'addBook'; draft: BookDraft; id: string }
  | { type: 'updateBook'; id: string; patch: Partial<BookDraft> }
  | { type: 'deleteBook'; id: string }
  | { type: 'addSession'; id: string; pages: number; minutes?: number; date?: string }
  | { type: 'setPages'; id: string; pages: number }
  | { type: 'removeSession'; id: string; sessionId: string }
  | { type: 'setStatus'; id: string; status: ReadingStatus }
  | { type: 'startReread'; id: string }
  | { type: 'setRereads'; id: string; rereads: number }
  | { type: 'addNote'; bookId: string; noteType: NoteType; text: string; page?: number }
  | { type: 'updateNote'; id: string; patch: Partial<Pick<Note, 'type' | 'text' | 'page' | 'favorite'>> }
  | { type: 'deleteNote'; id: string }
  | { type: 'setGoals'; goals: Goals }

const now = () => new Date().toISOString()

function finish(book: Book, at = now()): Book {
  if (book.status === 'terminado') return book
  return { ...book, status: 'terminado', finishedAt: at, finishes: [...book.finishes, at] }
}

function unfinish(book: Book, status: ReadingStatus): Book {
  if (book.status !== 'terminado') return { ...book, status }
  const finishes = book.finishes.slice(0, -1)
  return { ...book, status, finishes, finishedAt: finishes.at(-1) }
}

/** Ajusta estado y fechas según las páginas leídas. */
function withProgress(book: Book, pagesRead: number, at = now()): Book {
  const pages = Math.max(0, Math.min(book.totalPages, Math.round(pagesRead)))
  let next: Book = { ...book, pagesRead: pages }
  if (pages > 0 && !next.startedAt) next.startedAt = at
  if (pages >= book.totalPages && book.totalPages > 0) return finish(next, at)
  if (next.status === 'terminado') return unfinish(next, 'leyendo')
  if (pages > 0 && next.status !== 'leyendo') next = { ...next, status: 'leyendo' }
  return next
}

function mapBook(state: LibraryState, id: string, fn: (b: Book) => Book): LibraryState {
  return { ...state, books: state.books.map((b) => (b.id === id ? fn(b) : b)) }
}

function reducer(state: LibraryState, action: Action): LibraryState {
  switch (action.type) {
    case 'load':
      return action.state
    case 'addShelf': {
      const shelf: Shelf = { id: uid(), name: action.name, kind: action.kind, createdAt: now() }
      return { ...state, shelves: [...state.shelves, shelf] }
    }
    case 'updateShelf':
      return {
        ...state,
        shelves: state.shelves.map((s) => (s.id === action.id ? { ...s, name: action.name, kind: action.kind } : s)),
      }
    case 'deleteShelf': {
      const inShelf = (b: Book) => b.shelfIds.includes(action.id)
      const removed = new Set(action.withBooks ? state.books.filter(inShelf).map((b) => b.id) : [])
      return {
        ...state,
        shelves: state.shelves.filter((s) => s.id !== action.id),
        books: state.books
          .filter((b) => !removed.has(b.id))
          .map((b) => (inShelf(b) ? { ...b, shelfIds: b.shelfIds.filter((x) => x !== action.id) } : b)),
        notes: state.notes.filter((n) => !removed.has(n.bookId)),
      }
    }
    case 'addBook': {
      const d = action.draft
      const t = now()
      const book: Book = {
        ...d,
        id: action.id,
        sessions: d.pagesRead > 0 && d.status === 'leyendo' ? [{ id: uid(), date: t, pages: d.pagesRead }] : [],
        createdAt: t,
        startedAt: d.startedAt ?? (['leyendo', 'terminado', 'pausado'].includes(d.status) ? t : undefined),
        finishedAt: d.status === 'terminado' ? (d.finishedAt ?? t) : undefined,
        finishes: d.status === 'terminado' ? [d.finishedAt ?? t] : [],
      }
      return { ...state, books: [...state.books, book] }
    }
    case 'updateBook':
      return mapBook(state, action.id, (b) => {
        let next: Book = { ...b, ...action.patch }
        if (next.pagesRead > next.totalPages) next.pagesRead = next.totalPages
        // Mantener el historial de terminados coherente con el estado editado.
        if (b.status !== 'terminado' && next.status === 'terminado') {
          const at = next.finishedAt ?? now()
          next = { ...next, finishedAt: at, finishes: [...b.finishes, at] }
        } else if (b.status === 'terminado' && next.status !== 'terminado') {
          const finishes = b.finishes.slice(0, -1)
          next = { ...next, finishes, finishedAt: finishes.at(-1) }
        } else if (next.status === 'terminado' && next.finishedAt && b.finishes.length) {
          next = { ...next, finishes: [...b.finishes.slice(0, -1), next.finishedAt] }
        }
        return next
      })
    case 'deleteBook':
      return {
        ...state,
        books: state.books.filter((b) => b.id !== action.id),
        notes: state.notes.filter((n) => n.bookId !== action.id),
      }
    case 'addSession':
      return mapBook(state, action.id, (b) => {
        const added = Math.max(0, Math.min(action.pages, b.totalPages - b.pagesRead))
        const minutes = action.minutes && action.minutes > 0 ? Math.round(action.minutes) : undefined
        if (added <= 0 && !minutes) return b
        const at = action.date ?? now()
        const next = added > 0 ? withProgress(b, b.pagesRead + added, at) : { ...b, startedAt: b.startedAt ?? at }
        const sessions = [{ id: uid(), date: at, pages: added, minutes }, ...b.sessions].sort((x, y) =>
          y.date.localeCompare(x.date),
        )
        return { ...next, status: added > 0 ? next.status : b.status === 'terminado' ? b.status : 'leyendo', sessions }
      })
    case 'setPages':
      return mapBook(state, action.id, (b) => withProgress(b, action.pages))
    case 'removeSession':
      return mapBook(state, action.id, (b) => {
        const s = b.sessions.find((x) => x.id === action.sessionId)
        if (!s) return b
        const next = s.pages ? withProgress(b, b.pagesRead - s.pages) : b
        return { ...next, sessions: b.sessions.filter((x) => x.id !== action.sessionId) }
      })
    case 'setStatus':
      return mapBook(state, action.id, (b) => {
        if (action.status === 'terminado') return finish({ ...b, pagesRead: b.totalPages, startedAt: b.startedAt ?? now() })
        const next = unfinish(b, action.status)
        if (action.status === 'leyendo') return { ...next, startedAt: next.startedAt ?? now() }
        return next
      })
    case 'startReread':
      return mapBook(state, action.id, (b) => ({
        ...b,
        rereads: b.rereads + 1,
        pagesRead: 0,
        status: 'leyendo',
        startedAt: now(),
      }))
    case 'setRereads':
      return mapBook(state, action.id, (b) => ({ ...b, rereads: Math.max(0, action.rereads) }))
    case 'addNote': {
      const note: Note = {
        id: uid(),
        bookId: action.bookId,
        type: action.noteType,
        text: action.text,
        page: action.page,
        favorite: false,
        createdAt: now(),
      }
      return { ...state, notes: [note, ...state.notes] }
    }
    case 'updateNote':
      return { ...state, notes: state.notes.map((n) => (n.id === action.id ? { ...n, ...action.patch } : n)) }
    case 'deleteNote':
      return { ...state, notes: state.notes.filter((n) => n.id !== action.id) }
    case 'setGoals':
      return { ...state, goals: action.goals }
  }
}

// Paleta de la primera versión, para pasar los lomos a los tonos de biblioteca antigua.
const OLD_COLORS = ['#b5654a', '#7f9172', '#d6a24e', '#6b7f99', '#9c6b8e', '#c98b7a', '#5f7d6e', '#a8834f', '#8e5a4f', '#4f6272']

interface LegacyBook extends Omit<Book, 'shelfIds' | 'format' | 'owned' | 'finishes'> {
  shelfId: string
}

/** Convierte datos de la primera versión al formato actual. */
export function migrate(raw: unknown): LibraryState | null {
  const s = raw as { version?: number; shelves?: Shelf[]; books?: unknown[] }
  if (!s || !Array.isArray(s.shelves) || !Array.isArray(s.books)) return null
  if (s.version === 2) return s as LibraryState
  if (s.version !== 1) return null
  return {
    version: 2,
    shelves: s.shelves,
    books: (s.books as LegacyBook[]).map(({ shelfId, ...b }) => ({
      ...b,
      shelfIds: [shelfId],
      color: OLD_COLORS.includes(b.color) ? SPINE_COLORS[OLD_COLORS.indexOf(b.color)] : b.color,
      format: 'papel',
      owned: true,
      finishes: b.finishedAt ? [b.finishedAt] : [],
    })),
    notes: [],
    goals: {},
  }
}

interface Ctx {
  state: LibraryState
  ready: boolean
  saveError: string | null
  dispatch: (a: Action) => void
}

const LibraryContext = createContext<Ctx | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, EMPTY)
  const [ready, setReady] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const loaded = useRef(false)

  useEffect(() => {
    ;(async () => {
      const saved = migrate(await get(STORAGE_KEY)) ?? migrate(await get(LEGACY_KEY))
      if (saved) dispatch({ type: 'load', state: saved })
    })()
      .catch(() => setSaveError('No se pudo abrir la base de datos del navegador.'))
      .finally(() => {
        loaded.current = true
        setReady(true)
      })
  }, [])

  useEffect(() => {
    if (!loaded.current) return
    set(STORAGE_KEY, state)
      .then(() => setSaveError(null))
      .catch(() => setSaveError('No se han podido guardar los cambios en este navegador.'))
  }, [state])

  return <LibraryContext.Provider value={{ state, ready, saveError, dispatch }}>{children}</LibraryContext.Provider>
}

export function useLibrary() {
  const ctx = useContext(LibraryContext)
  if (!ctx) throw new Error('useLibrary fuera de LibraryProvider')
  return ctx
}
