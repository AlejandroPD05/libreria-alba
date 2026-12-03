import { useId, type ReactNode } from 'react'

/**
 * Dibujo de un objeto de decoración (ids de REWARDS con kind 'objeto' en src/achievements.ts).
 * Lo usan las estanterías y el carné de lectora.
 *
 * Todos comparten lienzo (64 × 64, apoyados en la línea de abajo para posarse en la balda), trazo
 * y luz: viene de arriba a la izquierda, con una sombra en el lado derecho y un brillo en el izquierdo.
 * Los colores salen de la paleta `--dc-*` de src/styles/decor.css. Bloqueado, todo se pinta con
 * `currentColor` y el dibujo entero se aclara: queda una silueta suave del color del texto.
 */
export function DecorArt({ id, size, locked = false }: { id: string; size?: number; locked?: boolean }) {
  const uid = useId().replace(/[^\w-]/g, '')
  const draw = ART[id]
  const ground = GROUND[id]
  const t: Tone = (name) => (locked ? 'currentColor' : `var(--dc-${name})`)
  return (
    <span
      className={`decor-art decor-art--${id}${locked ? ' is-locked' : ''}`}
      style={size ? ({ '--decor-size': `${size}px` } as React.CSSProperties) : undefined}
      aria-hidden="true"
    >
      {draw && (
        <svg viewBox="0 -1 64 64" width="100%" height="100%" focusable="false">
          {!locked && ground && <ellipse className="decor-ground" cx={ground.cx ?? 32} cy={62.3} rx={ground.rx} ry={1.7} fill="var(--dc-shadow)" />}
          {/* El objeto, en un grupo propio para poder posarlo en la balda sin mover su sombra. */}
          <g className="decor-body">{draw({ t, locked, uid })}</g>
        </svg>
      )}
    </span>
  )
}

type Tone = (name: string) => string
interface Ctx {
  t: Tone
  locked: boolean
  uid: string
}

/** Trazo común de los contornos. */
const line = (c: Ctx, width = 1.1) => ({ stroke: c.t('line'), strokeWidth: width, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const })
/** Trazo sin relleno (brillos, vetas, rayas). */
const stroke = (c: Ctx, name: string, width = 1) => ({ fill: 'none', stroke: c.t(name), strokeWidth: width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const })

/** La sombra de contacto en la balda, a la medida de cada objeto (no forma parte de la silueta). */
const GROUND: Record<string, { rx: number; cx?: number }> = {
  vela: { rx: 16 },
  globo: { rx: 13 },
  taza: { rx: 18 },
  'reloj-arena': { rx: 15 },
  buho: { rx: 17 },
  sujetalibros: { rx: 29 },
  tintero: { rx: 18, cx: 31 },
  farolillo: { rx: 13 },
  planta: { rx: 12 },
  gato: { rx: 27 },
}

// ---------------------------------------------------------------- Vela en su palmatoria

