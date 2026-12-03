import { useSyncExternalStore } from 'react'
import { transition } from './motion'

/**
 * Tema visual (skin: Atardecer, ACOTAR, Los chicos de Tommen), modo claro u oscuro y la luz
 * según la hora del día. index.html aplica lo mismo antes de pintar para que no haya fogonazos.
 */
export type ThemePref = 'auto' | 'light' | 'dark'
export type MotionPref = 'auto' | 'full' | 'reduced'
export type Daypart = 'manana' | 'tarde' | 'atardecer' | 'noche'
export type Skin = 'atardecer' | 'acotar' | 'tommen' | 'navidad'

const KEY = 'libreria.theme'
const MOTION_KEY = 'libreria.motion'
const SKIN_KEY = 'libreria.skin'

/** Los temas: nombre, de qué va (claro y oscuro) para el selector de Ajustes. */
export const SKINS: { value: Skin; label: string; summary: string }[] = [
  { value: 'atardecer', label: 'Biblioteca al atardecer', summary: 'Papel crema y luz de lámpara; de noche, la lámpara encendida.' },
  { value: 'acotar', label: 'ACOTAR', summary: 'De día, la Corte Primavera; de noche, la Corte Noche.' },
  { value: 'tommen', label: 'Los chicos de Tommen', summary: 'De día, Tommen College; de noche, Ballylaggin bajo la lluvia.' },
  { value: 'navidad', label: 'Navidad', summary: 'De día, una mañana nevada; de noche, Nochebuena con luces.' },
]

/**
 * Color de la barra del navegador (meta theme-color): el papel de cada tema y modo en hexadecimal.
 * Se repite en index.html (script del principio) y en el manifiesto: si cambias un papel, cambia los tres.
 */
const BAR_COLOR: Record<Skin, { light: string; dark: string }> = {
  atardecer: { light: '#f6e9d5', dark: '#20160f' },
  acotar: { light: '#fbf1ee', dark: '#0b0e1c' },
  tommen: { light: '#f2f5f2', dark: '#121920' },
  navidad: { light: '#f7f5ee', dark: '#041a18' },
}

/** Las letras propias de cada tema solo se descargan si se usa ese tema. */
const SKIN_FONTS: Record<Skin, () => Promise<unknown>> = {
  atardecer: async () => undefined,
  acotar: () =>
    Promise.all([
      import('@fontsource/cormorant-garamond/500.css'),
      import('@fontsource/cormorant-garamond/600.css'),
      import('@fontsource/cormorant-garamond/500-italic.css'),
    ]),
  tommen: () => import('@fontsource-variable/oswald/index.css'),
  navidad: async () => undefined,
}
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

export function readSkin(): Skin {
  try {
    const v = localStorage.getItem(SKIN_KEY)
    return v === 'acotar' || v === 'tommen' || v === 'navidad' ? v : 'atardecer'
  } catch {
    return 'atardecer'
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
let skin: Skin = 'atardecer'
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
  const wanted = `${skin}/${theme}`
  if (`${root.dataset.skin ?? 'atardecer'}/${root.dataset.theme}` === wanted || pendingTheme === wanted) return
  pendingTheme = wanted
  void SKIN_FONTS[skin]().catch(() => undefined)
  const swap = () => {
    pendingTheme = null
    root.dataset.theme = theme
    // El tema de siempre no lleva atributo (igual que tras recargar).
    if (skin === 'atardecer') delete root.dataset.skin
    else root.dataset.skin = skin
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[skin][theme])
  }
  // El primer pintado ya lo hizo index.html; los cambios posteriores se funden como una lámpara que se enciende.
  if (root.dataset.theme) transition('theme', swap)
  else swap()
}

export function initTheme() {
  pref = readPref()
  motion = readMotionPref()
  skin = readSkin()
  // index.html ya puso el tema antes de pintar, así que apply() no hace nada: las letras se piden aquí.
  void SKIN_FONTS[skin]().catch(() => undefined)
  apply()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[skin][resolveTheme(pref)])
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

export function setSkin(next: Skin) {
  skin = next
  try {
    if (next === 'atardecer') localStorage.removeItem(SKIN_KEY)
    else localStorage.setItem(SKIN_KEY, next)
  } catch {
    /* sin almacenamiento: vale para esta visita */
  }
  apply()
  listeners.forEach((l) => l())
}

export function useSkin(): [Skin, (s: Skin) => void] {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => skin,
  )
  return [value, setSkin]
}
