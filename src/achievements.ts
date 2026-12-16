import { useEffect, useMemo, useState } from 'react'
import type { Book, LibraryState } from './types'
import { dayKey } from './utils'

/**
 * Logros del «carné de lectora». Se calculan solos con los datos de la biblioteca (no se guardan:
 * salen iguales en todos los dispositivos) y cada uno regala una recompensa para personalizarla:
 * un objeto para las estanterías, un marcapáginas o un acabado de lomo. Lo que Alba elige con
 * ellas sí se guarda, con la biblioteca: `Shelf.decor`, `Book.ribbon` y `Book.finish`.
 */

export type RewardKind = 'objeto' | 'marcapaginas' | 'acabado'

export interface Reward {
  id: string
  kind: RewardKind
  name: string
}

/** Catálogo de recompensas. El id es estable: se guarda en los libros y estanterías. */
export const REWARDS: Reward[] = [
  // Objetos para las estanterías
  { id: 'vela', kind: 'objeto', name: 'Vela' },
  { id: 'globo', kind: 'objeto', name: 'Globo terráqueo' },
  { id: 'taza', kind: 'objeto', name: 'Taza de té' },
  { id: 'reloj-arena', kind: 'objeto', name: 'Reloj de arena' },
  { id: 'buho', kind: 'objeto', name: 'Búho' },
  { id: 'sujetalibros', kind: 'objeto', name: 'Sujetalibros' },
  { id: 'tintero', kind: 'objeto', name: 'Pluma y tintero' },
  { id: 'farolillo', kind: 'objeto', name: 'Farolillo' },
  { id: 'planta', kind: 'objeto', name: 'Planta' },
  { id: 'gato', kind: 'objeto', name: 'Gato dormido' },
  { id: 'tetera', kind: 'objeto', name: 'Tetera' },
  { id: 'flores', kind: 'objeto', name: 'Jarrón de peonías' },
  { id: 'gafas', kind: 'objeto', name: 'Gafas de leer' },
  { id: 'lampara', kind: 'objeto', name: 'Lámpara de lectura' },
  { id: 'bola-nieve', kind: 'objeto', name: 'Bola de nieve' },
  { id: 'maquina', kind: 'objeto', name: 'Máquina de escribir' },
  { id: 'barco', kind: 'objeto', name: 'Barco en una botella' },
  { id: 'telescopio', kind: 'objeto', name: 'Telescopio' },
  { id: 'corona', kind: 'objeto', name: 'Corona' },
  { id: 'dragon', kind: 'objeto', name: 'Dragoncito' },
  // Marcapáginas
  { id: 'cinta-granate', kind: 'marcapaginas', name: 'Cinta granate' },
  { id: 'cinta-dorada', kind: 'marcapaginas', name: 'Cinta dorada' },
  { id: 'cinta-escocesa', kind: 'marcapaginas', name: 'Cuadros escoceses' },
  { id: 'cinta-encaje', kind: 'marcapaginas', name: 'Encaje marfil' },
  { id: 'cinta-estrellas', kind: 'marcapaginas', name: 'Noche estrellada' },
  { id: 'cinta-esmeralda', kind: 'marcapaginas', name: 'Cinta esmeralda' },
  { id: 'cinta-plateada', kind: 'marcapaginas', name: 'Cinta plateada' },
  { id: 'cinta-marinera', kind: 'marcapaginas', name: 'Rayas marineras' },
  { id: 'cinta-flores', kind: 'marcapaginas', name: 'Florecitas' },
  { id: 'cinta-corazones', kind: 'marcapaginas', name: 'Corazones' },
  // Acabados de lomo
  { id: 'tela', kind: 'acabado', name: 'Tela' },
  { id: 'pan-de-oro', kind: 'acabado', name: 'Pan de oro' },
  { id: 'piel', kind: 'acabado', name: 'Piel envejecida' },
  { id: 'marmol', kind: 'acabado', name: 'Mármol' },
  { id: 'terciopelo', kind: 'acabado', name: 'Terciopelo' },
  { id: 'rayas', kind: 'acabado', name: 'Rayas de papel pintado' },
  { id: 'madera', kind: 'acabado', name: 'Madera' },
  { id: 'damasco', kind: 'acabado', name: 'Damasco' },
  { id: 'nacar', kind: 'acabado', name: 'Nácar' },
  { id: 'constelaciones', kind: 'acabado', name: 'Constelaciones' },
]
export const rewardById = (id: string | undefined) => REWARDS.find((r) => r.id === id)

