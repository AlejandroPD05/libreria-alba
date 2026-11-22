import type { Book, LibraryState, ReadingSession } from './types'
import { dayKey } from './utils'

export interface DayEntry {
  book: Book
  session: ReadingSession
}

/** Registros de todos los libros agrupados por día (AAAA-MM-DD). */
export function sessionsByDay(state: LibraryState) {
  const map = new Map<string, DayEntry[]>()
  for (const book of state.books)
    for (const session of book.sessions) {
      const k = dayKey(session.date)
      const list = map.get(k)
      if (list) list.push({ book, session })
      else map.set(k, [{ book, session }])
    }
  return map
}

/** Libros terminados por día (cada relectura completa cuenta). */
export function finishesByDay(state: LibraryState) {
  const map = new Map<string, Book[]>()
  for (const book of state.books)
    for (const f of book.finishes) {
      const k = dayKey(f)
      map.set(k, [...(map.get(k) ?? []), book])
    }
  return map
}

export function pagesOn(day: string, byDay: Map<string, DayEntry[]>) {
  return (byDay.get(day) ?? []).reduce((a, e) => a + e.session.pages, 0)
}

export function finishedInYear(state: LibraryState, year: number) {
  return state.books.flatMap((b) => b.finishes.filter((f) => new Date(f).getFullYear() === year).map((f) => ({ book: b, date: f })))
}
