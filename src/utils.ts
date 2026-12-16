export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

/**
 * Los diez primeros colores de lomo. No cambies su orden: `migrate` (store.tsx) pasa a ellos, uno a
 * uno, los de la primera versión.
 */
export const CLASSIC_SPINE_COLORS = [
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

/**
 * Colores de lomo para elegir, en el orden en que se enseñan: del rojo al rosa y, al final, los neutros.
 * Cada libro guarda el suyo en hexadecimal, así que añadir colores no cambia los que ya están en la balda.
 * Los oscuros llevan letras claras y los claros, oscuras (`inkOn`): evita los tonos medios (luminancia de
 * 0,14 a 0,26), donde ninguna de las dos se lee bien.
 */
export const SPINE_PALETTE: { hex: string; name: string }[] = [
  { hex: '#5a1f2b', name: 'burdeos' },
  { hex: '#6e2a25', name: 'granate' },
  { hex: '#a12f2b', name: 'cereza' },
  { hex: '#a64b30', name: 'terracota' },
  { hex: '#7b4a2a', name: 'coñac' },
  { hex: '#8a5a32', name: 'cuero' },
  { hex: '#d08a3c', name: 'calabaza' },
  { hex: '#9a7330', name: 'ocre' },
  { hex: '#d3a548', name: 'mostaza' },
  { hex: '#e6d3a3', name: 'vainilla' },
  { hex: '#6a662a', name: 'oliva' },
  { hex: '#55603a', name: 'musgo' },
  { hex: '#97a888', name: 'salvia' },
  { hex: '#2f4a3a', name: 'verde botella' },
  { hex: '#1f5f46', name: 'esmeralda' },
  { hex: '#8fbcab', name: 'verde agua' },
  { hex: '#1b5a63', name: 'petróleo' },
  { hex: '#8fb0c9', name: 'azul cielo' },
  { hex: '#2c5191', name: 'cobalto' },
  { hex: '#273a52', name: 'azul marino' },
  { hex: '#353264', name: 'índigo' },
  { hex: '#a99bc9', name: 'lavanda' },
  { hex: '#5e3a7c', name: 'violeta' },
  { hex: '#4e2f45', name: 'ciruela' },
  { hex: '#8e2a58', name: 'frambuesa' },
  { hex: '#cf7f95', name: 'rosa' },
  { hex: '#dcb4ae', name: 'rosa palo' },
  { hex: '#efe6d3', name: 'marfil' },
  { hex: '#b9b3a8', name: 'gris perla' },
  { hex: '#3f4a4f', name: 'pizarra' },
  { hex: '#3c2820', name: 'chocolate' },
  { hex: '#232120', name: 'negro tinta' },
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

/** Color de un libro nuevo al que no se le ha elegido ninguno, según su título. */
export const pickColor = (seed: string) => {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return SPINE_PALETTE[h % SPINE_PALETTE.length].hex
}

/** Lo que mide el lomo de un libro: más ancho cuantas más páginas y con una altura propia, siempre la misma. */
export const spineSize = (book: { id: string; totalPages: number }) => ({
  width: Math.round(Math.min(64, Math.max(34, 24 + book.totalPages / 16))),
  height: Math.round(182 + hash01(book.id) * 52),
})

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
export async function fileToDataUrl(file: Blob, maxSide = 640, maxBytes = 300_000): Promise<string> {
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

/**
 * Une una señal de cancelación con un tiempo máximo. No usa AbortSignal.any,
 * que no existe en Safari anterior a 17.4.
 */
export function linkSignals(signal: AbortSignal | undefined, timeoutMs: number) {
  const ctl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctl.abort(new DOMException('Tiempo agotado', 'TimeoutError'))
  }, timeoutMs)
  const onAbort = () => ctl.abort(signal?.reason)
  if (signal?.aborted) onAbort()
  else signal?.addEventListener('abort', onAbort, { once: true })
  return {
    signal: ctl.signal,
    timedOut: () => timedOut,
    dispose: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    },
  }
}

/** Descarga una imagen (con CORS) y la guarda como data URL reducida, para no depender del servidor. */
export async function urlToDataUrl(url: string, signal?: AbortSignal): Promise<string> {
  const linked = linkSignals(signal, 20000)
  try {
    const res = await fetch(url, { signal: linked.signal })
    if (!res.ok) throw new Error(`la portada respondió ${res.status}`)
    const blob = await res.blob()
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError')
    return fileToDataUrl(blob)
  } finally {
    linked.dispose()
  }
}

/**
 * Color para el lomo: la media del borde izquierdo de la portada (el que toca el lomo),
 * oscurecida lo justo para que las letras claras del lomo se lean.
 */
export async function spineColorFrom(dataUrl: string): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('No se pudo leer la portada'))
    el.src = dataUrl
  })
  const w = 24
  const h = 36
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, Math.max(2, Math.round(w * 0.18)), h)
  let r = 0
  let g = 0
  let b = 0
  const n = data.length / 4
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
  }
  r /= n
  g /= n
  b /= n
  const lum = (c: number) => {
    const x = c / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  // Las letras del lomo son crema: luminancia por debajo de ~0.12 para un contraste cómodo.
  for (let k = 0; k < 12 && 0.2126 * lum(r) + 0.7152 * lum(g) + 0.0722 * lum(b) > 0.12; k++) {
    r *= 0.85
    g *= 0.85
    b *= 0.85
  }
  const hex = (c: number) => Math.round(c).toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(b)}`
}

/** ISBN-10 a ISBN-13 (prefijo 978); devuelve el ISBN-13 válido o null. */
export function toIsbn13(raw?: string): string | null {
  const s = (raw ?? '').replace(/[\s-]/g, '').toUpperCase()
  let body: string
  if (/^\d{13}$/.test(s)) body = s.slice(0, 12)
  else if (/^\d{9}[\dX]$/.test(s)) {
    // Un ISBN-10 con el dígito de control mal no se convierte: daría un código de barras falso.
    const sum10 = [...s].reduce((acc, c, i) => acc + (c === 'X' ? 10 : Number(c)) * (10 - i), 0)
    if (sum10 % 11 !== 0) return null
    body = `978${s.slice(0, 9)}`
  } else return null
  const sum = [...body].reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0)
  const full = body + ((10 - (sum % 10)) % 10)
  return /^\d{13}$/.test(s) && s !== full ? null : full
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

/**
 * Tinta legible sobre un color de lomo o de tapa: oscura sobre los claros (oro, ocre) y crema
 * sobre los oscuros. Devuelve una variable CSS, no un color.
 */
export function inkOn(hex: string | undefined): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return 'var(--color-band-ink)'
  const n = parseInt(m[1], 16)
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const y = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return y > 0.2 ? 'var(--color-band)' : 'var(--color-band-ink)'
}