/** Cifras de la biblioteca con las que se miden los logros. */
export interface ReadingStats {
  finished: number
  pages: number
  minutes: number
  bestStreak: number
  bestDayPages: number
  lateNight: boolean
  longestFinished: number
  rereads: number
  notes: number
  rated: number
  fiveStars: number
  genres: number
  yearFinished: number
  /** El año con más libros terminados: el reto se cumple para siempre si algún año llegó. */
  bestYearFinished: number
  yearlyGoal?: number
  /** Registros de lectura (sesiones) en total. */
  sessions: number
  /** Minutos del registro más largo. */
  longestSession: number
  /** Ha leído entre las cinco y las ocho de la mañana. */
  earlyMorning: boolean
  /** Fines de semana en los que leyó el sábado y el domingo. */
  fullWeekends: number
  /** Meses distintos con lectura en su mejor año. */
  bestYearMonths: number
  /** Días entre el primer registro y el último. */
  daysSinceFirst: number
  /** Páginas del libro más corto que ha terminado (0 si no ha terminado ninguno). */
  shortestFinished: number
  /** Más libros terminados en un mismo mes. */
  bestMonthFinished: number
  /** Autores con algún libro terminado, y los libros terminados de quien más ha leído. */
  authors: number
  bestAuthorBooks: number
  favoriteNotes: number
  reviews: number
  shelves: number
  /** Libros de la biblioteca, sin contar la lista de deseos. */
  books: number
}

/** El primer autor de un libro, sin tildes ni mayúsculas, para contar a cada quien una vez. */
const authorOf = (b: Book) => (b.author ?? '').split(',')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

const DAY = 86_400_000
const noon = (key: string) => new Date(`${key}T12:00:00`)

const sessionPages = (b: Book) => b.sessions.reduce((n, s) => n + (s.pages > 0 ? s.pages : 0), 0)

export function readingStats(state: LibraryState, now = new Date()): ReadingStats {
  const days = new Map<string, number>()
  let minutes = 0
  let lateNight = false
  let earlyMorning = false
  let longestSession = 0
  let pages = 0
  for (const b of state.books) {
    for (const s of b.sessions) {
      const d = new Date(s.date)
      const key = dayKey(d)
      days.set(key, (days.get(key) ?? 0) + Math.max(0, s.pages))
      minutes += s.minutes ?? 0
      longestSession = Math.max(longestSession, s.minutes ?? 0)
      const hour = d.getHours()
      if (hour < 5) lateNight = true
      else if (hour < 8) earlyMorning = true
    }
    // Lo registrado o, si es más, lo que dicen las lecturas completas y el avance actual
    // (marcar como terminado o corregir las páginas al editar no crea registros).
    const logged = sessionPages(b)
    pages += Math.max(logged, b.finishes.length * b.totalPages + (b.status === 'terminado' ? 0 : b.pagesRead))
  }
  // Mejor racha: días seguidos con algún registro.
  const sorted = [...days.keys()].sort()
  let bestStreak = 0
  let run = 0
  let prev: Date | null = null
  let fullWeekends = 0
  const monthsByYear = new Map<string, Set<string>>()
  for (const k of sorted) {
    const d = noon(k)
    const next = prev && Math.round((d.getTime() - prev.getTime()) / DAY) === 1
    run = next ? run + 1 : 1
    bestStreak = Math.max(bestStreak, run)
    if (next && d.getDay() === 0) fullWeekends++
    prev = d
    const y = k.slice(0, 4)
    monthsByYear.set(y, (monthsByYear.get(y) ?? new Set()).add(k.slice(5, 7)))
  }
  const genreShelves = new Set(state.shelves.filter((s) => s.kind === 'genero').map((s) => s.id))
  const genres = new Set(state.books.filter((b) => b.finishes.length > 0).flatMap((b) => b.shelfIds.filter((id) => genreShelves.has(id))))
  const year = now.getFullYear()
  const perYear = new Map<number, number>()
  const perMonth = new Map<string, number>()
  for (const b of state.books)
    for (const f of b.finishes) {
      const d = new Date(f)
      const month = `${d.getFullYear()}-${d.getMonth()}`
      perYear.set(d.getFullYear(), (perYear.get(d.getFullYear()) ?? 0) + 1)
      perMonth.set(month, (perMonth.get(month) ?? 0) + 1)
    }
  const read = state.books.filter((b) => b.finishes.length > 0)
  const perAuthor = new Map<string, number>()
  for (const a of read.map(authorOf)) if (a) perAuthor.set(a, (perAuthor.get(a) ?? 0) + 1)
  const lengths = read.map((b) => b.totalPages).filter((n) => n > 0)
  return {
    finished: state.books.reduce((n, b) => n + b.finishes.length, 0),
    pages,
    minutes,
    bestStreak,
    bestDayPages: Math.max(0, ...days.values()),
    lateNight,
    longestFinished: Math.max(0, ...state.books.filter((b) => b.finishes.length > 0).map((b) => b.totalPages)),
    rereads: state.books.reduce((n, b) => n + (b.rereads > 0 ? 1 : 0), 0),
    notes: state.notes.length,
    rated: state.books.filter((b) => (b.rating ?? 0) > 0).length,
    fiveStars: state.books.filter((b) => b.rating === 5).length,
    genres: genres.size,
    yearFinished: perYear.get(year) ?? 0,
    bestYearFinished: Math.max(0, ...perYear.values()),
    yearlyGoal: state.goals.yearlyBooks,
    sessions: state.books.reduce((n, b) => n + b.sessions.length, 0),
    longestSession,
    earlyMorning,
    fullWeekends,
    bestYearMonths: Math.max(0, ...[...monthsByYear.values()].map((m) => m.size)),
    daysSinceFirst: sorted.length ? Math.round((noon(sorted[sorted.length - 1]).getTime() - noon(sorted[0]).getTime()) / DAY) : 0,
    shortestFinished: lengths.length ? Math.min(...lengths) : 0,
    bestMonthFinished: Math.max(0, ...perMonth.values()),
    authors: perAuthor.size,
    bestAuthorBooks: Math.max(0, ...perAuthor.values()),
    favoriteNotes: state.notes.filter((n) => n.favorite).length,
    reviews: state.books.filter((b) => b.review?.trim()).length,
    shelves: state.shelves.length,
    books: state.books.filter((b) => b.status !== 'deseado').length,
  }
}

