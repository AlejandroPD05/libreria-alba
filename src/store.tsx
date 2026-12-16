import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { get, set } from 'idb-keyval'
import type { Book, BookDraft, Goals, LibraryState, Note, NoteType, ReadingStatus, Shelf, ShelfKind, ShelfSort } from './types'
import { CLASSIC_SPINE_COLORS, uid } from './utils'
import { DEFAULT_SORT } from './sorting'

const STORAGE_KEY = 'libreria.v2'
const LEGACY_KEY = 'libreria.v1'
export const EMPTY: LibraryState = { version: 2, shelves: [], books: [], notes: [], goals: {} }

type Action =
  | { type: 'load'; state: LibraryState }
  | { type: 'addShelf'; name: string; kind: ShelfKind }
  | { type: 'updateShelf'; id: string; name: string; kind: ShelfKind }
  | { type: 'setShelfDecor'; id: string; decor: string[]; at: Record<string, string> }
  | { type: 'setShelfSort'; id: string; sort: ShelfSort }
  | { type: 'deleteShelf'; id: string; withBooks: boolean }
  | { type: 'addBook'; draft: BookDraft; id: string }
  | { type: 'updateBook'; id: string; patch: Partial<BookDraft> }
  | { type: 'deleteBook'; id: string }
  | { type: 'addSession'; id: string; pages: number; minutes?: number; date?: string }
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

/** Páginas de la lectura en curso según los registros: por dónde iba un libro que deja de estar terminado. */
function loggedPages(book: Book) {
  const from = book.rereads > 0 ? (book.startedAt ?? '') : ''
  const pages = book.sessions.filter((s) => s.date >= from).reduce((sum, s) => sum + s.pages, 0)
  return Math.min(book.totalPages, pages)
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
    case 'setShelfDecor':
      return {
        ...state,
        shelves: state.shelves.map((s) =>
          s.id === action.id
            ? { ...s, decor: action.decor.length ? action.decor : undefined, decorAt: Object.keys(action.at).length ? action.at : undefined }
            : s,
        ),
      }
    case 'setShelfSort':
      // El orden de siempre (por autor) no se guarda: así la estantería queda igual que una nueva.
      return {
        ...state,
        shelves: state.shelves.map((s) => (s.id === action.id ? { ...s, sort: action.sort === DEFAULT_SORT ? undefined : action.sort } : s)),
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
        if (b.status !== next.status && (next.status === 'leyendo' || next.status === 'pausado')) next.startedAt ??= now()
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
        if (b.status === 'terminado') next.pagesRead = action.status === 'por-leer' || action.status === 'deseado' ? 0 : loggedPages(b)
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
      color: OLD_COLORS.includes(b.color) ? CLASSIC_SPINE_COLORS[OLD_COLORS.indexOf(b.color)] : b.color,
      format: 'papel',
      owned: true,
      finishes: b.finishedAt ? [b.finishedAt] : [],
    })),
    notes: [],
    goals: {},
  }
}

/** Biblioteca guardada en este navegador (modo sin cuenta), migrada al formato actual. */
export async function readLocalLibrary() {
  return migrate(await get(STORAGE_KEY)) ?? migrate(await get(LEGACY_KEY))
}

/** Dónde vive la biblioteca: este navegador (IndexedDB) o la cuenta en la nube (Firestore). */
interface Backend {
  subscribe(onState: (s: LibraryState) => void, onError: (e: Error) => void): () => void
  save(prev: LibraryState, next: LibraryState): Promise<void>
}

const localBackend = (): Backend => ({
  subscribe(onState, onError) {
    let alive = true
    readLocalLibrary()
      .then((s) => alive && onState(s ?? EMPTY))
      .catch((e: Error) => {
        if (!alive) return
        onError(e)
        onState(EMPTY)
      })
    return () => {
      alive = false
    }
  },
  save: (_prev, next) => set(STORAGE_KEY, next),
})

interface Ctx {
  state: LibraryState
  ready: boolean
  saveError: string | null
  /** 'cloud' cuando hay sesión iniciada y los datos se sincronizan con la cuenta. */
  mode: 'local' | 'cloud'
  /** No se pudo leer la biblioteca: no se debe tratar como vacía (ni subir, ni restaurar encima). */
  loadFailed: boolean
  /** Aplica la acción al momento; la promesa dice si se llegó a guardar (true) o falló (false). */
  dispatch: (a: Action) => Promise<boolean>
  /** Libro que se acaba de terminar aquí, para preguntar sus estrellas (RatePrompt). */
  justFinished: string | null
  clearFinished: () => void
}

/**
 * El libro que una acción acaba de terminar. Solo cuenta lo que se hace en este dispositivo, no lo que
 * llega de otro. La ficha de un libro ya tiene estrellas: si se han puesto ahí, no se vuelve a preguntar.
 */
function finishedBy(prev: LibraryState, next: LibraryState, a: Action): string | undefined {
  if (a.type !== 'addSession' && a.type !== 'setStatus' && a.type !== 'updateBook' && a.type !== 'addBook') return
  const book = next.books.find((b) => b.id === a.id)
  if (book?.status !== 'terminado' || prev.books.find((b) => b.id === a.id)?.status === 'terminado') return
  const inForm = a.type === 'updateBook' || a.type === 'addBook'
  return inForm && book.rating ? undefined : book.id
}

const LibraryContext = createContext<Ctx | null>(null)

