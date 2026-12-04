import type { Book, ReadingStatus, Shelf, ShelfSort } from './types'

/**
 * Cómo se ordenan los libros dentro de cada estantería (y en la cuadrícula). Cada estantería guarda
 * el suyo en `Shelf.sort` (sin valor = por autor); la cuadrícula y «Sin estantería», que no son
 * estanterías de verdad, lo guardan en este dispositivo.
 */
export const SHELF_SORTS: { id: ShelfSort; label: string }[] = [
  { id: 'autor', label: 'Autor' },
  { id: 'titulo', label: 'Título' },
  { id: 'puntuacion', label: 'Puntuación' },
  { id: 'recientes', label: 'Recientes' },
  { id: 'publicacion', label: 'Año' },
  { id: 'paginas', label: 'Páginas' },
  { id: 'lectura', label: 'Estado' },
  { id: 'color', label: 'Color' },
]

export const DEFAULT_SORT: ShelfSort = 'autor'

export const isSort = (v: unknown): v is ShelfSort => SHELF_SORTS.some((s) => s.id === v)

/** El orden de una estantería; uno desconocido (de una versión más nueva) cuenta como el de siempre. */
export const sortOf = (shelf: Pick<Shelf, 'sort'>): ShelfSort => (isSort(shelf.sort) ? shelf.sort : DEFAULT_SORT)

// ---------------------------------------------------------------- Claves de orden

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true })
const compareText = (a: string, b: string) => collator.compare(a, b)

/** Comillas, signos de apertura y artículos del principio no cuentan: «La sombra del viento» va en la S. */
const LEADING = /^[^\p{L}\p{N}]+/u
const ARTICLE = /^(?:el|la|los|las|un|una|unos|unas|the|an)\s+/i
export function titleKey(title: string) {
  const clean = title.replace(LEADING, '')
  return clean.replace(ARTICLE, '') || clean || title
}

/** Partículas de los apellidos («de Cervantes», «Le Guin», «van Gogh»). */
const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'da', 'das', 'do', 'dos', 'di', 'du', 'le', 'van', 'von', 'der', 'den', 'ten', 'ter', 'y', 'i'])
/** Nombres que suelen ir de segundo nombre: «Juan Ramón Jiménez» va en la J de Jiménez, no en la R. */
const SECOND_NAMES = new Set([
  'ramón', 'josé', 'jose', 'maría', 'maria', 'luis', 'carlos', 'antonio', 'manuel', 'ángel', 'angel', 'jesús', 'jesus',
  'pablo', 'alberto', 'isabel', 'teresa', 'elena', 'pilar', 'luisa', 'fernando', 'andrés', 'ignacio', 'javier',
  'francisco', 'miguel', 'juan', 'carmen', 'dolores', 'rosa', 'mar', 'pedro', 'enrique', 'eugenia', 'victoria',
  'cristina', 'jorge', 'félix', 'agustín', 'emilio', 'eduardo', 'gabriel', 'josep', 'joan', 'ana', 'lucía',
  'allan', 'ann', 'anne', 'marie', 'lee', 'mae', 'jane', 'rose', 'louise', 'elizabeth', 'grace', 'may', 'lynn',
  'jo', 'kay', 'beth', 'sue', 'michael', 'james', 'john', 'paul', 'david', 'william', 'louis', 'scott', 'francis',
  'alan', 'thomas', 'henry', 'edward', 'robert', 'joseph', 'george', 'charles', 'richard', 'patrick', 'anthony',
  'adolfo', 'fernanda', 'inés', 'iris', 'lena', 'mª', 'carol', 'christian', 'luther', 'jenkins', 'jay', 'wen',
  'frank', 'kennedy', 'ngozi', 'maud', 'lope',
])
const SUFFIX = /^(?:jr\.?|sr\.?|ii|iii|iv)$/i
/** Una inicial («K.», «R.R.», «J»). */
const isInitial = (w: string) => /^\p{L}\.?$/u.test(w) || /^(?:\p{L}\.){2,}$/u.test(w)

/** Seudónimos y nombres que ya empiezan por lo que toca. */
const AS_IS = new Set(['blue jeans', 'han kang'])
/** Partículas que enlazan dos partes de un apellido español: «Calderón de la Barca», «Ramón y Cajal». */
const LINKS = new Set(['de', 'del', 'y', 'i'])
/** Al principio del apellido no cuentan; «le», «du» y las escritas con mayúscula, menos «De», sí («le Carré», «Dos Passos»). */
const IGNORED = /^(?:[Dd]el?|da|das|do|dos|di|van|von|der|den|ten|ter)\s+(?:(?:[Ll]as?|[Ll]os|der|den)\s+)?/