export interface Achievement {
  id: string
  title: string
  /** Cómo se consigue, en una frase. */
  how: string
  reward: string
  /** Valor actual y meta: conseguido cuando value >= goal. */
  measure: (s: ReadingStats) => { value: number; goal: number }
}

const flag = (v: boolean) => ({ value: v ? 1 : 0, goal: 1 })

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'primera-pagina', title: 'Primera página', how: 'Registra tu primera lectura.', reward: 'cinta-granate', measure: (s) => ({ value: Math.min(1, s.sessions), goal: 1 }) },
  { id: 'fin', title: 'Fin', how: 'Termina tu primer libro.', reward: 'vela', measure: (s) => ({ value: s.finished, goal: 1 }) },
  { id: 'cinco', title: 'Cinco en la balda', how: 'Termina 5 libros.', reward: 'tela', measure: (s) => ({ value: s.finished, goal: 5 }) },
  { id: 'diez', title: 'Diez historias', how: 'Termina 10 libros.', reward: 'globo', measure: (s) => ({ value: s.finished, goal: 10 }) },
  { id: 'veinticinco', title: 'Biblioteca de verdad', how: 'Termina 25 libros.', reward: 'pan-de-oro', measure: (s) => ({ value: s.finished, goal: 25 }) },
  { id: 'racha-7', title: 'Una semana leyendo', how: 'Lee 7 días seguidos.', reward: 'taza', measure: (s) => ({ value: s.bestStreak, goal: 7 }) },
  { id: 'racha-30', title: 'Un mes leyendo', how: 'Lee 30 días seguidos.', reward: 'cinta-dorada', measure: (s) => ({ value: s.bestStreak, goal: 30 }) },
  { id: 'mil-paginas', title: 'Mil páginas', how: 'Lee 1.000 páginas.', reward: 'reloj-arena', measure: (s) => ({ value: s.pages, goal: 1000 }) },
  { id: 'diez-mil', title: 'Diez mil páginas', how: 'Lee 10.000 páginas.', reward: 'piel', measure: (s) => ({ value: s.pages, goal: 10000 }) },
  { id: 'maraton', title: 'Maratón', how: 'Lee 100 páginas en un día.', reward: 'cinta-escocesa', measure: (s) => ({ value: s.bestDayPages, goal: 100 }) },
  { id: 'noctambula', title: 'Noctámbula', how: 'Registra una lectura entre la medianoche y las cinco.', reward: 'buho', measure: (s) => flag(s.lateNight) },
  { id: 'ladrillo', title: 'Ladrillo', how: 'Termina un libro de 800 páginas o más.', reward: 'sujetalibros', measure: (s) => ({ value: s.longestFinished, goal: 800 }) },
  { id: 'otra-vez', title: 'Otra vez', how: 'Empieza una relectura.', reward: 'cinta-encaje', measure: (s) => ({ value: s.rereads, goal: 1 }) },
  { id: 'citas', title: 'Coleccionista de citas', how: 'Guarda 10 notas en el cuaderno.', reward: 'tintero', measure: (s) => ({ value: s.notes, goal: 10 }) },
  { id: 'exploradora', title: 'Exploradora', how: 'Termina libros de 4 géneros distintos.', reward: 'marmol', measure: (s) => ({ value: s.genres, goal: 4 }) },
  { id: 'reto', title: 'Reto cumplido', how: 'Cumple tu reto de libros del año.', reward: 'farolillo', measure: (s) => (s.yearlyGoal ? { value: s.bestYearFinished >= s.yearlyGoal ? s.yearlyGoal : s.yearFinished, goal: s.yearlyGoal } : { value: 0, goal: 1 }) },
  { id: 'critica', title: 'Crítica literaria', how: 'Valora 10 libros.', reward: 'cinta-estrellas', measure: (s) => ({ value: s.rated, goal: 10 }) },
  { id: 'favoritos', title: 'Cinco estrellas', how: 'Da cinco estrellas a 3 libros.', reward: 'terciopelo', measure: (s) => ({ value: s.fiveStars, goal: 3 }) },
  { id: 'diez-horas', title: 'Diez horas', how: 'Suma 10 horas de lectura registradas.', reward: 'planta', measure: (s) => ({ value: s.minutes, goal: 600 }) },
  { id: 'cincuenta-horas', title: 'Cincuenta horas', how: 'Suma 50 horas de lectura registradas.', reward: 'gato', measure: (s) => ({ value: s.minutes, goal: 3000 }) },
  { id: 'sin-parar', title: 'Dos horas de nada', how: 'Registra una lectura de 2 horas o más.', reward: 'tetera', measure: (s) => ({ value: s.longestSession, goal: 120 }) },
  { id: 'madrugadora', title: 'Antes del desayuno', how: 'Registra una lectura entre las cinco y las ocho de la mañana.', reward: 'flores', measure: (s) => flag(s.earlyMorning) },
  { id: 'bocado', title: 'De un bocado', how: 'Termina un libro de menos de 150 páginas.', reward: 'cinta-flores', measure: (s) => flag(s.shortestFinished > 0 && s.shortestFinished < 150) },
  { id: 'finde', title: 'Plan de fin de semana', how: 'Lee el sábado y el domingo de 4 fines de semana.', reward: 'cinta-marinera', measure: (s) => ({ value: s.fullWeekends, goal: 4 }) },
  { id: 'tres-mes', title: 'Tres en un mes', how: 'Termina 3 libros en el mismo mes.', reward: 'cinta-esmeralda', measure: (s) => ({ value: s.bestMonthFinished, goal: 3 }) },
  { id: 'de-un-tiron', title: 'De un tirón', how: 'Lee 250 páginas en un día.', reward: 'cinta-plateada', measure: (s) => ({ value: s.bestDayPages, goal: 250 }) },
  { id: 'mismo-autor', title: 'Fiel a una pluma', how: 'Termina 5 libros del mismo autor o autora.', reward: 'maquina', measure: (s) => ({ value: s.bestAuthorBooks, goal: 5 }) },
  { id: 'diez-autores', title: 'Diez voces', how: 'Termina libros de 10 autores distintos.', reward: 'nacar', measure: (s) => ({ value: s.authors, goal: 10 }) },
  { id: 'resenas', title: 'Con tus palabras', how: 'Escribe la reseña de 5 libros.', reward: 'rayas', measure: (s) => ({ value: s.reviews, goal: 5 }) },
  { id: 'notas-favoritas', title: 'De memoria', how: 'Marca 5 notas del cuaderno como favoritas.', reward: 'cinta-corazones', measure: (s) => ({ value: s.favoriteNotes, goal: 5 }) },
  { id: 'cuaderno', title: 'Cuaderno lleno', how: 'Guarda 50 notas en el cuaderno.', reward: 'gafas', measure: (s) => ({ value: s.notes, goal: 50 }) },
  { id: 'estanterias', title: 'Cada libro en su sitio', how: 'Ten 5 estanterías en tu biblioteca.', reward: 'madera', measure: (s) => ({ value: s.shelves, goal: 5 }) },
  { id: 'coleccion', title: 'Casa de libros', how: 'Reúne 50 libros en tu biblioteca, sin contar los deseados.', reward: 'barco', measure: (s) => ({ value: s.books, goal: 50 }) },
  { id: 'doce-meses', title: 'Las cuatro estaciones', how: 'Lee en los 12 meses de un mismo año.', reward: 'bola-nieve', measure: (s) => ({ value: s.bestYearMonths, goal: 12 }) },
  { id: 'aniversario', title: 'Aniversario', how: 'Sigue leyendo un año después de tu primer registro.', reward: 'telescopio', measure: (s) => ({ value: s.daysSinceFirst, goal: 365 }) },
  { id: 'cincuenta', title: 'Medio centenar', how: 'Termina 50 libros.', reward: 'damasco', measure: (s) => ({ value: s.finished, goal: 50 }) },
  { id: 'cien-horas', title: 'Cien horas', how: 'Suma 100 horas de lectura registradas.', reward: 'lampara', measure: (s) => ({ value: s.minutes, goal: 6000 }) },
  { id: 'veinticinco-mil', title: 'Veinticinco mil páginas', how: 'Lee 25.000 páginas.', reward: 'constelaciones', measure: (s) => ({ value: s.pages, goal: 25000 }) },
  { id: 'racha-100', title: 'Cien días leyendo', how: 'Lee 100 días seguidos.', reward: 'dragon', measure: (s) => ({ value: s.bestStreak, goal: 100 }) },
  { id: 'cien', title: 'Cien vidas', how: 'Termina 100 libros.', reward: 'corona', measure: (s) => ({ value: s.finished, goal: 100 }) },
]