/**
 * Proveedor de la biblioteca. Las acciones se aplican al momento en pantalla y se guardan
 * comparando el estado anterior con el nuevo: en la nube solo se escriben los documentos que cambian.
 * Monta uno distinto por usuario (key={uid}) para no mezclar datos.
 */
export function LibraryProvider({ uid, children }: { uid: string | null; children: ReactNode }) {
  const [state, setState] = useState<LibraryState>(EMPTY)
  const stateRef = useRef<LibraryState>(EMPTY)
  const [ready, setReady] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [backend, setBackend] = useState<Backend | null>(null)
  const [justFinished, setJustFinished] = useState<string | null>(null)
  const clearFinished = useCallback(() => setJustFinished(null), [])

  useEffect(() => {
    if (!uid) {
      setBackend(localBackend())
      return
    }
    let cancelled = false
    import('./cloud/firebase')
      .then((m) => !cancelled && setBackend(m.cloudLibrary(uid)))
      .catch(() => {
        setSaveError('No se pudo cargar la conexión con la nube. Recarga la página.')
        setLoadFailed(true)
        setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [uid])

  useEffect(() => {
    if (!backend) return
    return backend.subscribe(
      (s) => {
        stateRef.current = s
        setState(s)
        setReady(true)
      },
      (e) => {
        setSaveError(
          uid ? `No se pudo leer tu biblioteca de la nube. ${cloudHint(e)}` : 'No se pudo abrir la base de datos del navegador.',
        )
        setLoadFailed(true)
        setReady(true)
      },
    )
  }, [backend, uid])

  const dispatch = useCallback(
    (a: Action): Promise<boolean> => {
      if (!backend) return Promise.resolve(false)
      const prev = stateRef.current
      const next = reducer(prev, a)
      if (next === prev) return Promise.resolve(true)
      stateRef.current = next
      setState(next)
      const finished = finishedBy(prev, next, a)
      if (finished) setJustFinished(finished)
      return backend
        .save(prev, next)
        .then(() => {
          setSaveError(null)
          return true
        })
        .catch((e: Error) => {
          setSaveError(
            uid
              ? `No se han podido guardar los cambios en tu cuenta. ${cloudHint(e)}`
              : 'No se han podido guardar los cambios en este navegador.',
          )
          return false
        })
    },
    [backend, uid],
  )

  return (
    <LibraryContext.Provider value={{ state, ready, saveError, loadFailed, mode: uid ? 'cloud' : 'local', dispatch, justFinished, clearFinished }}>
      {children}
    </LibraryContext.Provider>
  )
}

/** Qué hacer ante un fallo de la nube, en palabras de persona (el código va solo a la consola). */
function cloudHint(e: unknown): string {
  const code = (e as { code?: string })?.code ?? (e as Error)?.message ?? 'error'
  console.warn('Nube:', code)
  if (code.includes('permission-denied') || code.includes('unauthenticated')) return 'Cierra sesión y vuelve a entrar.'
  if (code.includes('resource-exhausted')) return 'Hoy se ha llenado el espacio gratuito: vuelve a probar mañana.'
  if (code.includes('unavailable') || code.includes('deadline-exceeded')) return 'Parece que no hay conexión: se guardará al volver.'
  return 'Vuelve a probar en un rato.'
}

export function useLibrary() {
  const ctx = useContext(LibraryContext)
  if (!ctx) throw new Error('useLibrary fuera de LibraryProvider')
  return ctx
}

/**
 * Une dos bibliotecas sin perder nada: añade a `base` lo que solo está en `extra`.
 * Las estanterías con el mismo nombre se funden en una.
 */
export function mergeLibraries(base: LibraryState, extra: LibraryState): LibraryState {
  const byName = new Map(base.shelves.map((s) => [s.name.trim().toLowerCase(), s.id]))
  const ids = new Set(base.shelves.map((s) => s.id))
  const remap = new Map<string, string>()
  const shelves = [...base.shelves]
  for (const s of extra.shelves) {
    const existing = byName.get(s.name.trim().toLowerCase())
    if (existing) {
      remap.set(s.id, existing)
      // Si la de la cuenta no tiene objetos (u orden propio) y la del navegador sí, se los queda.
      const i = shelves.findIndex((x) => x.id === existing)
      if (i >= 0 && !shelves[i].decor?.length && s.decor?.length) shelves[i] = { ...shelves[i], decor: s.decor, decorAt: s.decorAt }
      if (i >= 0 && !shelves[i].sort && s.sort) shelves[i] = { ...shelves[i], sort: s.sort }
    }
    else if (!ids.has(s.id)) {
      shelves.push(s)
      byName.set(s.name.trim().toLowerCase(), s.id)
    }
  }
  const bookIds = new Set(base.books.map((b) => b.id))
  const books = [
    ...base.books,
    ...extra.books
      .filter((b) => !bookIds.has(b.id))
      .map((b) => ({ ...b, shelfIds: [...new Set(b.shelfIds.map((id) => remap.get(id) ?? id))] })),
  ]
  const noteIds = new Set(base.notes.map((n) => n.id))
  const notes = [...base.notes, ...extra.notes.filter((n) => !noteIds.has(n.id))]
  return { version: 2, shelves, books, notes, goals: { ...extra.goals, ...base.goals } }
}

export const isEmptyLibrary = (s: LibraryState) => !s.books.length && !s.shelves.length && !s.notes.length
