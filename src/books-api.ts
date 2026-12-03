/**
 * Búsqueda de libros en fuentes gratuitas que se pueden llamar desde el navegador:
 * Open Library (datos, ediciones y portadas, sin clave), Google Books (con la clave propia
 * VITE_GOOGLE_BOOKS_KEY, restringida a la web; cubre mucho mejor los libros en español recientes)
 * y Wikipedia en español (sinopsis de respaldo).
 *
 * Ninguna API gratuita ofrece la contraportada ni el lomo de las ediciones modernas,
 * así que la app los compone con los datos reales (ver Book3D).
 */
import { GENRES, linkSignals } from './utils'

const OL = 'https://openlibrary.org'
const COVERS = 'https://covers.openlibrary.org'
const GB = 'https://www.googleapis.com/books/v1'
const GB_KEY = (import.meta.env.VITE_GOOGLE_BOOKS_KEY as string | undefined)?.trim() || undefined
/** Sin clave, Google Books no se consulta: su cupo anónimo compartido está siempre agotado (429). */
export const googleBooksEnabled = !!GB_KEY

export interface BookHit {
  key: string
  workKey: string
  editionKey?: string
  title: string
  author: string
  year?: number
  publisher?: string
  isbn?: string
  pages?: number
  /** Portada de la edición elegida. */
  editionCoverId?: number
  /** Portada de la obra (puede ser de otra edición). */
  workCoverId?: number
  language?: string
  /** La edición ya leída al buscar por ISBN, para no pedirla dos veces. */
  edition?: Edition
  /** De dónde sale el resultado. */
  source?: 'ol' | 'gb'
  /** Resultado de Google Books: su ficha tal cual y la miniatura. */
  gb?: GbVolume
  thumb?: string
}

interface GbVolume {
  id: string
  volumeInfo: {
    title?: string
    subtitle?: string
    authors?: string[]
    publisher?: string
    publishedDate?: string
    description?: string
    industryIdentifiers?: { type: string; identifier: string }[]
    pageCount?: number
    categories?: string[]
    imageLinks?: Partial<Record<'smallThumbnail' | 'thumbnail' | 'small' | 'medium' | 'large' | 'extraLarge', string>>
    language?: string
  }
}

export interface BookDetails {
  title: string
  author: string
  pages?: number
  publisher?: string
  year?: number
  isbn?: string
  language?: string
  synopsis?: string
  synopsisSource?: 'Open Library' | 'Wikipedia' | 'Google Books'
  /** De dónde salen los datos. */
  source: 'Open Library' | 'Google Books'
  genres: string[]
  coverUrl?: string
  /** La portada es de otra edición de la misma obra. */
  coverFromOtherEdition?: boolean
  /** Alguna consulta falló y faltan datos. */
  partial?: boolean
}

const LANGUAGES: Record<string, string> = {
  spa: 'Español',
  eng: 'Inglés',
  cat: 'Catalán',
  glg: 'Gallego',
  baq: 'Euskera',
  eus: 'Euskera',
  fre: 'Francés',
  fra: 'Francés',
  ita: 'Italiano',
  por: 'Portugués',
  ger: 'Alemán',
  deu: 'Alemán',
  lat: 'Latín',
  rus: 'Ruso',
  jpn: 'Japonés',
  chi: 'Chino',
  zho: 'Chino',
  ara: 'Árabe',
  dut: 'Neerlandés',
  nld: 'Neerlandés',
  swe: 'Sueco',
  pol: 'Polaco',
  gre: 'Griego',
  ell: 'Griego',
  heb: 'Hebreo',
  tur: 'Turco',
  // Google Books usa los códigos de dos letras
  es: 'Español',
  en: 'Inglés',
  ca: 'Catalán',
  gl: 'Gallego',
  eu: 'Euskera',
  fr: 'Francés',
  it: 'Italiano',
  pt: 'Portugués',
  de: 'Alemán',
}
/** Solo idiomas conocidos; un código raro no se guarda. */
const languageName = (code?: string) => (code ? LANGUAGES[code.split('/').pop() ?? ''] : undefined)