export interface AchievementState extends Achievement {
  done: boolean
  value: number
  goal: number
  /** 0 a 1, para la barra de progreso. */
  progress: number
}

export function evaluate(state: LibraryState, now = new Date()): AchievementState[] {
  const stats = readingStats(state, now)
  return ACHIEVEMENTS.map((a) => {
    const { value, goal } = a.measure(stats)
    return { ...a, value, goal, done: value >= goal, progress: Math.max(0, Math.min(1, goal ? value / goal : 0)) }
  })
}

/** Ids de las recompensas desbloqueadas. */
export function unlockedRewards(achievements: AchievementState[]): Set<string> {
  return new Set(achievements.filter((a) => a.done).map((a) => a.reward))
}

/** Logros y recompensas de la biblioteca actual (se recalculan al cambiar los datos). */
export function useAchievements(state: LibraryState) {
  const list = useMemo(() => evaluate(state), [state])
  const unlocked = useMemo(() => unlockedRewards(list), [list])
  return { list, unlocked }
}

// ---------------------------------------------------------------- Avisos de sellos nuevos (por dispositivo y cuenta)

const SEEN_KEY = 'libreria.seen-awards'

function readSeen(key: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? new Set(JSON.parse(raw) as string[]) : null
  } catch {
    return null
  }
}
function writeSeen(key: string, ids: Iterable<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...new Set(ids)]))
  } catch {
    /* sin almacenamiento: los avisos pueden repetirse */
  }
}

