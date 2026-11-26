import { useLayoutEffect, useRef } from 'react'

/**
 * Píldora deslizante para un control `.segmented`: mide el botón elegido (`.is-on`) y deja sus
 * bordes en `--thumb-t/-r/-b/-l`, que recortan una sola píldora de tinta (forms.css). Así la
 * píldora viaja de una opción a otra con un recorte, sin tocar el layout. Sin el hook, cada
 * botón pinta la suya y el control funciona igual.
 *
 *   const ref = useSegmentThumb(valorElegido)
 *   <div className="segmented" ref={ref}>…</div>
 */
export function useSegmentThumb<T extends HTMLElement = HTMLDivElement>(selected: unknown) {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const place = () => {
      const on = el.querySelector<HTMLElement>(':scope > .is-on')
      if (!on) {
        delete el.dataset.thumb
        return
      }
      const top = on.offsetTop
      const left = on.offsetLeft
      el.style.setProperty('--thumb-t', `${top}px`)
      el.style.setProperty('--thumb-l', `${left}px`)
      el.style.setProperty('--thumb-r', `${el.clientWidth - left - on.offsetWidth}px`)
      el.style.setProperty('--thumb-b', `${el.clientHeight - top - on.offsetHeight}px`)
      // La primera vez se coloca quieta; a partir del siguiente fotograma ya se desliza. Si el
      // efecto se limpió antes de ese fotograma (StrictMode lo monta dos veces), se vuelve a pedir.
      if (el.dataset.thumb !== 'on' && !frame) {
        el.dataset.thumb = 'still'
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            if (el.dataset.thumb === 'still') el.dataset.thumb = 'on'
          })
        })
      }
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    for (const child of el.children) ro.observe(child)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [selected])

  return ref
}