/**
 * Materias de Open Library a los géneros de la app. Encabezados completos, no trozos:
 * "Romance literature" (literatura románica) o "Epic poems" no son Romance ni Poesía.
 */
const GENRE_RULES: [RegExp, string][] = [
  [/^(fantasy fiction|fantasy|fantasía|novela fantástica|fiction, fantasy(, .+)?)$/i, 'Fantasía'],
  [/^(romance fiction|romantic fiction|love stories|novela romántica|fiction, romance, (contemporary|historical|regency))$/i, 'Romance'],
  [/^(mystery fiction|mystery|detective and mystery stories|novela policíaca|novela negra|fiction, mystery & detective(, .+)?)$/i, 'Misterio'],
  [/^(thrillers?|thrillers \(fiction\)|suspense fiction|fiction, thrillers(, .+)?|fiction, suspense)$/i, 'Thriller'],
  [/^(science fiction|ciencia ficción|fiction, science fiction(, .+)?)$/i, 'Ciencia ficción'],
  [/^(classic literature|classics|clásicos|literatura clásica)$/i, 'Clásicos'],
  [/^(poetry|poesía|poems)$/i, 'Poesía'],
  [/^(juvenile fiction|young adult fiction|literatura juvenil|novela juvenil)$/i, 'Juvenil'],
  [/^(horror|horror fiction|horror tales|horror stories|novela de terror|fiction, horror)$/i, 'Terror'],
  [/^(historical fiction|novela histórica|fiction, historical(, .+)?)$/i, 'Histórica'],
  [/^(comic books, strips, etc\.?|comics|graphic novels|cómics?|manga)$/i, 'Cómic'],
  [/^(biography|autobiography|biografía|autobiografía|memoirs?)$/i, 'Biografía'],
  [/^(non-?fiction|essays|ensayos?)$/i, 'No ficción'],
  [/^(fiction|novela|novels|literary fiction|fiction, general)$/i, 'Novela'],
]
const FICTION = /^(fiction|novela|novels|literary fiction)\b|^fiction,/i

export function genresFrom(subjects: string[]): string[] {
  const list = subjects.map((s) => s.trim())
  const isFiction = list.some((s) => FICTION.test(s))
  const magicalRealism = list.some((s) => /magic(al)? realism|realismo mágico/i.test(s))
  const found = new Set<string>()
  for (const s of list)
    for (const [re, g] of GENRE_RULES) {
      if (!re.test(s)) continue
      // En una novela, "Biography" suele ser del autor, no del libro.
      if (isFiction && (g === 'Biografía' || g === 'No ficción')) continue
      if (magicalRealism && g === 'Fantasía') continue
      found.add(g)
    }
  return [...found].filter((g) => GENRES.includes(g))
}

class ApiError extends Error {}

async function getJson<T>(url: string, signal?: AbortSignal, timeoutMs = 20000): Promise<T> {
  const { signal: any, timedOut, dispose } = linkSignals(signal, timeoutMs)
  let res: Response
  try {
    res = await fetch(url, { signal: any })
  } catch (err) {
    if (signal?.aborted) throw err
    if (timedOut()) throw new ApiError('tarda demasiado en responder; vuelve a probar en un rato')
    throw new ApiError('no hay conexión con el buscador de libros')
  } finally {
    dispose()
  }
  if (!res.ok) {
    console.warn('Buscador de libros:', res.status, url.split('?')[0])
    throw new ApiError('el buscador de libros no está disponible ahora; prueba en un rato o rellénala a mano')
  }
  return (await res.json()) as T
}

const yearOf = (s?: string | number) => {
  const m = String(s ?? '').match(/\d{4}/)
  return m ? Number(m[0]) : undefined
}

/** Quita ruido de catálogo: "[de] Autor", "(Spanish Edition)", " / título traducido", puntos finales. */
export const cleanTitle = (t: string) =>
  t
    .replace(/\s*\[[^\]]*\].*$/, '')
    .replace(/\s+\/\s+.*$/, '')
    .replace(/\s*\((spanish|english|edici[oó]n|edition)[^)]*\)\s*$/i, '')
    .replace(/[\s.:;,]+$/, '')
    .trim()

