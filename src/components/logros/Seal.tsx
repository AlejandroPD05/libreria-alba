import { useId, type CSSProperties } from 'react'
import type { RewardKind } from '../../achievements'

/*
 * Los sellos del carné de lectora. Cada logro tiene su emblema, dibujado a trazo sobre una
 * cuadrícula de 24 y puesto en el centro de un sello redondo de borde festoneado. Conseguido, el
 * sello está estampado en tinta (torcido, con el borde algo irregular y el grano del papel
 * comiéndose la tinta); sin conseguir, es un relieve en seco con el anillo de progreso.
 * La tinta depende de lo que regala: objetos en rojo, marcapáginas en azul, acabados en verde.
 */

interface Emblem {
  /** Trazos. */
  d: string
  /** Partes rellenas (puntos, estrellitas). */
  fill?: string
}

const EMBLEMS: Record<string, Emblem> = {
  // Un libro abierto y un destello: la primera lectura.
  'primera-pagina': {
    d: 'M12 8.5C10 7 7 6.5 3.5 7v11c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V7C17 6.5 14 7 12 8.5zM12 8.5v11M5.8 10.4c1.6-.2 3.2 0 4.4.5M5.8 13.4c1.6-.2 3.2 0 4.4.5M18 2v3M16.5 3.5h3',
  },
  // Un libro cerrado con su cinta y una floritura: «Fin».
  fin: {
    d: 'M6 3.5h11.5V19H7.5A1.5 1.5 0 0 1 6 17.5zM6 17.5A1.5 1.5 0 0 1 7.5 16h10M13 19v3.2l1.25-1 1.25 1V19M9.2 9.8c1-1.2 2.1-1.2 3.1 0s2.1 1.2 3.1 0',
  },
  // Cinco lomos en la balda, uno inclinado.
  cinco: {
    d: 'M3 20.5h18M5 20.5V9h2.6v11.5M7.6 20.5V6.5h2.6v14M10.2 20.5V10h2.2v10.5M12.4 20.5V5.5H15v15M15.6 20.5l2.2-11.2 2.5.5-2.1 10.7M5 11.5h2.6M12.4 8h2.6',
  },
  // Una pila de libros con uno de pie encima.
  diez: {
    d: 'M4 20.5h15v-3.2H4zM5.5 17.3H19v-3.2H5.5zM3.5 14.1H18v-3.2H3.5zM7 10.9V5.2h3v5.7M14.5 18.9h3M15.5 12.5h1',
  },
  // Una librería entera.
  veinticinco: {
    d: 'M4 2.5h16v19H4zM4 9h16M4 15.5h16M6.5 9V4.5M8.5 9V5M10.5 9V4.5M13.5 9l1.6-4M6.5 15.5v-4M8.5 15.5V11M11 15.5V12M13 15.5v-4M16 15.5V12M7 21.5v-4M9 21.5V18M15 21.5v-4M17 21.5V17',
  },
  // La vela de la racha.
  'racha-7': {
    d: 'M9.5 10.5h5V20h-5zM12 3c1.7 2 1.7 3.8 0 5.2-1.7-1.4-1.7-3.2 0-5.2zM6.5 20h11M12 8.2v2.3M6.3 5.6l1.3 1M17.7 5.6l-1.3 1',
  },
  // Un mes tachado en el calendario.
  'racha-30': {
    d: 'M4 6h16v14.5H4zM4 10.5h16M8 3.5V8M16 3.5V8M8.8 15.3l2.2 2.2 4.4-4.4',
  },
  // Hojas escritas, una sobre otra.
  'mil-paginas': {
    d: 'M7 3.5h8l4 4v13H7zM15 3.5v4h4M10 11.5h6M10 14.5h6M10 17.5h4M4.5 6.5v16h11',
  },
  // Una montaña de páginas con su bandera.
  'diez-mil': {
    d: 'M2.5 20.5 9 9.5l3.6 5.4 2.4-3.4 6.5 9zM9 9.5v-6l4.5 1.6L9 6.7M7 13l2 1.2 1.8-1.2',
  },
  // Un sol entero: todo un día leyendo.
  maraton: {
    d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8',
  },
  // Luna creciente y estrellas.
  noctambula: {
    d: 'M18 15.6A7.5 7.5 0 0 1 7.9 5.5a7.5 7.5 0 1 0 10.1 10.1z',
    fill: 'M17 2.8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7zM20.6 8.6l.45 1 1 .45-1 .45-.45 1-.45-1-1-.45 1-.45z',
  },
  // Un tomo muy gordo, con el canto de las páginas.
  ladrillo: {
    d: 'M4 8.5h11v12H4zM4 8.5l4-4h11l-4 4M15 8.5l4-4v12l-4 4M5.3 7.2h11M6.7 5.8h11M7 12.5h5M7 15h3.5',
  },
  // Volver a empezar.
  'otra-vez': {
    d: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v3.5H16M12 10.2c-1-.7-2.3-.9-3.6-.7v4.8c1.3-.2 2.6 0 3.6.7 1-.7 2.3-.9 3.6-.7V9.5c-1.3-.2-2.6 0-3.6.7zM12 10.2V15',
  },
  // Comillas de cita.
  citas: {
    d: 'M4.8 15.6c-.2-3.6 1.3-6.4 4.3-7.8M13.8 15.6c-.2-3.6 1.3-6.4 4.3-7.8',
    fill: 'M7 13.4a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM16 13.4a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z',
  },
  // Rosa de los vientos.
  exploradora: {
    d: 'M12 2.5l2.2 7.3 7.3 2.2-7.3 2.2-2.2 7.3-2.2-7.3L2.5 12l7.3-2.2zM6 6l1.4 1.4M18 6l-1.4 1.4M6 18l1.4-1.4M18 18l-1.4-1.4',
    fill: 'M12 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z',
  },
  // Una copa: reto cumplido.
  reto: {
    d: 'M8 3.5h8V9a4 4 0 0 1-8 0zM8 5.5H5.5a2.6 2.6 0 0 0 2.9 3.9M16 5.5h2.5a2.6 2.6 0 0 1-2.9 3.9M12 13v3.5M9 16.5h6l.8 3.5H8.2zM7 20.5h10',
  },
  // El plumín de la crítica.
  critica: {
    d: 'M12 21.5 6.5 12 9 4.5h6l2.5 7.5zM12 13.8v7.7M9 4.5V2.5h6v2',
    fill: 'M12 11.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z',
  },
  // Una estrella grande y dos pequeñas.
  favoritos: {
    d: 'M12 4.2l2 5.65 6 .15-4.77 3.65 1.71 5.75L12 16l-4.94 3.4 1.71-5.75L4 10l6-.15z',
    fill: 'M19.5 2.2l.45 1.05 1.05.45-1.05.45-.45 1.05-.45-1.05L18 3.7l1.05-.45zM4.5 2.2l.45 1.05 1.05.45-1.05.45-.45 1.05-.45-1.05L3 3.7l1.05-.45z',
  },
  // Un cronómetro.
  'diez-horas': {
    d: 'M12 5.5a7.75 7.75 0 1 0 0 15.5 7.75 7.75 0 0 0 0-15.5zM12 9v4.25l2.8 1.8M10 2.5h4M12 2.5v3M18.2 6.2l1.3-1.3',
  },
  // El sillón de leer.
  'cincuenta-horas': {
    d: 'M6 10.8V7.5A2.5 2.5 0 0 1 8.5 5h7A2.5 2.5 0 0 1 18 7.5v3.3M3.5 12.5a1.75 1.75 0 0 1 3.5 0V15h10v-2.5a1.75 1.75 0 0 1 3.5 0V18h-17zM6 18v2.5M18 18v2.5',
  },
  // Una taza humeante: dos horas sin levantarse.
  'sin-parar': {
    d: 'M4.5 10.5h12v4.7a4.5 4.5 0 0 1-4.5 4.5H9a4.5 4.5 0 0 1-4.5-4.5zM16.5 12.2h1.3a2.3 2.3 0 0 1 0 4.6h-1.7M3.5 21.8h14M8 8c-1.1-1.4 1.1-2.3 0-4M12.7 8c-1.1-1.4 1.1-2.3 0-4',
  },
  // El sol asomando por el horizonte.
  madrugadora: {
    d: 'M2.5 17.5h19M6.3 17.5a5.7 5.7 0 0 1 11.4 0M12 4.5V8M4.6 8.2l2.1 2.1M19.4 8.2l-2.1 2.1M2.2 13.5h2.1M19.7 13.5h2.1M6 20.7h12',
  },
  // Una galleta con su mordisco.
  bocado: {
    d: 'M20.5 12.2a8.5 8.5 0 1 1-8.2-8.7c-.3 1.8.7 3.3 2.5 3.4.1 2 1.5 3.2 3.3 2.7.2 1.4 1.2 2.4 2.4 2.6z',
    fill: 'M8.5 7.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM7.8 13.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM12.7 10.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM13.2 15.7a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z',
  },
  // Una hamaca entre dos postes.
  finde: {
    d: 'M4 3.5V21M20 3.5V21M2.3 21h3.4M18.3 21h3.4M4 8c2 9 14 9 16 0M4 8c3.5 5 12.5 5 16 0M8.7 11.3l-.7 2.3M12 11.8v3M15.3 11.3l.7 2.3',
  },
  // Tres libros en el podio, bajo una estrella.
  'tres-mes': {
    d: 'M3.5 20.5h17M5 20.5v-9h4v9M10 20.5v-12h4v12M15 20.5v-9h4v9M5 14h4M10 11h4M15 14h4',
    fill: 'M12 1.8l.85 1.95 2.1.2-1.6 1.4.48 2.05L12 6.3l-1.83 1.1.48-2.05-1.6-1.4 2.1-.2z',
  },
  // Un rayo, con sus líneas de velocidad.
  'de-un-tiron': {
    d: 'M13.8 2.5 6.5 13.2h4.8l-1.3 8.3 7.5-11h-5zM2.5 7h4M2.5 10.5h2.3M18.8 14h2.7M17 17.5h4.5',
  },
  // Una pluma que firma.
  'mismo-autor': {
    d: 'M20.5 3C13.5 3.3 9 8 7.8 15c6-.5 11.2-4.8 12.7-12zM16.5 7.2 5.5 18.5M3 21.3c1.8-1.5 3.3.6 5.2 0s2.9-1.6 4.8 0 3.6.2 5.5-.5',
  },
  // Dos bocadillos que conversan.
  'diez-autores': {
    d: 'M3 4h12v8.5H8.5l-3 3v-3H3zM18 8.5h3v8.5h-2.5v3l-3-3H10v-1.5M6 7h6M6 9.5h4',
  },
  // Una carta lacrada.
  resenas: {
    d: 'M3 5.5h18v13.5H3zM3 6l9 7.5L21 6M3 18.5l6-6.5M21 18.5 15 12',
    fill: 'M12 11.4a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2z',
  },
  // Una hoja con la esquina doblada y un corazón.
  'notas-favoritas': {
    d: 'M4.5 3h15v13.5L15 21H4.5zM19.5 16.5H15V21',
    fill: 'M12 14.8c-2.9-1.9-4.4-3.3-4.4-5.1a2.3 2.3 0 0 1 4.4-1 2.3 2.3 0 0 1 4.4 1c0 1.8-1.5 3.2-4.4 5.1z',
  },
  // Un cuaderno de anillas.
  cuaderno: {
    d: 'M6.5 3h12.5v18H6.5zM4.3 6.5h4M4.3 10.2h4M4.3 13.8h4M4.3 17.5h4M11 7.5h5M11 10.7h5M11 13.9h3',
  },
  // Baldas con sus cosas.
  estanterias: {
    d: 'M3 10.5h18M3 19.5h18M5 10.5v2.2M19 10.5v2.2M5 19.5v2M19 19.5v2M5.5 10.5V5h2.2v5.5M7.7 10.5V3.5h2.2v7M12 10.5l1.5-5.5 2 .55-1.4 4.95M7 19.5c-1.3-2.7 4.3-2.7 3 0M8.5 17.4V15M14 19.5v-5h2v5M16 19.5v-4.2h2v4.2',
  },
  // Una casa llena de libros.
  coleccion: {
    d: 'M2.8 11.2 12 3l9.2 8.2M5 9.5v11h14v-11M8 20.5v-7h2.2v7M10.2 20.5v-8.5h2.2v8.5M13.8 20.5l1.5-7 2 .45-1.4 6.55',
  },
  // La rueda del año, con sus doce meses y una hoja.
  'doce-meses': {
    d: 'M12 17.2c-3.7-1.5-4.7-5.5-3.7-9.7 4.2.3 7.2 2.7 6.7 6.7-.2 1.5-1.2 2.6-3 3zM12 17.2c0-2.7-.7-5-2-7',
    fill: 'M10.9 3a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM15.4 4.2a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM18.7 7.5a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM19.9 12a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM18.7 16.5a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM15.4 19.8a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM10.9 21a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM6.4 19.8a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM3.1 16.5a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM1.9 12a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM3.1 7.5a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0zM6.4 4.2a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0z',
  },
  // Una tarta con su vela.
  aniversario: {
    d: 'M3.5 20.5h17M5 20.5v-6.7h14v6.7M5 16.3c1.17 1.4 2.33 1.4 3.5 0s2.33-1.4 3.5 0 2.33 1.4 3.5 0 2.33-1.4 3.5 0M7.5 13.8v-3.5h9v3.5M12 10.3V7.2M12 3c1.2 1.4 1.2 2.5 0 3.2-1.2-.7-1.2-1.8 0-3.2z',
  },
  // Una escalera contra la librería.
  cincuenta: {
    d: 'M3 2.5h10v19H3zM3 8.8h10M3 15.2h10M5.3 8.8V5M7.5 8.8V4.5M10 8.8V5.5M5.3 15.2v-3.7M8 15.2V11M10.5 15.2v-3.5M5.5 21.5V18M8 21.5v-4M14.5 21.5 18 3.5M18.5 21.5l3-17M15.4 17l3.8.3M16.3 12.5l3.7.3M17.2 8l3.6.3',
  },
  // Un reloj de bolsillo.
  'cien-horas': {
    d: 'M12 7.5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 10.5v4.2l2.7 1.7M10.7 5.5h2.6v2h-2.6zM12 1.8a1.85 1.85 0 1 0 0 3.7 1.85 1.85 0 0 0 0-3.7M7 14.5h.7M16.3 14.5h.7M12 18.8v.7',
  },
  // Un globo aerostático: muy lejos, página a página.
  'veinticinco-mil': {
    d: 'M12 2a6.8 6.8 0 0 0-6.8 6.8c0 3.5 3 5.5 4.6 8.2h4.4c1.6-2.7 4.6-4.7 4.6-8.2A6.8 6.8 0 0 0 12 2zM12 2c-2.2 1.7-3.2 4.2-3.2 6.8S9.7 14.5 10.8 17M12 2c2.2 1.7 3.2 4.2 3.2 6.8S14.3 14.5 13.2 17M10.2 17v1.7M13.8 17v1.7M9.7 18.7h4.6v3H9.7z',
  },
  // Una llama que no se apaga.
  'racha-100': {
    d: 'M12.5 2c.2 3.7 5.7 6 5.7 11.7a6.2 6.2 0 0 1-12.4 0c0-2.7 1.3-4.4 2.7-5.5 0 1.7.5 2.8 1.5 3.5C9.7 8.2 10.4 4.5 12.5 2zM12 20c-1.8 0-2.9-1.2-2.9-2.7 0-1.9 1.9-2.6 2.9-4.5 1 1.9 2.9 2.6 2.9 4.5 0 1.5-1.1 2.7-2.9 2.7z',
  },
  // Un libro coronado de laurel.
  cien: {
    d: 'M11 21.3C6 21 2.8 17.5 2.8 12.7c0-3.3 1.4-6.2 3.9-8.2M13 21.3c5-.3 8.2-3.8 8.2-8.6 0-3.3-1.4-6.2-3.9-8.2M3 10.5l2.7 1.2M4.3 7.2l2.4 1.6M3.2 14.8l2.8-.3M5 18.2l2.3-1.5M21 10.5l-2.7 1.2M19.7 7.2l-2.4 1.6M20.8 14.8l-2.8-.3M19 18.2l-2.3-1.5M12 9.8c-1-.8-2.4-1-3.7-.8v5.5c1.3-.2 2.7 0 3.7.8 1-.8 2.4-1 3.7-.8V9c-1.3-.2-2.7 0-3.7.8zM12 9.8v5.5',
  },
}

