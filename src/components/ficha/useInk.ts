import { useLayoutEffect, useRef } from 'react'

/**
 * Subrayado de tinta que viaja entre pestañas: mide la pestaña elegida (`aria-selected="true"`) y
 * deja su posición y su ancho en `--ink-x` y `--ink-s` (escala sobre 100 px). El trazo se mueve con
 * transform, nunca con el ancho. La primera vez se coloca quieto; después se desliza (`data-ink="on"`).
 */
export function useInk<T extends HTMLElement = HTMLDivElement>(selected: unknown) {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const place = () => {
      const on = el.querySelector<HTMLElement>(':scope > [aria-selected="true"]')
      if (!on) return
      el.style.setProperty('--ink-x', `${on.offsetLeft}px`)
      el.style.setProperty('--ink-s', String(on.offsetWidth / 100))
      // Se comprueba «no está en marcha» y no «no tiene marca»: en el modo estricto el efecto se monta,
      // se limpia (cancelando el fotograma) y se vuelve a montar, y con la marca ya puesta se quedaría quieto.
      if (el.dataset.ink !== 'on') {
        el.dataset.ink = 'still'
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            if (el.dataset.ink === 'still') el.dataset.ink = 'on'
          })
        })
      }
    }
    place()
    // Las etiquetas cambian de ancho («Registros (3)» → «(4)») y las fuentes llegan tarde.
    const ro = new ResizeObserver(place)
    for (const child of el.children) ro.observe(child)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [selected])

  return ref
}
