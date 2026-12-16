import { useState } from 'react'
import { REWARDS } from '../../achievements'
import type { Book, Shelf } from '../../types'

/** Objetos que caben en una estantería a la vez, entre la balda y lo alto del mueble. */
export const MAX_DECOR = 6

/** Los objetos de decoración del catálogo, en su orden. */
export const DECOR_OBJECTS = REWARDS.filter((r) => r.kind === 'objeto')
const IDS = new Set(DECOR_OBJECTS.map((r) => r.id))

/**
 * Dónde está un objeto: encima del mueble (a un lado, en el centro o al otro), al principio de la
 * balda, justo detrás de un libro (`tras:<id del libro>`, y lo sigue si cambia el orden) o al final.
 * Se guarda en `Shelf.decorAt`; sin valor es el final, donde iban todos antes de poder elegir.
 */
export type DecorPlace = 'izquierda' | 'centro' | 'derecha' | 'inicio' | 'final' | `tras:${string}`

export const TOP_PLACES = ['izquierda', 'centro', 'derecha'] as const
const FIXED = new Set<string>([...TOP_PLACES, 'inicio', 'final'])
const AFTER = 'tras:'
export const afterBook = (id: string): DecorPlace => `${AFTER}${id}`

export interface PlacedDecor {
  id: string
  place: DecorPlace
}

/** Los objetos de la estantería: solo los conocidos, sin repetir y como mucho MAX_DECOR, en el orden elegido. */
export function shelfDecor(shelf: Shelf): PlacedDecor[] {
  const ids = [...new Set((shelf.decor ?? []).filter((id) => IDS.has(id)))].slice(0, MAX_DECOR)
  return ids.map((id) => ({ id, place: (shelf.decorAt?.[id] as DecorPlace | undefined) ?? 'final' }))
}

export interface DecorLayout {
  /** Encima del mueble. */
  top: Record<(typeof TOP_PLACES)[number], string[]>
  start: string[]
  /** Objetos detrás de cada libro, por id de libro. */
  after: Map<string, string[]>
  end: string[]
}

/** Reparte los objetos por su sitio. Si su libro no está a la vista (o ya no existe), van al final. */
export function layoutDecor(decor: PlacedDecor[], books: Pick<Book, 'id'>[]): DecorLayout {
  const layout: DecorLayout = { top: { izquierda: [], centro: [], derecha: [] }, start: [], after: new Map(), end: [] }
  const shown = new Set(books.map((b) => b.id))
  for (const { id, place } of decor) {
    if (place === 'izquierda' || place === 'centro' || place === 'derecha') layout.top[place].push(id)
    else if (place === 'inicio') layout.start.push(id)
    else if (place.startsWith(AFTER) && shown.has(place.slice(AFTER.length))) {
      const book = place.slice(AFTER.length)
      layout.after.set(book, [...(layout.after.get(book) ?? []), id])
    } else layout.end.push(id)
  }
  return layout
}

/** El sitio guardado, si sigue existiendo: uno desconocido o el de un libro que ya no está cuenta como el final. */
export function validPlace(place: DecorPlace, books: Pick<Book, 'id'>[]): DecorPlace {
  if (FIXED.has(place)) return place
  return place.startsWith(AFTER) && books.some((b) => b.id === place.slice(AFTER.length)) ? place : 'final'
}

/** Lo que se guarda en `Shelf.decorAt`: solo los objetos que no están en el sitio de siempre. */
export function decorAtOf(decor: PlacedDecor[]): Record<string, string> {
  return Object.fromEntries(decor.filter((d) => d.place !== 'final').map((d) => [d.id, d.place]))
}

/** Identifica lo que se ve: qué objetos hay y dónde. */
export const decorKey = (decor: PlacedDecor[]) => decor.map((d) => `${d.id}@${d.place}`).join()

/**
 * Objetos que acaban de llegar a su sitio, nuevos o cambiados de lugar (para posarlos con movimiento).
 * Al montar no hay ninguno: lo que ya estaba no se anima al entrar en la página.
 */
export function useFreshDecor(decor: PlacedDecor[]): string[] {
  const key = decorKey(decor)
  const [seen, setSeen] = useState(key)
  const [fresh, setFresh] = useState<string[]>([])
  if (seen !== key) {
    const before = new Set(seen.split(','))
    setSeen(key)
    setFresh(decor.filter((d) => !before.has(decorKey([d]))).map((d) => d.id))
  }
  return fresh
}
