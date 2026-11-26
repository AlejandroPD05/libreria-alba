import { useRef, type CSSProperties, type ReactNode } from 'react'

/** Lo que rellenó la última elección del buscador: en qué tanda y qué campos, en el orden en que se ven. */
export interface FillWave {
  gen: number
  keys: string[]
}

export const NO_WAVE: FillWave = { gen: 0, keys: [] }

/** Atributos para que un elemento rellenado se encienda en su turno (formularios-libro.css). */
export function waveAttrs(wave: FillWave, name: string) {
  const i = wave.keys.indexOf(name)
  if (i < 0) return {}
  // Alternar el valor cambia el nombre de la animación: vuelve a correr con cada elección sin desmontar el campo.
  return { 'data-filled': wave.gen % 2 ? 'a' : 'b', style: { '--fill-i': i } as CSSProperties }
}

/**
 * Envoltorio de un campo que puede rellenar el buscador. Cuando la última elección lo rellena,
 * una aguada dorada lo recorre de izquierda a derecha, uno tras otro. La persona que escribe no
 * lo enciende: solo `fillFrom` cambia la tanda.
 */
export function Autofill({ wave, name, children }: { wave: FillWave; name: string; children: ReactNode }) {
  return (
    <span className="autofill" {...waveAttrs(wave, name)}>
      {children}
    </span>
  )
}

/**
 * Cuenta las veces que ha cambiado un valor desde que se montó el componente. Sirve de `key`
 * para que una imagen nueva se monte de nuevo y se revele, sin que lo haga la que ya estaba al abrir.
 */
export function useChangeCount(value: unknown) {
  const seen = useRef({ value, n: 0 })
  if (seen.current.value !== value) seen.current = { value, n: seen.current.n + 1 }
  return seen.current.n
}