const plain = (s: string) =>
  s
    .replace(/\r/g, '')
    // El separador de Open Library ("----------") y lo que cuelga de él; un "--" de diálogo se queda.
    .replace(/\n\s*-{4,}[\s\S]*$/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_]{1,2}([^*_\n]+)[*_]{1,2}/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

const isbnOf = (list?: string[]) => list?.find((x) => /^\d{13}$/.test(x)) ?? list?.find((x) => /^\d{9}[\dX]$/.test(x))
export const normalizeIsbn = (q: string) => q.replace(/[\s-]/g, '').toUpperCase()
export const looksLikeIsbn = (q: string) => /^(\d{9}[\dX]|\d{13})$/.test(normalizeIsbn(q))
/** Solo cifras (y guiones): alguien está tecleando un ISBN que aún no está completo. */
export const isPartialIsbn = (q: string) => /^[\d\s-]+X?$/i.test(q.trim()) && !looksLikeIsbn(q)

interface SearchDoc {
  key: string
  title: string
  subtitle?: string
  alternative_title?: string[]
  author_name?: string[]
  cover_i?: number
  first_publish_year?: number
  number_of_pages_median?: number
  editions?: {
    docs?: {
      key: string
      title?: string
      cover_i?: number
      isbn?: string[]
      publisher?: string[]
      publish_date?: string[]
      language?: string[]
    }[]
  }
}

const searchCache = new Map<string, BookHit[]>()

/** Busca por título, autor o ISBN. Prefiere la edición en español de cada obra. */
/** Palabras que no sirven para decidir si un resultado se parece a lo buscado. */
const SEARCH_STOPWORDS = new Set(
  'el la los las lo un una unos unas de del al a y e o u en con por para sin su sus the of an and or in on to for le les des du et'.split(' '),
)
const words = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean)

/**
 * Open Library rellena la lista con obras que no tienen nada que ver cuando no encuentra el
 * título (buscando «El rey de la gula» devuelve un sermón de 1750 y libros en portugués). Un
 * resultado vale si sus textos (título tal cual, con subtítulo y traducción, y autor) contienen
 * las palabras con sentido de la búsqueda: las dos si son dos, la mitad si son más (sirve
 * también el principio de la palabra: «quijot», «gula»/«gulas»). Google Books no se filtra:
 * corrige erratas y entiende títulos traducidos o de saga, y su orden ya es bueno.
 */
export function matchesQuery(texts: (string | undefined)[], query: string): boolean {
  const wanted = words(query).filter((w) => !SEARCH_STOPWORDS.has(w))
  if (wanted.length === 0) return true
  const have = words(texts.filter(Boolean).join(' '))
  const found = wanted.filter((w) => have.some((h) => h === w || (w.length >= 4 && h.length >= 4 && (h.startsWith(w) || w.startsWith(h)))))
  return found.length >= (wanted.length <= 2 ? wanted.length : Math.ceil(wanted.length / 2))
}

/** Lee una URL de Google Books en https y sin el doblez de página que le añade a la imagen. */
const gbImage = (url?: string) => url?.replace(/^http:/, 'https:').replace(/&edge=curl/g, '')
/**
 * Las portadas que se guardan con un libro llevan `libreria=1` (Google lo ignora): el service
 * worker solo guarda para verlas sin conexión esas, no las miniaturas de cada búsqueda.
 */
export const SAVED_COVER_MARK = 'libreria=1'

function hitFromGb(v: GbVolume): BookHit | null {
  const i = v.volumeInfo
  if (!i.title) return null
  const ids = (i.industryIdentifiers ?? []).map((x) => x.identifier.replace(/-/g, ''))
  return {
    key: `gb:${v.id}`,
    workKey: '',
    title: cleanTitle(i.title),
    author: i.authors?.join(', ') ?? '',
    year: yearOf(i.publishedDate),
    publisher: i.publisher,
    isbn: isbnOf(ids),
    pages: i.pageCount || undefined,
    language: languageName(i.language),
    source: 'gb',
    gb: v,
    thumb: gbImage(i.imageLinks?.smallThumbnail ?? i.imageLinks?.thumbnail),
  }
}

