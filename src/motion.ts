import { useEffect, useRef } from 'react'

/**
 * Movimiento compartido: transiciones entre pantallas (View Transitions) y el vuelo del libro
 * desde la estantería o la portada hasta el libro 3D de la ficha.
 */

/** Lo decide data-motion en <html> (Ajustes, o el sistema en «Automático»); lo pone src/theme.ts. */
export const reducedMotion = () => document.documentElement.dataset.motion === 'reduced'

interface ViewTransitionLike {
  finished: Promise<void>
  ready?: Promise<void>
  updateCallbackDone?: Promise<void>
  skipTransition(): void
}
type VTDocument = Document & { startViewTransition?: (update: () => void) => ViewTransitionLike }

let running: ViewTransitionLike | null = null
/** Nombres puestos antes de llamar a transition(): pasan a ser de la siguiente transición. */
let collecting: (() => void)[] = []
let replayClick = false

/**
 * Ejecuta `update` dentro de una View Transition si el navegador la tiene; si no, al momento.
 * Cada transición se lleva sus propios nombres temporales y los quita al acabar, aunque la
 * salte otra que empiece antes.
 */
export function transition(kind: string, update: () => void, after?: () => void) {
  const mine = collecting
  collecting = []
  const flush = () => mine.splice(0).forEach((c) => c())
  const d = document as VTDocument
  if (!d.startViewTransition || document.visibilityState !== 'visible') {
    const outer = collecting
    collecting = mine
    try {
      update()
    } finally {
      collecting = outer
    }
    flush()
    after?.()
    return
  }
  running?.skipTransition()
  const root = document.documentElement
  root.dataset.vt = kind
  const t = d.startViewTransition(() => {
    const outer = collecting
    collecting = mine
    try {
      update()
    } finally {
      collecting = outer
    }
  })
  running = t
  // Si otra transición la salta antes de empezar, estas promesas se rechazan: no es un error.
  t.ready?.catch(() => undefined)
  t.updateCallbackDone?.catch(() => undefined)
  t.finished
    .catch(() => undefined)
    .finally(() => {
      if (running === t) {
        delete root.dataset.vt
        running = null
      }
      flush()
      after?.()
    })
}

/** Da nombre de transición a un elemento solo mientras dure su transición. */
export function nameForTransition(el: HTMLElement | null | undefined, name: string) {
  if (!el) return
  el.style.setProperty('view-transition-name', name)
  collecting.push(() => el.style.removeProperty('view-transition-name'))
}

/*
 * Mientras dura una transición, el navegador manda los clics al <html> y se pierden. Un toque en
 * ese momento la termina al instante y el clic se reenvía a lo que había debajo del dedo.
 */
document.addEventListener(
  'pointerdown',
  () => {
    if (!running) return
    running.skipTransition()
    replayClick = true
  },
  true,
)
document.addEventListener(
  'click',
  (e) => {
    if (!replayClick) return
    replayClick = false
    if (e.target !== document.documentElement) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('a, button, input, select, textarea, label, [data-vt-book], [tabindex]')
    if (!el) return
    e.stopImmediatePropagation()
    el.click()
  },
  true,
)

/**
 * Las entradas de una página (barras que crecen, tarjetas que se posan…) solo la primera vez que
 * se visita en esta sesión: al volver, la página aparece quieta. Si cambian `deps` (otro mes, otro
 * año, otro filtro), vuelven a animarse porque ya es un cambio de datos.
 */
const visited = new Set<string>()
export function useCalmReturn(key: string, ...deps: unknown[]): boolean {
  const first = useRef<{ calm: boolean; deps: unknown[] } | null>(null)
  if (first.current === null) first.current = { calm: visited.has(key), deps }
  useEffect(() => {
    visited.add(key)
  }, [key])
  const f = first.current
  return f.calm && deps.every((d, i) => Object.is(d, f.deps[i]))
}

// ---------------------------------------------------------------- Vuelo del libro

export interface Flight {
  id: string
  rect: DOMRect
  from: 'spine' | 'cover'
  at: number
}

let flight: Flight | null = null

/** Se llama al pulsar cualquier elemento con data-vt-book: guarda de dónde sale el libro. */
export function noteOrigin(el: HTMLElement) {
  const id = el.dataset.vtBook
  if (!id) return
  flight = { id, rect: el.getBoundingClientRect(), from: el.classList.contains('spine') ? 'spine' : 'cover', at: performance.now() }
}

/**
 * El libro 3D mira si tiene un vuelo pendiente al montarse (solo si acaba de pulsarse y el
 * movimiento está permitido). No lo borra: en modo estricto React monta dos veces y las dos
 * tienen que verlo. Lo borra `landFlight` cuando el vuelo empieza.
 */
export function takeFlight(id: string): Flight | null {
  const f = flight
  if (!f || f.id !== id || performance.now() - f.at > 1500 || reducedMotion()) return null
  return f
}

export function landFlight() {
  flight = null
}

/** Busca, en la pantalla a la que se vuelve, el lomo o la portada del libro que se cierra. */
export function findOriginInView(id: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-vt-book="${CSS.escape(id)}"]`)
  for (const el of all) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) return el
  }
  return null
}