export function authorKey(raw: string) {
  if (AS_IS.has(raw.trim().toLowerCase())) return raw.trim()
  // «J.R.R.», «J. R. R.» y «J R R» son la misma persona.
  let name = raw.normalize('NFC').replace(/\./g, ' ').trim()
  if (name === name.toUpperCase()) name = name.toLowerCase()
  name = name.split(/\s*(?:;|&|\/|\s+and\s+|\s+y\s+(?=[^\s,]+\s+[^\s,]))\s*/i)[0]
  const parts = name.split(',').map((p) => p.trim()).filter((p) => p && !SUFFIX.test(p))
  if (!parts.length) return ''
  const is = (set: Set<string>, w: string) => set.has(w.toLowerCase())
  // «García Márquez, Gabriel» está al revés; «Neil Gaiman, Terry Pratchett» son dos autores (así llegan del buscador).
  const onlyGiven = (p: string) => p.split(/\s+/).slice(1).every((w) => isInitial(w) || is(PARTICLES, w) || is(SECOND_NAMES, w))
  if (parts.length === 2 && (!/\s/.test(parts[0]) || onlyGiven(parts[1]))) return parts.join(' ').replace(/\s+/g, ' ').replace(IGNORED, '')
  const words = parts[0].split(/\s+/).filter((w) => !SUFFIX.test(w))
  if (words.length <= 1) return words.join(' ')

  const isSurname = (n: number) => n >= 1 && !isInitial(words[n]) && !is(PARTICLES, words[n]) && !is(SECOND_NAMES, words[n])
  let start = words.length - 1
  if (isSurname(start - 1)) start -= 1
  while (start > 1 && is(PARTICLES, words[start - 1])) start -= 1
  if (start > 1 && is(LINKS, words[start])) {
    if (/^[yi]$/i.test(words[start])) start -= 1
    while (isSurname(start - 1)) start -= 1
  }
  return [words.slice(start).join(' ').replace(IGNORED, ''), ...words.slice(0, start)].join(' ')
}

/** Tono del color del lomo para ordenar en arcoíris (rojo, naranja, amarillo, verde, azul, violeta, rosa) y, al final, los grises de claro a oscuro. */
function colorKey(hex: string): [number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return [2, 0]
  const n = parseInt(m[1], 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  // Grises, casi negros y beis: poca diferencia entre los tres canales.
  if (d < 0.1) return [1, 1 - l]
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  // Los rojos que tiran a rosa (más de 345°) van al principio, con los demás rojos.
  return [0, (h + 15) % 360]
}

const READING_ORDER: Record<ReadingStatus, number> = {
  leyendo: 0,
  pausado: 1,
  'por-leer': 2,
  deseado: 3,
  terminado: 4,
  abandonado: 5,
}

// ---------------------------------------------------------------- Ordenar

type Keyed = { book: Book; author: string; title: string }

/** Por autor (apellido), luego por año (el de la edición guardada, que se puede corregir a mano) y por título. */
function byAuthor(a: Keyed, b: Keyed) {
  if (!a.author !== !b.author) return a.author ? -1 : 1 // sin autor, al final
  return (
    compareText(a.author, b.author) ||
    (a.book.year ?? Infinity) - (b.book.year ?? Infinity) ||
    compareText(a.title, b.title)
  )
}

const COMPARE: Record<ShelfSort, (a: Keyed, b: Keyed) => number> = {
  autor: byAuthor,
  titulo: (a, b) => compareText(a.title, b.title) || byAuthor(a, b),
  // La mejor puntuación primero; los que no tienen, al final.
  puntuacion: (a, b) => (b.book.rating || 0) - (a.book.rating || 0) || byAuthor(a, b),
  recientes: (a, b) => b.book.createdAt.localeCompare(a.book.createdAt),
  // Del más antiguo al más nuevo; sin año, al final.
  publicacion: (a, b) => (a.book.year ?? Infinity) - (b.book.year ?? Infinity) || byAuthor(a, b),
  // Del más largo al más corto.
  paginas: (a, b) => (b.book.totalPages || 0) - (a.book.totalPages || 0) || byAuthor(a, b),
  // Lo que se está leyendo primero (el más avanzado delante); luego en pausa, por leer, deseados, terminados y abandonados.
  lectura: (a, b) =>
    READING_ORDER[a.book.status] - READING_ORDER[b.book.status] ||
    (a.book.status === 'leyendo' ? progress(b.book) - progress(a.book) : 0) ||
    byAuthor(a, b),
  color: (a, b) => {
    const [ga, ka] = colorKey(a.book.color)
    const [gb, kb] = colorKey(b.book.color)
    return ga - gb || ka - kb || byAuthor(a, b)
  },
}

const progress = (b: Book) => (b.totalPages > 0 ? b.pagesRead / b.totalPages : 0)

export function sortBooks(books: Book[], sort: ShelfSort): Book[] {
  const compare = COMPARE[sort] ?? COMPARE[DEFAULT_SORT]
  return books
    .map((book): Keyed => ({ book, author: authorKey(book.author), title: titleKey(book.title) }))
    .sort((a, b) => compare(a, b) || a.book.createdAt.localeCompare(b.book.createdAt) || a.book.id.localeCompare(b.book.id))
    .map((k) => k.book)
}

// ---------------------------------------------------------------- Órdenes guardados en el dispositivo

/** La cuadrícula y la balda «Sin estantería» no son estanterías de la cuenta: su orden se queda aquí. */
export const GRID_SORT_KEY = 'libreria.sort.cuadricula'
export const LOOSE_SORT_KEY = 'libreria.sort.sin-estanteria'

export function readSort(key: string): ShelfSort {
  try {
    const v = localStorage.getItem(key)
    return isSort(v) ? v : DEFAULT_SORT
  } catch {
    return DEFAULT_SORT
  }
}

export function writeSort(key: string, sort: ShelfSort) {
  try {
    if (sort === DEFAULT_SORT) localStorage.removeItem(key)
    else localStorage.setItem(key, sort)
  } catch {
    /* sin almacenamiento: el orden dura hasta recargar */
  }
}