const GB_FIELDS = 'items(id,volumeInfo(title,subtitle,authors,publisher,publishedDate,description,industryIdentifiers,pageCount,categories,imageLinks,language))'

async function searchGoogle(q: string, signal?: AbortSignal): Promise<BookHit[]> {
  if (!GB_KEY) return []
  const params = new URLSearchParams({ q, maxResults: '10', printType: 'books', fields: GB_FIELDS, key: GB_KEY })
  const data = await getJson<{ items?: GbVolume[] }>(`${GB}/volumes?${params}`, signal)
  return (data.items ?? []).map(hitFromGb).filter((h): h is BookHit => !!h)
}

/** El mismo libro en las dos fuentes: mismo ISBN, o mismo título y primer autor. */
const titleAuthor = (h: BookHit) => `${words(h.title).join(' ')}|${words(h.author.split(',')[0] ?? '').join(' ')}`

/**
 * Junta las dos listas: primero las ediciones en español (o sin idioma), luego el resto, sin repetir libros.
 * En empate va antes Open Library (su ficha trae más datos: obra, sinopsis de Wikipedia).
 */
function mergeHits(ol: BookHit[], gb: BookHit[]): BookHit[] {
  const all = [...ol, ...gb].map((h, i) => ({ h, i }))
  // Sin idioma conocido cuenta como español (Open Library a menudo no lo dice); solo bajan los de otro idioma.
  const rank = (h: BookHit) => (!h.language || h.language === 'Español' ? 0 : 1)
  all.sort((a, b) => rank(a.h) - rank(b.h) || a.i - b.i)
  // El mismo ISBN es siempre la misma edición. Título y autor iguales solo cuentan entre fuentes:
  // dentro de una, dos ediciones distintas son dos opciones.
  const isbns = new Set<string>()
  const titles = new Map<string, BookHit['source']>()
  const out: BookHit[] = []
  for (const { h } of all) {
    const ta = titleAuthor(h)
    if (h.isbn && isbns.has(h.isbn)) continue
    if (titles.has(ta) && titles.get(ta) !== h.source) continue
    if (h.isbn) isbns.add(h.isbn)
    if (!titles.has(ta)) titles.set(ta, h.source)
    out.push(h)
  }
  return out.slice(0, 10)
}

export interface SearchResult {
  hits: BookHit[]
  /** Fuentes que fallaron o no llegaron a tiempo: puede que el libro esté ahí. */
  missed: ('Open Library' | 'Google Books')[]
}

/** Cuánto se espera a la fuente lenta cuando la otra ya ha contestado. */
const GRACE_MS = 2500

type SourceResult = { hits: BookHit[]; ok: boolean }

