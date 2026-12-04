/**
 * ¿Son el mismo libro? Cada catálogo escribe los títulos a su manera («Blue Lock nº 10» y «Blue Lock 10»,
 * «Better 2. Perdición» y «Better. Perdición», «Luna nueva (Saga Crepúsculo 2)»), así que el título se
 * separa en su nombre y en la saga con su número, y se compara eso.
 */

/** Palabras que no sirven para decidir si dos textos se parecen. */
export const TITLE_STOPWORDS = new Set(
  'el la los las lo un una unos unas de del al a y e o u en con por para sin su sus the of an and or in on to for le les des du et'.split(' '),
)

export const words = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean)

/** Palabras que hablan de la edición, no del libro: «Nueva presentación», «Una novela», «Los mejores clásicos». */
const EDITION_WORDS = new Set(
  ('edicion ediciones especial limitada coleccionista coleccion ilustrada ilustrado ilustraciones aniversario bolsillo novela novel revisada ampliada ' +
    'actualizada nueva presentacion lujo autor color cantos pintados tapa dura blanda rustica autora oficial original definitiva conmemorativa clasicos mejores penguin edition version spanish special limited illustrated anniversary').split(' '),
)
const isNum = (w: string) => /^\d+$/.test(w)
const says = (w: string) => !TITLE_STOPWORDS.has(w) && !isNum(w)
const aboutEdition = (ws: string[]) =>
  ws.some((w) => EDITION_WORDS.has(w)) && ws.every((w) => EDITION_WORDS.has(w) || TITLE_STOPWORDS.has(w) || (isNum(w) && ws.includes('aniversario')))

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 }
/** «nº 10», «n.º 10», «vol. 10», «Tomo X» y «Libro 10» son el 10. */
const VOLUME = /(^|[\s.,:;(])(?:n\s*[.]?\s*[º°]|n[uú]m(?:ero)?|no|vol(?:umen|ume)?|tomo?|libro|parte|book|band)\s*[.]?\s*(?=(?:\d+|[IVX]+)(?![\p{L}\p{N}]))/giu
/** Una letra romana suelta solo es un número en mayúscula y cerrando un trozo: «Memorias de Idhún V: Convulsión». */
const ROMAN_END = /(^|[\s(])([IVX]+)(?=\s*(?:$|[.:;,)\]]))/g
/** «Naruto 03/72»: el tomo 3 de 72. */
const OF_TOTAL = /(?<![\d/])(\d+)\/\d+(?![\d/])/g
const SERIES_WORD = /^(?:saga|serie|series|trilogia|bilogia)\s+(?=.)/

interface Series {
  text: string
  num: string
}
export interface TitleInfo {
  /** El nombre propio del libro, sin la saga ni la edición. Vacío en «Blue Lock 10». */
  name: string
  /** Sagas con su número: «Better 2. Perdición» tiene la saga «better», número 2. */
  series: Series[]
  /** El título empieza por la saga: es lo que se lee primero en la portada. */
  lead?: Series
  /** «Trono de cristal. Heredera de fuego. 3»: el número puede ser de cualquiera de los dos. */
  unsure?: boolean
}

export function titleInfo(title: string, subtitle = ''): TitleInfo {
  const cut = (s: string) => s.replace(/\s*\/\s.*$/, '') // « / The Name of the Wind»
  const parts = (s: string) =>
    cut(s)
      .replace(OF_TOTAL, '$1')
      .replace(VOLUME, '$1')
      .replace(ROMAN_END, (all, before: string, r: string) => (ROMAN[r.toLowerCase()] ? before + ROMAN[r.toLowerCase()] : all))
      .split(/[.:;()[\]«»"“”¡!¿?]+|\s[-–—|]\s/)
  const names: string[] = []
  const series: Series[] = []
  let lead: Series | undefined
  let unsure = false
  let last = '' // el trozo anterior, por si el número viene suelto: «El señor de los anillos. 2. Las dos torres»
  const read = (part: string) => {
    const ws = words(part).map((w) => (w.length > 1 && ROMAN[w] ? String(ROMAN[w]) : w.replace(/^0+(?=\d)/, '')))
    if (!ws.length || (last && aboutEdition(ws))) return
    if (last && ws.every(isNum)) {
      if (names.at(-1) !== last) return
      names.pop()
      series.push({ text: last.replace(SERIES_WORD, ''), num: ws.join(' ') })
      if (names.length) unsure = true
      else lead ??= series.at(-1)
      return
    }
    // «Better 2 Perdición»: lo de antes del número es la saga y lo de después, el nombre.
    const at = ws.findIndex((w, i) => isNum(w) && ws.slice(0, i).some(says))
    const to = at < 0 ? -1 : ws.findIndex((w, i) => i > at && !isNum(w))
    if (at < 0) names.push(ws.join(' '))
    else {
      series.push({ text: ws.slice(0, at).join(' ').replace(SERIES_WORD, ''), num: ws.slice(at, to < 0 ? undefined : to).join(' ') })
      if (!names.length) lead ??= series.at(-1)
      const rest = to < 0 ? [] : ws.slice(to)
      if (rest.some(says) && !aboutEdition(rest)) names.push(rest.join(' '))
    }
    last = ws.join(' ')
  }
  parts(title).forEach(read)
  // Si el título ya dice el libro y su número, el subtítulo solo lo anuncia: «Los libros que inspiraron la serie».
  const told = names.length > 0 && series.length > 0
  parts(subtitle).forEach((part) => (!told || /\d/.test(part)) && read(part))
  return { name: names.join(' '), series, lead, unsure }
}

/** 2 si es el mismo título; 1 si a uno le falta la saga o el número pero no hay duda; 0 si son dos libros. */
export function sameTitle(a: TitleInfo, b: TitleInfo): 0 | 1 | 2 {
  const shared = a.series.some((s) => b.series.some((t) => s.text === t.text && s.num === t.num))
  // «Pecados 2» y «Pecados 6» son dos libros aunque el nombre coincida.
  if (!shared && a.series.some((s) => b.series.some((t) => s.text === t.text))) return 0
  // Sin saga en común, el número tiene que ser el mismo: «Trono de cristal (… 1)» no es «Trono de cristal (… 3)».
  if (!shared && (a.unsure || b.unsure || (a.series.length && b.series.length && !a.series.some((s) => b.series.some((t) => s.num === t.num))))) return 0
  if (a.name && b.name) {
    if (a.name === b.name) return shared || a.series.length === b.series.length ? 2 : 1
    // «Better. Perdición» es «Better 2. Perdición».
    const glued = (x: TitleInfo, y: TitleInfo) => !x.series.length && y.series.some((s) => x.name === `${s.text} ${y.name}`)
    return glued(a, b) || glued(b, a) ? 1 : 0
  }
  // Uno solo dice la saga y el número: «Una corte de rosas y espinas 2».
  return shared ? (a.name === b.name && a.series.length === b.series.length ? 2 : 1) : 0
}
