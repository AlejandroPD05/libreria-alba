import { useState } from 'react'
import { REWARDS } from '../../achievements'
import type { Shelf } from '../../types'

/** Objetos que caben en una balda a la vez. */
export const MAX_DECOR = 3

/** Los objetos de decoración del catálogo, en su orden. */
export const DECOR_OBJECTS = REWARDS.filter((r) => r.kind === 'objeto')
const IDS = new Set(DECOR_OBJECTS.map((r) => r.id))

/** Lo que se ve en la balda: solo objetos conocidos, sin repetir y como mucho tres, en el orden elegido. */
export function shelfDecor(shelf: Shelf): string[] {
  return [...new Set((shelf.decor ?? []).filter((id) => IDS.has(id)))].slice(0, MAX_DECOR)
}

/**
 * Objetos que acaban de llegar a la balda (para posarlos con movimiento). Al montar no hay
 * ninguno: lo que ya estaba no se anima al entrar en la página.
 */
export function useFreshDecor(decor: string[]): string[] {
  const key = decor.join()
  const [seen, setSeen] = useState(key)
  const [fresh, setFresh] = useState<string[]>([])
  if (seen !== key) {
    const before = seen ? seen.split(',') : []
    setSeen(key)
    setFresh(decor.filter((id) => !before.includes(id)))
  }
  return fresh
}