export async function searchBooks(query: string, signal?: AbortSignal): Promise<SearchResult> {
  const q = query.trim()
  const cacheKey = q.toLowerCase()
  const cached = searchCache.get(cacheKey)
  if (cached) return { hits: cached, missed: [] }
  const isbn = looksLikeIsbn(q) ? normalizeIsbn(q) : null
  // Cada fuente acaba siempre en { hits, ok }; solo una cancelación la hace fallar de verdad.
  const settle = (name: string, p: Promise<BookHit[]>): Promise<SourceResult> =>
    p.then(
      (hits) => ({ hits, ok: true }),
      (e) => {
        if (signal?.aborted) throw e
        console.warn(`Búsqueda en ${name}:`, (e as Error).message)
        return { hits: [], ok: false }
      },
    )
  const ol = settle('Open Library', isbn ? hitFromIsbn(isbn, signal).then((h) => (h ? [h] : [])) : searchOpenLibrary(q, signal))
  const gb: Promise<SourceResult> = GB_KEY ? settle('Google Books', searchGoogle(isbn ? `isbn:${isbn}` : q, signal)) : Promise.resolve({ hits: [], ok: true })
  // Si Open Library aborta antes, la otra promesa no se espera: que su rechazo no quede suelto.
  gb.catch(() => undefined)
  ol.catch(() => undefined)

  // En cuanto contesta una bien, la otra tiene un margen corto; si la primera falla, se espera a la otra.
  const first = await Promise.race([ol.then((r) => ({ who: 'ol' as const, r })), gb.then((r) => ({ who: 'gb' as const, r }))])
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<SourceResult>((res) => {
    timer = setTimeout(() => res({ hits: [], ok: false }), first.r.ok ? GRACE_MS : 25_000)
  })
  const [olR, gbR] = await Promise.all([Promise.race([ol, late]), Promise.race([gb, late])])
  clearTimeout(timer)

  const missed: SearchResult['missed'] = []
  if (!olR.ok) missed.push('Open Library')
  if (!gbR.ok) missed.push('Google Books')
  if (missed.length === (GB_KEY ? 2 : 1)) throw new ApiError('el buscador de libros no responde')
  const hits = mergeHits(olR.hits, gbR.hits)
  // Un resultado a medias no se guarda: la próxima búsqueda igual vuelve a preguntar a las dos.
  if (missed.length === 0) searchCache.set(cacheKey, hits)
  return { hits, missed }
}

async function searchOpenLibrary(q: string, signal?: AbortSignal): Promise<BookHit[]> {
  const params = new URLSearchParams({
    q,
    lang: 'es',
    limit: '8',
    fields: [
      'key',
      'title',
      'subtitle',
      'alternative_title',
      'author_name',
      'cover_i',
      'first_publish_year',
      'number_of_pages_median',
      'editions',
      'editions.key',
      'editions.title',
      'editions.cover_i',
      'editions.isbn',
      'editions.publisher',
      'editions.publish_date',
      'editions.language',
    ].join(','),
  })
  const data = await getJson<{ docs: SearchDoc[] }>(`${OL}/search.json?${params}`, signal)
  return data.docs
    .filter((d) => {
      const e = d.editions?.docs?.[0]
      return matchesQuery([d.title, d.subtitle, ...(d.alternative_title ?? []), e?.title, d.author_name?.join(' ')], q)
    })
    .map((d): BookHit => {
      const e = d.editions?.docs?.[0]
      return {
        key: e?.key ?? d.key,
        workKey: d.key,
        editionKey: e?.key,
        title: cleanTitle(e?.title ?? d.title),
        author: d.author_name?.join(', ') ?? '',
        year: yearOf(e?.publish_date?.[0]) ?? d.first_publish_year,
        publisher: e?.publisher?.[0],
        isbn: isbnOf(e?.isbn),
        pages: d.number_of_pages_median,
        editionCoverId: e?.cover_i,
        workCoverId: d.cover_i,
        language: languageName(e?.language?.[0]),
        source: 'ol',
      }
    })
}

export interface Edition {
  key: string
  title: string
  subtitle?: string
  number_of_pages?: number
  publishers?: string[]
  publish_date?: string
  isbn_13?: string[]
  isbn_10?: string[]
  covers?: number[]
  languages?: { key: string }[]
  works?: { key: string }[]
  authors?: { key: string }[]
  description?: string | { value: string }
}

interface Work {
  title?: string
  description?: string | { value: string }
  subjects?: string[]
  covers?: number[]
  identifiers?: { wikidata?: string[] }
}

const text = (d?: string | { value: string }) => (typeof d === 'string' ? d : d?.value)

