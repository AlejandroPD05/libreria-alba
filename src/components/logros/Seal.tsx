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
