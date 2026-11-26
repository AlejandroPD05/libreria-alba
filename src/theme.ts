import { useSyncExternalStore } from 'react'
import { transition } from './motion'

/**
 * Tema claro u oscuro y la luz según la hora del día.
 * index.html aplica lo mismo antes de pintar para que no haya un fogonazo claro de noche.
 */
export type ThemePref = 'auto' | 'light' | 'dark'
export type MotionPref = 'auto' | 'full' | 'reduced'
export type Daypart = 'manana' | 'tarde' | 'atardecer' | 'noche'

const KEY = 'libreria.theme'
const MOTION_KEY = 'libreria.motion'
/** Color de la barra del navegador (meta theme-color) para cada tema: el papel de tokens.css en hexadecimal. */
const BAR_COLOR = { light: '#f6e9d5', dark: '#20160f' }
const FIVE_MIN = 5 * 60 * 1000

export function daypart(d = new Date()): Daypart {
  const h = d.getHours()
  if (h >= 7 && h < 12) return 'manana'
  if (h >= 12 && h < 18) return 'tarde'
  if (h >= 18 && h < 21) return 'atardecer'
  return 'noche'
}

export function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export function readMotionPref(): MotionPref {
  try {
    const v = localStorage.getItem(MOTION_KEY)
    return v === 'full' || v === 'reduced' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')
const reduceQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)')
/** Si el dispositivo pide reducir el movimiento (en Windows: «Efectos de animación» desactivados). */
export const systemReducesMotion = () => reduceQuery().matches

/** Automático: oscuro si el dispositivo está en modo oscuro o si es de noche (de 21:00 a 6:59). */
export function resolveTheme(pref: ThemePref, d = new Date()): 'light' | 'dark' {
  if (pref !== 'auto') return pref
  return darkQuery().matches || daypart(d) === 'noche' ? 'dark' : 'light'
}

let pref: ThemePref = 'auto'
let motion: MotionPref = 'auto'
/** Tema que ya va de camino dentro de una transición (para no lanzar dos). */
let pendingTheme: string | null = null
const listeners = new Set<() => void>()

function apply() {
  const root = document.documentElement
  const m = motion === 'auto' ? (systemReducesMotion() ? 'reduced' : 'full') : motion
  if (root.dataset.motion !== m) root.dataset.motion = m
  const theme = resolveTheme(pref)
  const part = daypart()
  if (root.dataset.daypart !== part) root.dataset.daypart = part
  if (root.dataset.theme === theme || pendingTheme === theme) return
  pendingTheme = theme
  const swap = () => {
    pendingTheme = null
    root.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme])
  }
  // El primer pintado ya lo hizo index.html; los cambios posteriores se funden como una lámpara que se enciende.
  if (root.dataset.theme) transition('theme', swap)
  else swap()
}

export function initTheme() {
  pref = readPref()
  motion = readMotionPref()
  apply()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[resolveTheme(pref)])
  setInterval(apply, FIVE_MIN)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && apply())
  darkQuery().addEventListener('change', apply)
  reduceQuery().addEventListener('change', () => {
    apply()
    listeners.forEach((l) => l())
  })
}

export function setThemePref(next: ThemePref) {
  pref = next
  try {
    if (next === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, next)
  } catch {
    /* sin almacenamiento: vale para esta visita */
  }
  apply()
  listeners.forEach((l) => l())
}

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => pref,
  )
  return [value, setThemePref]
}

export function setMotionPref(next: MotionPref) {
  motion = next
  try {
    if (next === 'auto') localStorage.removeItem(MOTION_KEY)
    else localStorage.setItem(MOTION_KEY, next)
  } catch {
    /* sin almacenamiento: vale para esta visita */
  }
  apply()
  listeners.forEach((l) => l())
}

export function useMotionPref(): [MotionPref, (p: MotionPref) => void] {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => motion,
  )
  return [value, setMotionPref]
}