/** Borde festoneado de `n` ondas alrededor del centro (50, 50). */
function scallop(n: number, r: number, bump: number, c = 50) {
  const pt = (a: number, rr: number) => `${(c + rr * Math.cos(a)).toFixed(2)} ${(c + rr * Math.sin(a)).toFixed(2)}`
  const step = (Math.PI * 2) / n
  let d = `M${pt(-Math.PI / 2, r)}`
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * step
    d += `Q${pt(a + step / 2, r + bump * 2)} ${pt(a + step, r)}`
  }
  return `${d}Z`
}
const EDGE = scallop(22, 44, 3.4)
const MARK_EDGE = scallop(12, 9.2, 1.4, 12)

const hash = (s: string) => {
  let h = 0
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0
  return Math.abs(h)
}

/** Inclinación fija de cada sello, como estampado a mano: entre −8 y 8 grados, nunca recto. */
export const sealTilt = (id: string) => {
  const t = ((hash(id) % 13) - 6) * 1.35
  return t === 0 ? -3 : t
}

/**
 * Un sello del carné. `count` sustituye el emblema por una cifra (el resumen del carné).
 * Es decorativo: el texto que lo acompaña ya dice qué es y si está conseguido.
 */
export function Seal({
  id,
  done,
  ink,
  size = 88,
  progress = 0,
  count,
}: {
  id: string
  done: boolean
  ink: RewardKind
  size?: number
  /** 0 a 1: el anillo de progreso de un sello sin conseguir. */
  progress?: number
  count?: number
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const rough = `seal-rough-${uid}`
  const emblem = EMBLEMS[id]
  const h = hash(id)
  // Dónde apretó más el tampón: la tinta se aclara un poco hacia el lado contrario.
  const style = { '--tilt': `${sealTilt(id)}deg`, '--seal-size': `${size}px`, '--press': `${28 + (h % 44)}% ${24 + ((h >> 4) % 48)}%` } as CSSProperties
  return (
    <span className={`seal ${done ? 'is-done' : 'is-locked'}`} data-ink={ink} style={style} aria-hidden="true">
      <svg viewBox="0 0 100 100" width="100%" height="100%" className="seal__art" focusable="false">
        {done && (
          <defs>
            {/* El caucho no deja un trazo perfecto: el borde tiembla un poco. */}
            <filter id={rough} x="-6%" y="-6%" width="112%" height="112%">
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={h % 97} />
              <feDisplacementMap in="SourceGraphic" scale="1.7" />
            </filter>
          </defs>
        )}
        <g filter={done ? `url(#${rough})` : undefined} fill="none" stroke="currentColor">
          <path d={EDGE} strokeWidth={2.4} strokeLinejoin="round" />
          <circle cx={50} cy={50} r={39.4} strokeWidth={1.2} />
          <circle cx={50} cy={50} r={36.6} strokeWidth={1.8} strokeDasharray="0 4.1" strokeLinecap="round" />
          <circle cx={50} cy={50} r={33.6} strokeWidth={2.2} />
          {count !== undefined ? (
            <text x={50} y={52} className="seal__count" textAnchor="middle" dominantBaseline="central" fill="currentColor" stroke="none">
              {count}
            </text>
          ) : (
            emblem && (
              <g transform="translate(26 26) scale(2)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                <path d={emblem.d} />
                {emblem.fill && <path d={emblem.fill} fill="currentColor" stroke="none" />}
              </g>
            )
          )}
        </g>
        {!done && progress > 0 && (
          <circle
            className="seal__progress"
            cx={50}
            cy={50}
            r={46}
            pathLength={100}
            strokeDasharray={`${Math.max(1.5, progress * 100)} 100`}
            transform="rotate(-90 50 50)"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        )}
      </svg>
    </span>
  )
}

/** Un sellito para los enlaces al carné (Inicio, Estadísticas). */
export function SealMark({ size = 20 }: { size?: number }) {
  return (
    <svg className="seal-mark" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" aria-hidden="true" focusable="false">
      <path d={MARK_EDGE} strokeWidth={1.4} strokeLinejoin="round" />
      <circle cx={12} cy={12} r={5.6} strokeWidth={1.2} />
      <path d="M12 9.2l.8 1.8 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z" fill="currentColor" stroke="none" />
    </svg>
  )
}