function Vela(c: Ctx) {
  return (
    <>
      {!c.locked && (
        <g className="decor-glow">
          <circle cx="32" cy="17.5" r="11" fill={c.t('glow')} />
          <circle cx="32" cy="18" r="6.5" fill={c.t('glow')} />
        </g>
      )}
      {/* Asa */}
      <path d="M45.5 56.4 C51.6 53.2 54.6 59.2 49 60.4" {...stroke(c, 'line', 3.8)} />
      <path d="M45.5 56.4 C51.6 53.2 54.6 59.2 49 60.4" {...stroke(c, 'brass', 2)} />
      {/* Platillo */}
      <path d="M15.5 58.2 C21 55.6 43 55.6 48.5 58.2 C48 60.6 42 62 32 62 C22 62 16 60.6 15.5 58.2Z" fill={c.t('brass')} {...line(c)} />
      <path d="M18.4 58.2 C24 56.7 40 56.7 45.6 58.2 C40 59.3 24 59.3 18.4 58.2Z" fill={c.t('brass-hi')} />
      <path d="M40 61.6 C44 61.1 47.2 60.2 48.2 58.8 C47.8 60.8 44.6 61.6 40 61.9Z" fill={c.t('shade')} />
      {/* Cazoleta */}
      <path d="M25.8 58.4 L26.4 52.6 C29 51.6 35 51.6 37.6 52.6 L38.2 58.4 C35 59.2 29 59.2 25.8 58.4Z" fill={c.t('brass')} {...line(c)} />
      <path d="M34.6 52 C36 52.1 37 52.3 37.6 52.6 L38.2 58.4 C37 58.7 35.8 58.9 34.6 59Z" fill={c.t('shade')} />
      <path d="M27.8 53.6 L27.5 57.4" {...stroke(c, 'brass-hi', 1)} />
      {/* La vela, con la cera derretida por arriba */}
      <path d="M27.6 52.8 V25.6 C29 24.6 35 24.6 36.4 25.6 V52.8 C34 53.4 30 53.4 27.6 52.8Z" fill={c.t('wax')} {...line(c)} />
      <path d="M33.8 25 C35 25.1 35.9 25.3 36.4 25.6 V52.8 C35.6 53 34.7 53.1 33.8 53.2Z" fill={c.t('wax-lo')} />
      <path
        d="M27.6 25.6 C29 24.6 35 24.6 36.4 25.6 V27.4 C35.6 28 35.2 27 34.6 27.6 C34.1 30.2 32.9 30.4 32.6 28.4 C32 27.6 31 28.2 30.5 28.6 C30.1 32.6 28.4 32.6 28.3 29.2 C28.2 28 27.8 28.2 27.6 28.2Z"
        fill={c.t('wax-hi')}
        {...line(c, 0.6)}
      />
      <ellipse cx="32" cy="25.7" rx="4.2" ry="0.8" fill={c.t('wax-lo')} />
      <path d="M29.3 34 V50.4" {...stroke(c, 'light', 1.2)} />
      {/* Pabilo y llama */}
      <path d="M32 25.4 V22.4" {...stroke(c, 'line', 1)} />
      <g className="decor-flame">
        <path d="M32 11.5 C35 15.4 35.6 18.6 34.3 20.9 C33.5 22.4 30.5 22.4 29.7 20.9 C28.4 18.6 29 15.4 32 11.5Z" fill={c.t('flame')} />
        <path d="M32 16.2 C33.3 17.9 33.6 19.5 32.9 20.6 C32.5 21.3 31.5 21.3 31.1 20.6 C30.4 19.5 30.7 17.9 32 16.2Z" fill={c.t('flame-core')} />
      </g>
    </>
  )
}

// ---------------------------------------------------------------- Globo terráqueo antiguo

function Globo(c: Ctx) {
  const clip = `${c.uid}-globo`
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <circle cx="32" cy="30" r="17" />
        </clipPath>
      </defs>
      {/* Pie torneado */}
      <path d="M21.5 61.8 C21.8 60 23 58.4 24.5 57.6 C29 56.6 35 56.6 39.5 57.6 C41 58.4 42.2 60 42.5 61.8 C36 62.6 28 62.6 21.5 61.8Z" fill={c.t('wood')} {...line(c)} />
      <path d="M24.5 57.6 C29 56.6 35 56.6 39.5 57.6 C35 58.6 29 58.6 24.5 57.6Z" fill={c.t('wood-hi')} />
      <path d="M36.4 58.4 C38.6 58.3 40.2 58.7 40.8 59.5 C41.6 60.3 42.2 61 42.5 61.8 C40.5 62 38.4 62.2 36.4 62.3Z" fill={c.t('shade')} />
      <path d="M30.2 57.4 L30.8 50.5 H33.2 L33.8 57.4Z" fill={c.t('wood')} {...line(c)} />
      <circle cx="32" cy="50.2" r="2.4" fill={c.t('wood-hi')} {...line(c)} />
      {/* Meridiano de latón y la esfera, inclinados */}
      <g transform="rotate(-20 32 30)">
        <circle cx="32" cy="30" r="19.6" {...stroke(c, 'line', 3.8)} />
        <circle cx="32" cy="30" r="19.6" {...stroke(c, 'brass', 2.1)} />
        <circle cx="32" cy="30" r="17" fill={c.t('sea')} />
        <g clipPath={`url(#${clip})`}>
          <g fill={c.t('land')} stroke={c.t('land-lo')} strokeWidth="0.6" strokeLinejoin="round">
            <path d="M19 19 C22 15.5 28 16 29.5 19.5 C30.8 22.6 27 24 27.6 27.4 C28.2 30.6 25 33.5 22.5 31.6 C20 29.6 21 26.4 18.6 24.6 C17 23.4 17.6 20.6 19 19Z" />
            <path d="M35 28.5 C38.6 26.4 44 27.8 45.2 32 C46.3 36 43 40.6 39.6 40 C37 39.5 37.6 36.8 35.6 35.6 C33.4 34.3 33 30 35 28.5Z" />
            <path d="M36.5 15.5 C39 14.4 42.6 16 42.2 18.6 C41.9 20.6 38.6 20.6 37.4 19.4 C36.2 18.2 35.4 16.2 36.5 15.5Z" />
            <path d="M24 40 C26 39 29 40.4 28.6 42.4 C28.2 44 25.4 44 24.2 42.8 C23.4 42 23.2 40.6 24 40Z" />
          </g>
          <ellipse cx="32" cy="30" rx="17" ry="4.6" {...stroke(c, 'light', 0.8)} />
          <path d="M32 13 V47" {...stroke(c, 'light', 0.6)} />
        </g>
        <circle cx="32" cy="10.4" r="1.7" fill={c.t('brass-hi')} {...line(c, 0.8)} />
        <circle cx="32" cy="49.6" r="1.7" fill={c.t('brass-hi')} {...line(c, 0.8)} />
      </g>
      {/* La luz no gira con la esfera */}
      <path d="M32 13 A17 17 0 0 1 32 47 A9 17 0 0 0 32 13Z" fill={c.t('shade')} clipPath={`url(#${clip})`} />
      <circle cx="32" cy="30" r="17" fill="none" {...line(c)} />
      <ellipse cx="25.4" cy="21.6" rx="4.2" ry="2.3" transform="rotate(-38 25.4 21.6)" fill={c.t('light')} />
    </>
  )
}