export type AwardNews =
  /** Primera vez en este dispositivo (y cuenta) con sellos ya ganados: un único resumen. */
  | { kind: 'summary'; count: number }
  /** Sellos ganados desde la última vez (el más reciente primero). */
  | { kind: 'new'; items: AchievementState[] }

/**
 * Qué sellos nuevos hay que celebrar. Se guardan como vistos en cuanto se enseñan (el aviso sigue
 * hasta cerrarlo o recargar) y la lista solo crece: un sello perdido y recuperado no se repite.
 * Cada cuenta (o el modo sin cuenta) tiene su lista: `owner` es el uid o 'guest'. Con la biblioteca
 * sin cargar o con la carga fallida (`ready` en falso) no se hace nada.
 */
export function useAwardNews(list: AchievementState[], ready: boolean, owner: string) {
  const key = `${SEEN_KEY}.${owner}`
  const [news, setNews] = useState<AwardNews | null>(null)
  useEffect(() => {
    if (!ready) return
    const done = list.filter((a) => a.done)
    const seen = readSeen(key)
    if (seen === null) {
      writeSeen(key, done.map((a) => a.id))
      if (done.length) setNews({ kind: 'summary', count: done.length })
      return
    }
    const fresh = done.filter((a) => !seen.has(a.id)).reverse()
    if (!fresh.length) return
    writeSeen(key, [...seen, ...fresh.map((a) => a.id)])
    setNews((prev) => (prev?.kind === 'new' ? { kind: 'new', items: [...fresh, ...prev.items] } : { kind: 'new', items: fresh }))
  }, [list, ready, key])
  const dismiss = () => setNews(null)
  return { news, dismiss }
}