async function hitFromIsbn(isbn: string, signal?: AbortSignal): Promise<BookHit | null> {
  let ed: Edition
  try {
    ed = await getJson<Edition>(`${OL}/isbn/${isbn}.json`, signal)
  } catch (err) {
    if ((err as Error).message.includes('404')) return null
    throw err
  }
  const authorKey = ed.authors?.[0]?.key
  const author = authorKey
    ? await getJson<{ name?: string }>(`${OL}${authorKey}.json`, signal)
        .then((a) => a.name ?? '')
        .catch((e) => {
          if (signal?.aborted) throw e
          return ''
        })
    : ''
  return {
    key: ed.key,
    workKey: ed.works?.[0]?.key ?? '',
    editionKey: ed.key,
    title: cleanTitle(ed.title),
    author,
    year: yearOf(ed.publish_date),
    publisher: ed.publishers?.[0],
    isbn: isbnOf(ed.isbn_13) ?? isbnOf(ed.isbn_10) ?? isbn,
    source: 'ol',
    pages: ed.number_of_pages,
    editionCoverId: ed.covers?.find((c) => c > 0),
    language: languageName(ed.languages?.[0]?.key),
    edition: ed,
  }
}

// ---------------------------------------------------------------- Idioma de la sinopsis

const STOPWORDS: Record<string, Set<string>> = {
  es: new Set(['el', 'los', 'las', 'la', 'y', 'del', 'por', 'para', 'con', 'su', 'sus', 'como', 'es', 'pero', 'muy', 'una', 'un', 'que', 'en', 'se', 'al', 'lo', 'también', 'sobre']),
  en: new Set(['the', 'and', 'of', 'to', 'in', 'is', 'with', 'his', 'her', 'that', 'a', 'an', 'for', 'as', 'by', 'this', 'from', 'are']),
  fr: new Set(['le', 'les', 'des', 'du', 'et', 'est', 'une', 'un', 'sur', 'dans', 'pour', 'pas', 'qui', 'au', 'aux', 'ce', 'la', 'que', 'en', 'se']),
  it: new Set(['il', 'di', 'che', 'è', 'della', 'delle', 'gli', 'per', 'non', 'una', 'nel', 'sono', 'alla', 'la', 'le', 'un', 'con', 'si']),
  pt: new Set(['o', 'os', 'as', 'da', 'do', 'das', 'dos', 'em', 'não', 'é', 'uma', 'um', 'para', 'com', 'que', 'se', 'no', 'na']),
  ca: new Set(['els', 'les', 'amb', 'és', 'una', 'per', 'del', 'que', 'dels', 'aquest', 'va', 'la', 'el', 'en', 'un', 'i']),
}

/** ¿Está en español? Gana si sus palabras frecuentes superan a las de los idiomas vecinos. */
export function isSpanish(text: string) {
  const words = text.toLowerCase().match(/[a-zàáâçèéêíïñòóôúüè]+/g) ?? []
  if (words.length < 8) return false
  const score: Record<string, number> = {}
  for (const lang of Object.keys(STOPWORDS)) score[lang] = words.filter((w) => STOPWORDS[lang].has(w)).length
  const best = Math.max(...Object.entries(score).filter(([l]) => l !== 'es').map(([, n]) => n))
  return score.es >= 3 && score.es > best
}

/** Los párrafos en español de una descripción (muchas mezclan inglés y español). */
function spanishPart(raw?: string): string | undefined {
  if (!raw) return undefined
  const parts = plain(raw)
    .split(/\n\s*\n/)
    .map((p) => p.trim().replace(/^["“«]|["”»]$/g, ''))
    .filter((p) => isSpanish(p))
  const joined = parts.join('\n\n')
  return joined.length > 40 ? joined : undefined
}