// ---------------------------------------------------------------- Taza de té con su plato

function Taza(c: Ctx) {
  const scallops = 'M19.4 45.2' + ' q1.575 1.8 3.15 0'.repeat(8)
  return (
    <>
      {!c.locked && (
        <g {...stroke(c, 'light', 1.2)}>
          <path d="M28.5 37.4 C26.5 34.4 30.5 32.4 28.5 29.4 C27.6 28 28.3 26.6 28.9 25.8" />
          <path d="M35.2 37 C33.2 34 37.2 32 35.2 29 C34.4 27.8 34.9 26.8 35.4 26.2" />
        </g>
      )}
      {/* Plato */}
      <path d="M13.5 58.6 C17 55.8 47 55.8 50.5 58.6 C50 61 43 62.2 32 62.2 C21 62.2 14 61 13.5 58.6Z" fill={c.t('china')} {...line(c)} />
      <ellipse cx="32" cy="58.3" rx="12.6" ry="1.5" fill={c.t('china-lo')} />
      <path d="M40 61.8 C45.5 61.4 49.4 60.4 50.3 59 C50 61 46 61.9 40 62.1Z" fill={c.t('shade')} />
      {/* Asa */}
      <path d="M44.2 43.6 C51.4 42.2 52.4 49.8 45.4 51.6" {...stroke(c, 'line', 4.4)} />
      <path d="M44.2 43.6 C51.4 42.2 52.4 49.8 45.4 51.6" {...stroke(c, 'china', 2.6)} />
      {/* Taza */}
      <path d="M18.6 41 H45.4 C45.4 50.5 40.5 57.4 32 57.6 C23.5 57.4 18.6 50.5 18.6 41Z" fill={c.t('china')} {...line(c)} />
      <path d={scallops} {...stroke(c, 'china-blue', 1)} />
      <circle cx="32" cy="50.6" r="1.5" fill={c.t('china-blue')} />
      <circle cx="29.3" cy="51.8" r="1" fill={c.t('china-blue')} />
      <circle cx="34.7" cy="51.8" r="1" fill={c.t('china-blue')} />
      <path d="M38.6 41 H45.4 C45.4 50.5 40.5 57.4 32 57.6 C37 55.8 39.4 49 38.6 41Z" fill={c.t('shade')} />
      <path d="M21.8 44.2 C22 48.6 23.4 52 25.6 54" {...stroke(c, 'light', 1.3)} />
      {/* Borde y té */}
      <ellipse cx="32" cy="41" rx="13.4" ry="2.8" fill={c.t('china-lo')} {...line(c)} />
      <ellipse cx="32" cy="41.5" rx="11.4" ry="1.9" fill={c.t('tea')} />
    </>
  )
}

// ---------------------------------------------------------------- Reloj de arena de madera

