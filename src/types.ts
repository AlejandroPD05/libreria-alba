export type ReadingStatus = 'deseado' | 'por-leer' | 'leyendo' | 'pausado' | 'abandonado' | 'terminado'

export const STATUS_LABEL: Record<ReadingStatus, string> = {
  deseado: 'Lista de deseos',
  'por-leer': 'Por leer',
  leyendo: 'Leyendo',
  pausado: 'En pausa',
  abandonado: 'Abandonado',
  terminado: 'Terminado',
}
export const STATUSES = Object.keys(STATUS_LABEL) as ReadingStatus[]

export type BookFormat = 'papel' | 'ebook' | 'audiolibro'
export const FORMAT_LABEL: Record<BookFormat, string> = {
  papel: 'Papel',
  ebook: 'Ebook',
  audiolibro: 'Audiolibro',
}

export type NoteType = 'cita' | 'resumen' | 'pensamiento' | 'pregunta'
export const NOTE_LABEL: Record<NoteType, string> = {
  cita: 'Cita',
  resumen: 'Resumen',
  pensamiento: 'Pensamiento',
  pregunta: 'Pregunta',
}
export const NOTE_TYPES = Object.keys(NOTE_LABEL) as NoteType[]

export type ShelfKind = 'genero' | 'etiqueta'

/** Cómo se ordenan los libros de una estantería (ver src/sorting.ts). */
export type ShelfSort = 'autor' | 'titulo' | 'puntuacion' | 'recientes' | 'publicacion' | 'paginas' | 'lectura' | 'color'

export interface Shelf {
  id: string
  name: string
  kind: ShelfKind
  createdAt: string
  /** Objetos de decoración en la balda (ids de REWARDS en src/achievements.ts), en orden. */
  decor?: string[]
  /** Dónde está cada objeto (DecorPlace en src/components/decor/decor.ts); el que no aparece, al final de la balda. */
  decorAt?: Record<string, string>
  /** Orden de los libros en la balda; sin valor, por autor (DEFAULT_SORT en src/sorting.ts). */
  sort?: ShelfSort
}

export interface ReadingSession {
  id: string
  /** Fecha y hora ISO de la sesión. */
  date: string
  pages: number
  minutes?: number
}

export interface Book {
  id: string
  shelfIds: string[]
  title: string
  author: string
  totalPages: number
  pagesRead: number
  status: ReadingStatus
  rereads: number
  color: string
  coverFront?: string
  coverBack?: string
  synopsis?: string
  rating?: number
  review?: string
  publisher?: string
  year?: number
  isbn?: string
  language?: string
  format: BookFormat
  owned: boolean
  sessions: ReadingSession[]
  /** Fechas en las que se terminó (una por lectura completa). */
  finishes: string[]
  createdAt: string
  startedAt?: string
  finishedAt?: string
  /** Marcapáginas elegido (id de REWARDS en src/achievements.ts). */
  ribbon?: string
  /** Acabado del lomo y la tapa (id de REWARDS en src/achievements.ts). */
  finish?: string
}

export interface Note {
  id: string
  bookId: string
  type: NoteType
  text: string
  page?: number
  favorite: boolean
  createdAt: string
}

export interface Goals {
  yearlyBooks?: number
  dailyPages?: number
}

export interface LibraryState {
  version: 2
  shelves: Shelf[]
  books: Book[]
  notes: Note[]
  goals: Goals
}

export type BookDraft = Omit<Book, 'id' | 'sessions' | 'createdAt' | 'finishes'>