// ---------------------------------------------------------------- Wikipedia

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
const BOOKISH = /novela|libro|obra|poemario|ensayo|cuento|relato|saga|tragedia|comedia|drama|epopeya|poema|historieta|cómic|manga/i
const NOT_A_BOOK = /\((película|pelicula|serie|personaje|álbum|album|banda|canción|cancion|videojuego|obra de teatro|musical|ópera|opera)/i

async function summaryOf(page: string, signal?: AbortSignal) {
  return getJson<{ type?: string; extract?: string; description?: string }>(
    `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, '_'))}`,
    signal,
    10000,
  )
}

/** Sinopsis en español desde Wikipedia: por Wikidata si la obra lo enlaza, si no buscando con cuidado. */
async function wikipediaSynopsis(title: string, author: string, wikidata: string | undefined, signal?: AbortSignal) {
  const soft = <T,>(p: Promise<T>) =>
    p.catch((e) => {
      if (signal?.aborted) throw e
      return null
    })

  if (wikidata) {
    const wd = await soft(
      getJson<{ entities: Record<string, { sitelinks?: { eswiki?: { title: string } } }> }>(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(wikidata)}&props=sitelinks&sitefilter=eswiki&format=json&origin=*`,
        signal,
        10000,
      ),
    )
    const page = wd?.entities?.[wikidata]?.sitelinks?.eswiki?.title
    if (page) {
      const s = await soft(summaryOf(page, signal))
      if (s?.extract && s.type !== 'disambiguation') return s.extract
    }
  }

  const surname = author.split(',')[0].trim().split(/\s+/).pop() ?? ''
  const found = await soft(
    getJson<{ query?: { search?: { title: string }[] } }>(
      `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${title} ${surname}`)}&srlimit=5&format=json&origin=*`,
      signal,
      10000,
    ),
  )
  const t = norm(title)
  const rank = (page: string) => {
    const p = norm(page)
    if (p === t) return 0
    if (p === `${t} (novela)` || p === `${t} (libro)`) return 1
    if (p.startsWith(t)) return 2
    return 9
  }
  // Mejor sin sinopsis que con la de un personaje o una película.
  const candidates = (found?.query?.search ?? [])
    .map((r) => r.title)
    .filter((p) => !NOT_A_BOOK.test(p) && rank(p) < 9)
    .sort((a, b) => rank(a) - rank(b))
  for (const page of candidates) {
    const s = await soft(summaryOf(page, signal))
    if (!s?.extract || s.type === 'disambiguation') continue
    if (rank(page) === 0 || BOOKISH.test(`${s.description ?? ''} ${s.extract.slice(0, 200)}`)) return s.extract
  }
  return undefined
}

// ---------------------------------------------------------------- Ficha completa

/** Completa un resultado con la edición, la obra, las materias, la sinopsis y la portada. */
/** Ficha a partir de Google Books: datos de la edición, su descripción (si está en español) y la portada. */
async function googleDetails(hit: BookHit, signal?: AbortSignal): Promise<BookDetails> {
  let partial = false
  // La ficha completa trae la descripción entera y portadas más grandes que el resultado de búsqueda.
  const full = await getJson<GbVolume>(`${GB}/volumes/${hit.gb!.id}?key=${GB_KEY}`, signal).catch((e) => {
    if (signal?.aborted) throw e
    partial = true
    return null
  })
  const i = { ...hit.gb!.volumeInfo, ...(full?.volumeInfo ?? {}) }
  const title = cleanTitle(i.title ?? hit.title)
  const author = i.authors?.join(', ') ?? hit.author
  // La descripción viene en HTML sencillo (<p>, <b>, <br>).
  const raw = i.description
    ? plain(
        i.description
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/p>\s*/gi, '\n\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'"),
      )
    : undefined
  let synopsis = spanishPart(raw)
  let synopsisSource: BookDetails['synopsisSource'] = synopsis ? 'Google Books' : undefined
  if (!synopsis) {
    const wiki = await wikipediaSynopsis(title, author, undefined, signal)
    if (wiki) {
      synopsis = wiki
      synopsisSource = 'Wikipedia'
    } else if (raw && raw.length > 40) {
      synopsis = raw
      synopsisSource = 'Google Books'
    }
  }
  const img = i.imageLinks ?? {}
  const best = gbImage(img.large ?? img.medium ?? img.small ?? img.thumbnail ?? img.smallThumbnail)
  const cover = best ? `${best}&${SAVED_COVER_MARK}` : undefined
  const ids = (i.industryIdentifiers ?? []).map((x) => x.identifier.replace(/-/g, ''))
  return {
    title: i.subtitle ? `${title}: ${i.subtitle}` : title,
    author,
    pages: i.pageCount || hit.pages,
    publisher: i.publisher ?? hit.publisher,
    year: yearOf(i.publishedDate) ?? hit.year,
    isbn: isbnOf(ids) ?? hit.isbn,
    language: languageName(i.language) ?? hit.language,
    synopsis: synopsis?.slice(0, 2000),
    synopsisSource,
    // Sus categorías vienen como «Fiction / Romance / Contemporary»
    // «Fiction / Romance / Contemporary»: entera con comas (como las reglas BISAC) y cada trozo
    genres: genresFrom((i.categories ?? []).flatMap((c) => [c.replace(/\s*\/\s*/g, ', '), ...c.split('/').map((x) => x.trim())])),
    coverUrl: cover,
    source: 'Google Books',
    partial,
  }
}

export async function fetchBookDetails(hit: BookHit, signal?: AbortSignal): Promise<BookDetails> {
  if (hit.source === 'gb' && hit.gb) return googleDetails(hit, signal)
  let partial = false
  const soft = <T,>(p: Promise<T>) =>
    p.catch((e) => {
      if (signal?.aborted) throw e
      partial = true
      return null
    })

  const edition = hit.edition ?? (hit.editionKey ? await soft(getJson<Edition>(`${OL}${hit.editionKey}.json`, signal)) : null)
  const workKey = edition?.works?.[0]?.key ?? hit.workKey
  const [work, searchWork] = await Promise.all([
    workKey ? soft(getJson<Work>(`${OL}${workKey}.json`, signal)) : null,
    hit.workKey && hit.workKey !== workKey ? soft(getJson<Work>(`${OL}${hit.workKey}.json`, signal)) : null,
  ])

  const genres = genresFrom([...(work?.subjects ?? []), ...(searchWork?.subjects ?? [])])
  const title = cleanTitle(edition?.title ?? hit.title)

  // Cada candidata se limpia y se filtra; gana la primera con texto en español.
  const raws = [text(edition?.description), text(work?.description), text(searchWork?.description)]
  let synopsis = raws.map(spanishPart).find(Boolean)
  let synopsisSource: BookDetails['synopsisSource'] = synopsis ? 'Open Library' : undefined
  if (!synopsis) {
    const wiki = await wikipediaSynopsis(title, hit.author, work?.identifiers?.wikidata?.[0] ?? searchWork?.identifiers?.wikidata?.[0], signal)
    if (wiki) {
      synopsis = wiki
      synopsisSource = 'Wikipedia'
    } else {
      // Último recurso: la descripción en otro idioma antes que nada.
      const other = raws.map((r) => (r ? plain(r) : '')).find((r) => r.length > 40)
      if (other) {
        synopsis = other
        synopsisSource = 'Open Library'
      }
    }
  }

  const editionCover = edition?.covers?.find((c) => c > 0) ?? hit.editionCoverId
  const otherCover = hit.workCoverId ?? work?.covers?.find((c) => c > 0)
  const coverId = editionCover ?? otherCover

  return {
    title: edition?.subtitle ? `${title}: ${edition.subtitle}` : title,
    author: hit.author,
    pages: edition?.number_of_pages ?? hit.pages,
    publisher: edition?.publishers?.[0] ?? hit.publisher,
    year: yearOf(edition?.publish_date) ?? hit.year,
    isbn: isbnOf(edition?.isbn_13) ?? isbnOf(edition?.isbn_10) ?? hit.isbn,
    language: languageName(edition?.languages?.[0]?.key) ?? hit.language,
    synopsis: synopsis?.slice(0, 2000),
    synopsisSource,
    genres,
    coverUrl: coverId ? `${COVERS}/b/id/${coverId}-L.jpg?default=false` : undefined,
    coverFromOtherEdition: !editionCover && !!otherCover,
    source: 'Open Library',
    partial,
  }
}

export const thumbUrl = (hit: BookHit) => {
  if (hit.thumb) return hit.thumb
  const id = hit.editionCoverId ?? hit.workCoverId
  return id ? `${COVERS}/b/id/${id}-S.jpg` : undefined
}

export { ApiError }