function RelojArena(c: Ctx) {
  const post = (x: number) => (
    <g key={x}>
      <path d={`M${x - 1.2} 18.4 H${x + 1.2} V56.8 H${x - 1.2}Z`} fill={c.t('wood-lo')} {...line(c, 0.9)} />
      <ellipse cx={x} cy="24.2" rx="1.8" ry="1.2" fill={c.t('wood')} {...line(c, 0.8)} />
      <ellipse cx={x} cy="37.6" rx="2.1" ry="1.7" fill={c.t('wood-hi')} {...line(c, 0.8)} />
      <ellipse cx={x} cy="51" rx="1.8" ry="1.2" fill={c.t('wood')} {...line(c, 0.8)} />
    </g>
  )
  return (
    <>
      {/* Cristal, arena que cae y montoncito abajo */}
      <path
        d="M24.2 18.6 H39.8 C39.8 27.5 34.4 32.6 33.2 37.6 C34.4 42.6 39.8 47.7 39.8 56.6 H24.2 C24.2 47.7 29.6 42.6 30.8 37.6 C29.6 32.6 24.2 27.5 24.2 18.6Z"
        fill={c.t('glass')}
        stroke={c.t('glass-edge')}
        strokeWidth="1"
      />
      <path d="M26.4 25.5 H37.6 C36.6 30 33.6 33 32.5 37 H31.5 C30.4 33 27.4 30 26.4 25.5Z" fill={c.t('sand')} />
      <ellipse cx="32" cy="25.5" rx="5.6" ry="0.8" fill={c.t('sand-hi')} />
      <path d="M32 37 V51" {...stroke(c, 'sand', 0.9)} />
      <path d="M24.8 56.6 C25.3 52.6 28.6 49.8 32 49.4 C35.4 49.8 38.7 52.6 39.2 56.6Z" fill={c.t('sand')} />
      <path d="M32 49.4 C35.4 49.8 38.7 52.6 39.2 56.6 H34.2 C34.4 53.4 33.6 51 32 49.4Z" fill={c.t('sand-lo')} />
      <path d="M26.6 21 C26.8 25 28.2 28.4 29.8 31" {...stroke(c, 'light', 1.2)} />
      <path d="M26.8 54.4 C27 50.5 28.4 47 30 44.6" {...stroke(c, 'light', 1)} />
      {/* Columnas torneadas y las dos tapas */}
      {post(22)}
      {post(42)}
      <rect x="18.6" y="14.2" width="26.8" height="4.6" rx="1.3" fill={c.t('wood')} {...line(c)} />
      <path d="M20.2 15.6 H43.6" {...stroke(c, 'wood-hi', 1)} />
      <rect x="18.6" y="56.6" width="26.8" height="5.4" rx="1.3" fill={c.t('wood')} {...line(c)} />
      <path d="M20.2 58 H43.6" {...stroke(c, 'wood-hi', 1)} />
      <path d="M38.6 15 H44 C44.6 15 45 15.5 45 16.2 V17.6 C45 18.2 44.6 18.4 44 18.4 H38.6Z" fill={c.t('shade')} />
      <path d="M38.6 57.4 H44 C44.6 57.4 45 57.9 45 58.6 V60.6 C45 61.2 44.6 61.6 44 61.6 H38.6Z" fill={c.t('shade')} />
    </>
  )
}

// ---------------------------------------------------------------- Búho sobre un libro

