export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

export const SPINE_COLORS = [
  '#6e2a25', // granate
  '#2f4a3a', // verde botella
  '#273a52', // azul marino
  '#8a5a32', // cuero
  '#4e2f45', // ciruela
  '#9a7330', // ocre
  '#3f4a4f', // pizarra
  '#5a1f2b', // burdeos
  '#55603a', // musgo
  '#7b4a2a', // coñac
]

export const GENRES = [
  'Fantasía',
  'Romance',
  'Novela',
  'Misterio',
  'Thriller',
  'Ciencia ficción',
  'Clásicos',
  'Poesía',
  'No ficción',
  'Juvenil',
  'Terror',
  'Histórica',
  'Cómic',
  'Biografía',
]

export const pickColor = (seed: string) => {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return SPINE_COLORS[h % SPINE_COLORS.length]
}

/** Número pseudoaleatorio estable entre 0 y 1 a partir de un texto. */
export const hash01 = (seed: string) => {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return (h % 1000) / 1000
}

export const percent = (read: number, total: number) =>
  total > 0 ? Math.round((Math.min(read, total) / total) * 100) : 0

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * Reduce una imagen para guardarla: cabe en un cuadro de 640×640 y pesa como mucho ~300 KB
 * (en la nube cada portada va en un documento de Firestore, que admite hasta 1 MiB).
 */
export async function fileToDataUrl(file: File, maxSide = 640, maxBytes = 300_000): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('No se pudo leer la imagen'))
      el.src = url
    })
    let scale = Math.min(1, maxSide / img.width, maxSide / img.height)
    let quality = 0.86
    for (let i = 0; i < 8; i++) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/jpeg', quality)
      if (data.length <= maxBytes) return data
      // Primero baja la calidad; si no basta, la imagen se hace más pequeña.
      if (quality > 0.6) quality -= 0.1
      else scale *= 0.8
    }
    throw new Error('La imagen es demasiado grande. Prueba con otra o recórtala.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export interface OpenLibraryHit {
  key: string
  title: string
  author: string
  pages?: number
  year?: number
  publisher?: string
  cover?: string
}

/** Búsqueda en Open Library (API pública, sin clave). */
export async function searchOpenLibrary(query: string): Promise<OpenLibraryHit[]> {
  const params = new URLSearchParams({
    q: query,
    limit: '8',
    fields: 'key,title,author_name,number_of_pages_median,cover_i,first_publish_year,publisher',
  })
  let res: Response
  try {
    res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal: AbortSignal.timeout(12000) })
  } catch (err) {
    if ((err as Error).name === 'TimeoutError') throw new Error('Open Library no responde ahora mismo')
    throw new Error('sin conexión con Open Library')
  }
  if (!res.ok) throw new Error(`Open Library respondió ${res.status}`)
  const data = (await res.json()) as {
    docs: {
      key: string
      title: string
      author_name?: string[]
      number_of_pages_median?: number
      cover_i?: number
      first_publish_year?: number
      publisher?: string[]
    }[]
  }
  return data.docs.map((d) => ({
    key: d.key,
    title: d.title,
    author: d.author_name?.join(', ') ?? '',
    pages: d.number_of_pages_median,
    year: d.first_publish_year,
    publisher: d.publisher?.[0],
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : undefined,
  }))
}

// ---------- Fechas ----------

/** Clave de día local AAAA-MM-DD. */
export const dayKey = (d: Date | string) => {
  const x = typeof d === 'string' ? new Date(d) : d
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export const todayKey = () => dayKey(new Date())

/** Convierte AAAA-MM-DD (fecha local) en ISO a mediodía, para no saltar de día por la zona horaria. */
export const keyToIso = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toISOString()
}

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export const formatMinutes = (min: number) => {
  if (min < 60) return `${Math.round(min)} min`
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Días seguidos con lectura, contando hasta hoy (o ayer si hoy aún no hay registro). */
export function streak(days: Set<string>) {
  const d = new Date()
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (days.has(dayKey(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export const greeting = () => {
  const h = new Date().getHours()
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}
