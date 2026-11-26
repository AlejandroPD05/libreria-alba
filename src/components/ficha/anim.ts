import { reducedMotion } from '../../motion'

/** Lee una variable de diseño de <html> (duraciones y curvas de tokens.css) para usarla en WAAPI. */
export const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Una duración de tokens.css en milisegundos («320ms» → 320). */
export const cssMs = (name: string, fallback: number) => {
  const v = parseFloat(cssVar(name))
  return Number.isFinite(v) ? v : fallback
}

/**
 * Pequeño salto de celebración (estrella, corazón): crece desde `from` y se pasa un poco antes de
 * posarse, con --ease-pop. Con el movimiento reducido no hace nada: el cambio de color basta.
 */
export function pop(el: Element | null | undefined, from = 0.6, duration = 420) {
  if (!el || reducedMotion() || !('animate' in el)) return
  // Un solo fotograma: llega hasta la transformación que ya tenga (p. ej. la estrella agrandada por el hover).
  el.animate([{ transform: `scale(${from})` }], {
    duration,
    easing: cssVar('--ease-pop') || 'cubic-bezier(0.22, 1, 0.36, 1)',
  })
}