function Buho(c: Ctx) {
  const chevrons: [number, number][] = [
    [29, 44.2],
    [35, 44.2],
    [32, 47.2],
    [28.6, 50.2],
    [35.4, 50.2],
    [32, 52.8],
  ]
  return (
    <>
      {/* El libro en el que se posa */}
      <path d="M16.5 55 H47.5 V62 H16.5Z" fill={c.t('book-a')} {...line(c)} />
      <path d="M18.6 56.4 H47.5 V60.6 H18.6Z" fill={c.t('wax')} />
      <path d="M19.6 57.8 H46.6 M19.6 59.2 H46.6" {...stroke(c, 'wax-lo', 0.6)} />
      <path d="M41 55 H47.5 V62 H41Z" fill={c.t('shade')} />
      {/* Penachos, cuerpo y alas */}
      <path d="M23.6 26.4 L21.4 18.6 L28.4 23.2Z" fill={c.t('owl-lo')} {...line(c)} />
      <path d="M40.4 26.4 L42.6 18.6 L35.6 23.2Z" fill={c.t('owl-lo')} {...line(c)} />
      <path d="M32 21.8 C41.8 21.8 45.2 31.4 44.8 40.6 C44.4 48.6 39.4 55.2 32 55.2 C24.6 55.2 19.6 48.6 19.2 40.6 C18.8 31.4 22.2 21.8 32 21.8Z" fill={c.t('owl')} {...line(c)} />
      <path d="M32 39 C37.6 39 40.4 44 39.8 48.6 C39.2 52.6 36 54.6 32 54.6 C28 54.6 24.8 52.6 24.2 48.6 C23.6 44 26.4 39 32 39Z" fill={c.t('owl-face')} />
      <g {...stroke(c, 'owl-lo', 0.9)}>
        {chevrons.map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x - 1.2} ${y - 0.6} L${x} ${y + 0.6} L${x + 1.2} ${y - 0.6}`} />
        ))}
      </g>
      <path d="M20.2 36 C17.8 44 20.4 52 26.6 54.8 C24.2 49 23.4 42.4 25 36.6 C23.4 35.6 21.6 35.4 20.2 36Z" fill={c.t('owl-lo')} {...line(c)} />
      <path d="M43.8 36 C46.2 44 43.6 52 37.4 54.8 C39.8 49 40.6 42.4 39 36.6 C40.6 35.6 42.4 35.4 43.8 36Z" fill={c.t('owl-lo')} {...line(c)} />
      <path d="M21.8 41.6 C22.4 45.6 23.4 48.8 25 51.4 M42.2 41.6 C41.6 45.6 40.6 48.8 39 51.4" {...stroke(c, 'owl', 0.8)} />
      <path d="M38.6 23.6 C43 26.4 45.2 33.4 44.8 40.6 C44.4 48.6 39.4 55.2 32 55.2 C38 52 41 45 41 38 C41 31 40 26.6 38.6 23.6Z" fill={c.t('shade')} />
      {/* Cara */}
      <path d="M32 27.6 C35 24.6 41.6 25 41.6 31.6 C41.6 36.6 36.6 39.6 32 40.6 C27.4 39.6 22.4 36.6 22.4 31.6 C22.4 25 29 24.6 32 27.6Z" fill={c.t('owl-face')} {...line(c, 0.8)} />
      {[27.6, 36.4].map((x) => (
        <g key={x}>
          <circle cx={x} cy="32" r="3.5" fill={c.t('brass')} {...line(c, 0.8)} />
          <circle cx={x} cy="32" r="2" fill={c.t('line')} />
          <circle cx={x - 0.7} cy="31.2" r="0.75" fill={c.t('glint')} />
        </g>
      ))}
      <path d="M32 34.6 L30.7 36.6 L32 38.8 L33.3 36.6Z" fill={c.t('owl-beak')} {...line(c, 0.6)} />
      <path d="M28.6 54.6 V56 M30.2 54.8 V56.1 M33.8 54.8 V56.1 M35.4 54.6 V56" {...stroke(c, 'owl-beak', 1.2)} />
    </>
  )
}

// ---------------------------------------------------------------- Sujetalibros de mármol con libros

const MINI_BOOKS: { x1: number; x2: number; top: number; tone: string }[] = [
  { x1: 18.6, x2: 24.2, top: 36, tone: 'book-a' },
  { x1: 24.2, x2: 29.2, top: 40.5, tone: 'book-b' },
  { x1: 29.2, x2: 36.4, top: 34.5, tone: 'book-c' },
  { x1: 36.4, x2: 41.2, top: 39, tone: 'book-d' },
  { x1: 41.2, x2: 45.4, top: 43, tone: 'book-b' },
]

function Sujetalibros(c: Ctx) {
  const end = (dx: number, veins: string) => (
    <g key={dx}>
      <path d={`M${5.4 + dx} 62 V36.6 C${5.4 + dx} 32.8 ${8.2 + dx} 30 ${12 + dx} 30 C${15.8 + dx} 30 ${18.6 + dx} 32.8 ${18.6 + dx} 36.6 V62Z`} fill={c.t('stone')} {...line(c)} />
      <path d={veins} {...stroke(c, 'stone-vein', 0.8)} />
      <path d={`M${14.8 + dx} 30.8 C${17.2 + dx} 31.8 ${18.6 + dx} 34 ${18.6 + dx} 36.6 V62 H${15.2 + dx} V37 C${15.2 + dx} 34.6 ${15.4 + dx} 32.6 ${14.8 + dx} 30.8Z`} fill={c.t('shade')} />
      <path d={`M${7.4 + dx} 37 C${7.6 + dx} 34 ${9 + dx} 32.4 ${11 + dx} 31.9`} {...stroke(c, 'light', 1.2)} />
      <path d={`M${4.4 + dx} 59.4 H${19.6 + dx} V62 H${4.4 + dx}Z`} fill={c.t('brass')} {...line(c)} />
      <path d={`M${5.4 + dx} 60.4 H${18.6 + dx}`} {...stroke(c, 'brass-hi', 0.8)} />
    </g>
  )
  return (
    <>
      {MINI_BOOKS.map((b) => (
        <g key={b.x1}>
          <path d={`M${b.x1} 62 V${b.top + 0.8} Q${b.x1} ${b.top} ${b.x1 + 0.8} ${b.top} H${b.x2 - 0.8} Q${b.x2} ${b.top} ${b.x2} ${b.top + 0.8} V62Z`} fill={c.t(b.tone)} {...line(c, 0.9)} />
          <path d={`M${b.x1 + 0.7} ${b.top + 3} H${b.x2 - 0.7} M${b.x1 + 0.7} ${b.top + 4.4} H${b.x2 - 0.7} M${b.x1 + 0.7} 58.4 H${b.x2 - 0.7}`} {...stroke(c, 'brass', 0.7)} />
          <path d={`M${b.x1 + 1.3} ${b.top + 6.6} V56`} {...stroke(c, 'light', 0.9)} />
        </g>
      ))}
      {end(0, 'M8 36 C10.4 40 8.6 44 11 47.6 C13 50.6 11.4 54 13.8 57.4 M14.4 33.4 C13.4 36 15.4 38 14.6 41')}
      {end(40, 'M49.6 34 C51.6 38 50 42.6 52.4 46 C54.2 48.8 53 52.6 55.2 56.6 M47.6 44 C48.6 47 47.4 50 48.6 53')}
    </>
  )
}

// ---------------------------------------------------------------- Pluma en su tintero

function Tintero(c: Ctx) {
  return (
    <>
      {/* Bandeja */}
      <path d="M13 59.6 C13 58.8 13.6 58.4 14.4 58.4 H47.6 C48.4 58.4 49 58.8 49 59.6 V61.2 C49 61.8 48.4 62.2 47.6 62.2 H14.4 C13.6 62.2 13 61.8 13 61.2Z" fill={c.t('brass')} {...line(c)} />
      <path d="M15 59.5 H47" {...stroke(c, 'brass-hi', 0.9)} />
      {/* Frasco de cristal con su etiqueta */}
      <path d="M18.4 58.4 V51.6 C18.4 47.2 22 45.2 26 44.8 H34 C38 45.2 41.6 47.2 41.6 51.6 V58.4Z" fill={c.t('ink')} {...line(c)} />
      <path d="M36.4 45.4 C39.6 46.4 41.6 48.4 41.6 51.6 V58.4 H37.6 V51.4 C37.6 49 37.2 47 36.4 45.4Z" fill={c.t('shade')} />
      <path d="M20.8 56 V51.6 C20.8 49.6 22 48.2 24 47.6" {...stroke(c, 'ink-hi', 1.3)} />
      <rect x="24.4" y="50.6" width="11.2" height="6.4" rx="0.8" fill={c.t('quill')} {...line(c, 0.7)} />
      <path d="M26.4 52.8 H33.6 M27.6 54.8 H32.4" {...stroke(c, 'ink', 0.8)} />
      <path d="M26.2 45 V41.6 H33.8 V45Z" fill={c.t('ink')} {...line(c)} />
      <rect x="24.6" y="39.4" width="10.8" height="3" rx="1" fill={c.t('brass')} {...line(c)} />
      <ellipse cx="30" cy="39.5" rx="4.2" ry="0.9" fill={c.t('line')} />
      {/* La pluma */}
      <path d="M32.4 34 C31 26 39 14 51.6 6.2 C50.4 16 44 28 34.4 35.4Z" fill={c.t('quill')} {...line(c)} />
      <path d="M51.6 6.2 C50.4 16 44 28 34.4 35.4 L33.4 34.8 C38.4 28.4 46 17.6 51.6 6.2Z" fill={c.t('quill-lo')} />
      <path d="M36.2 28.2 L33.6 27 M39.8 22.6 L37 21.6 M43.6 17 L41 16.2 M41.8 25.6 L44 24.6" {...stroke(c, 'quill-lo', 0.7)} />
      <path d="M30.6 39.8 L51.4 6.6" {...stroke(c, 'line', 1.5)} />
      <path d="M32.4 36.9 L50.6 7.9" {...stroke(c, 'quill', 0.6)} />
    </>
  )
}

// ---------------------------------------------------------------- Farolillo de latón con una vela dentro

function Farolillo(c: Ctx) {
  return (
    <>
      {!c.locked && <circle cx="32" cy="43" r="17" fill={c.t('glow')} />}
      {/* Anilla, remate y tejadillo */}
      <circle cx="32" cy="11.2" r="3.4" {...stroke(c, 'line', 3.4)} />
      <circle cx="32" cy="11.2" r="3.4" {...stroke(c, 'brass', 1.8)} />
      <path d="M30.4 18.6 V14.4 H33.6 V18.6Z" fill={c.t('brass')} {...line(c)} />
      <path d="M19 28.6 L32 17.4 L45 28.6Z" fill={c.t('brass')} {...line(c)} />
      <path d="M32 17.4 L45 28.6 H32Z" fill={c.t('shade')} />
      <path d="M22.8 26.8 L31 19.8" {...stroke(c, 'brass-hi', 1)} />
      {/* Cristal encendido */}
      <rect x="22.4" y="29.6" width="19.2" height="26.6" fill={c.t('lamp-glass')} />
      {!c.locked && <ellipse cx="32" cy="45" rx="7.5" ry="9.5" fill={c.t('lamp-core')} />}
      <rect x="30.3" y="45" width="3.4" height="11" rx="0.6" fill={c.t('wax')} {...line(c, 0.6)} />
      <path d="M32 38.4 C33.5 40.3 33.7 42 33.1 43.2 C32.7 44 31.3 44 30.9 43.2 C30.3 42 30.5 40.3 32 38.4Z" fill={c.t('flame-core')} />
      <path d="M36.6 29.6 H41.6 V56.2 H36.6Z" fill={c.t('shade')} />
      <path d="M25.8 32.4 L29 37.6 M25.8 36.4 L27 38.4" {...stroke(c, 'light', 1.2)} />
      {/* Marco */}
      <rect x="20.8" y="28.8" width="2.8" height="28" rx="0.6" fill={c.t('brass')} {...line(c)} />
      <rect x="40.4" y="28.8" width="2.8" height="28" rx="0.6" fill={c.t('brass-lo')} {...line(c)} />
      <rect x="19.6" y="27.6" width="24.8" height="2.6" rx="0.8" fill={c.t('brass-lo')} {...line(c)} />
      <rect x="19.6" y="55.6" width="24.8" height="3" rx="0.8" fill={c.t('brass')} {...line(c)} />
      <path d="M22 58.6 H42 L43 62 H21Z" fill={c.t('brass-lo')} {...line(c)} />
    </>
  )
}

// ---------------------------------------------------------------- Planta en maceta de barro

function Leaf({ c, x, y, a, s = 1 }: { c: Ctx; x: number; y: number; a: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      <path d="M0 0 C-5.2 -1.8 -6.4 -8 -3.4 -11.2 C-1.8 -12.8 -0.6 -13.4 0 -15.4 C0.6 -13.4 1.8 -12.8 3.4 -11.2 C6.4 -8 5.2 -1.8 0 0Z" fill={c.t('leaf')} {...line(c, 1.1 / s)} />
      <path d="M0 0 C-5.2 -1.8 -6.4 -8 -3.4 -11.2 C-1.8 -12.8 -0.6 -13.4 0 -15.4Z" fill={c.t('leaf-hi')} />
      <path d="M0 -1 C-0.3 -5 -0.2 -9 0 -13" {...stroke(c, 'leaf-lo', 0.7 / s)} />
    </g>
  )
}

function Planta(c: Ctx) {
  return (
    <>
      {/* Maceta */}
      <path d="M23.2 46.4 H40.8 L38.8 61.6 C38.7 62 38.4 62.2 38 62.2 H26 C25.6 62.2 25.3 62 25.2 61.6Z" fill={c.t('pot')} {...line(c)} />
      <path d="M35.6 46.4 H40.8 L38.8 61.6 C38.7 62 38.4 62.2 38 62.2 H34.6Z" fill={c.t('shade')} />
      <path d="M26.2 49.6 L27.2 59" {...stroke(c, 'pot-hi', 1.2)} />
      <rect x="21.6" y="42.2" width="20.8" height="5" rx="1.2" fill={c.t('pot-hi')} {...line(c)} />
      <path d="M37.4 42.8 H41.2 C41.9 42.8 42.2 43.2 42.2 43.8 V45.8 C42.2 46.4 41.9 46.8 41.2 46.8 H37.4Z" fill={c.t('shade')} />
      <ellipse cx="32" cy="42.7" rx="9.4" ry="1.3" fill={c.t('soil')} />
      {/* Tallos y hojas */}
      <path
        d="M31 42.4 C30 38 28 35 26.4 32.6 M32.4 42.4 C33 36 34 31 34.6 27 M30 42.4 C27 41 24.6 39.6 22.4 37.4 M33.8 42.4 C36.6 40.6 39 39.6 41 39 M34.2 42.6 C40 42 43.6 44.4 44.6 48 M31.6 42.4 C31.4 40 31.2 38 30.8 36"
        {...stroke(c, 'leaf-lo', 1)}
      />
      <Leaf c={c} x={22.4} y={37.4} a={-70} s={0.85} />
      <Leaf c={c} x={41} y={39} a={64} s={0.9} />
      <Leaf c={c} x={26.4} y={32.6} a={-34} />
      <Leaf c={c} x={34.6} y={27} a={10} s={1.15} />
      <Leaf c={c} x={30.8} y={36} a={-10} s={0.8} />
      <Leaf c={c} x={44.6} y={48} a={162} s={0.8} />
    </>
  )
}

// ---------------------------------------------------------------- Gato dormido en un cojín

function Gato(c: Ctx) {
  return (
    <>
      {/* Cojín con borlas */}
      <path d="M7.2 60.6 L4.6 62.2 M56.8 60.6 L59.4 62.2" {...stroke(c, 'brass', 1.6)} />
      <path d="M7.4 61.8 C5.8 58 9.4 54.6 17 54.2 H47 C54.6 54.6 58.2 58 56.6 61.8 C48 62.6 16 62.6 7.4 61.8Z" fill={c.t('cushion')} {...line(c)} />
      <path d="M11 56.8 C14 55.4 18 55 22 55 H42 C46 55 50 55.4 53 56.8" {...stroke(c, 'cushion-hi', 1.2)} />
      <path d="M44 62.3 C50 62.1 54.6 62 56.6 61.8 C57.6 59.4 56.6 57.4 53.8 56 C55 58.4 51 60.8 44 62.3Z" fill={c.t('shade')} />
      <circle cx="7.2" cy="60.4" r="1.2" fill={c.t('brass')} />
      <circle cx="56.8" cy="60.4" r="1.2" fill={c.t('brass')} />
      {/* Cuerpo enroscado */}
      <path d="M13.6 54.6 C11.4 46.4 18 38 30.4 37 C42.6 36 51.8 41.4 52.4 49 C52.7 52.4 51.4 54.4 48.6 54.8 C38 55.4 24 55.4 13.6 54.6Z" fill={c.t('cat')} {...line(c)} />
      <path d="M29.6 37.4 C30.8 40.4 30.4 42.8 29.2 44.6 M35.6 37.2 C36.8 40.2 36.4 42.6 35.2 44.4 M41.4 38.4 C42.6 41.2 42.2 43.6 41 45.2 M46.4 41.2 C47.4 43.6 47 45.6 46 47" {...stroke(c, 'cat-stripe', 1.6)} />
      <path d="M28 55.2 C38 55.2 46 55 48.6 54.8 C51.4 54.4 52.7 52.4 52.4 49 C50 52.6 42 54 28 55.2Z" fill={c.t('shade')} />
      <path d="M44 46 C47 47.6 48.4 50.6 47.6 53.4" {...stroke(c, 'cat-lo', 1)} />
      {/* Cola por delante */}
      <path d="M50.8 53.4 C49.4 57 40 57.6 31 57.2 C26.6 57 24 56.4 23.6 55.4" {...stroke(c, 'line', 4.8)} />
      <path d="M50.8 53.4 C49.4 57 40 57.6 31 57.2 C26.6 57 24 56.4 23.6 55.4" {...stroke(c, 'cat', 3.1)} />
      <path d="M38 57.4 L38.6 56.6 M43.6 57 L44.2 56.2" {...stroke(c, 'cat-stripe', 1.4)} />
      <path d="M26 56.7 C24.9 56.4 24 56 23.6 55.4" {...stroke(c, 'cat-hi', 3.1)} />
      <path d="M20.6 55 C20.4 53.2 23.4 52.6 27 53.2 C28.6 53.8 28.2 55.2 26.4 55.4Z" fill={c.t('cat-hi')} {...line(c, 0.7)} />
      {/* Cabeza apoyada */}
      <path d="M12.6 45 L11.8 38.4 L17.4 41.6Z" fill={c.t('cat')} {...line(c)} />
      <path d="M19.8 41 L23.6 36.6 L25 43.2Z" fill={c.t('cat')} {...line(c)} />
      <path d="M13.4 43.4 L13 39.8 L16 41.6Z M20.8 41.2 L23.2 38.6 L24 42.4Z" fill={c.t('cat-nose')} />
      <path d="M11.2 50 C10.4 44.6 14 41 19 41 C24.2 41 26.8 45 26.2 49.6 C25.6 53.6 21.6 55.2 17.6 55 C13.6 54.8 11.6 53.2 11.2 50Z" fill={c.t('cat')} {...line(c)} />
      <path d="M17.4 41.4 V43.6 M19.4 41.2 V43.8 M21.4 41.6 V43.4" {...stroke(c, 'cat-stripe', 1)} />
      <ellipse cx="18.6" cy="51.4" rx="3.6" ry="2.4" fill={c.t('cat-hi')} />
      <path d="M14.4 47.6 C15.2 48.6 16.6 48.6 17.4 47.6 M20.2 47.8 C21 48.8 22.4 48.8 23.2 47.8" {...stroke(c, 'line', 0.9)} />
      <path d="M17.8 50.2 H19.6 L18.7 51.2Z" fill={c.t('cat-nose')} />
      <path d="M15.4 51.6 L11.6 51 M15.4 52.4 L11.8 53 M21.8 51.6 L25.6 51 M21.8 52.4 L25.4 53" {...stroke(c, 'whisker', 0.5)} />
    </>
  )
}

const ART: Record<string, (c: Ctx) => ReactNode> = {
  vela: Vela,
  globo: Globo,
  taza: Taza,
  'reloj-arena': RelojArena,
  buho: Buho,
  sujetalibros: Sujetalibros,
  tintero: Tintero,
  farolillo: Farolillo,
  planta: Planta,
  gato: Gato,
}
