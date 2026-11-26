import { useEffect, useRef, useState } from 'react'
import { reducedMotion } from '../../motion'

/**
 * Una cifra que sube hasta su valor en vez de aparecer de golpe.
 * Empieza en `start` (0 para que cuente desde cero; el propio valor para que no cuente al montarse)
 * y, cada vez que cambia `target`, cuenta desde la cifra que se ve hasta la nueva.
 * Con el movimiento reducido devuelve siempre el valor final.
 */
export function useCountUp(target: number, { start = target, duration = 640, delay = 0 } = {}) {
  const [shown, setShown] = useState(start)
  const current = useRef(start)

  useEffect(() => {
    const from = current.current
    if (from === target) return
    if (reducedMotion()) {
      current.current = target
      setShown(target)
      return
    }
    let raf = 0
    const t0 = performance.now() + delay
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / duration))
      // Sale rápido y se posa despacio, como las barras.
      const v = from + (target - from) * (1 - Math.pow(1 - k, 3))
      current.current = k < 1 ? v : target
      setShown(current.current)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, duration, delay])

  return reducedMotion() ? target : shown
}
