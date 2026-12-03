import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { landFlight, reducedMotion, takeFlight, type Flight } from '../motion'
import type { Book } from '../types'
import { clamp, inkOn } from '../utils'
import { GeneratedCover } from './Bits'
import { Barcode } from './Barcode'
import { cssMs, cssVar } from './ficha/anim'
import { useSegmentThumb } from './formularios/useSegmentThumb'

const W = 230
const H = 340

type Face = 'portada' | 'dorso' | 'contraportada'
const PRESETS: Record<Face, number> = { portada: -18, dorso: 90, contraportada: 180 }

const REST = { x: -8, y: -18 }
/** Duración del vuelo en ms; la misma que --dur-focal en tokens.css. */
const FLIGHT_MS = 720

/** Inercia al soltar: la velocidad se apaga con esta constante de tiempo (ms) hasta pararse. */
const SPIN_TAU = 200
const SPIN_MAX = 0.9 // grados por ms
const SPIN_MIN = 0.004

const rad = (deg: number) => (deg * Math.PI) / 180

/** Inclinación de la cinta (grados) por cada grado por ms de giro: se queda un poco atrás. */
const LEAN_PER_SPIN = 26
const LEAN_MAX = 12

/**
 * La cinta cuelga por delante de la tapa. Si la tapa mira un poco hacia abajo (el libro inclinado
 * hacia ti), la cinta cae a plomo y se separa de ella: tantos grados como se incline la tapa.
 */
function ribbonLift(rx: number, ry: number) {
  const down = -Math.cos(rad(ry)) * Math.sin(rad(rx))
  return down > 0 ? (Math.asin(Math.min(1, down)) * 180) / Math.PI : 0
}

function faceOf(rotY: number): Face {
  const y = ((rotY % 360) + 360) % 360
  if (y > 45 && y < 135) return 'dorso'
  if (y >= 135 && y <= 225) return 'contraportada'
  return 'portada'
}

/**
 * Luz de la lámpara sobre cada cara. `yaw` es hacia dónde mira la cara (0 = de frente). La lámpara
 * está arriba y delante, a la derecha o a la izquierda según la hora (--lamp-x de app-tokens.css).
 * Devuelve la sombra que oscurece la cara, el brillo y dónde cae ese brillo sobre ella.
 */
function lighting(yaw: number, lampX: number) {
  const a = rad((((yaw % 360) + 540) % 360) - 180)
  const diffuse = clamp(Math.sin(a) * lampX + Math.cos(a) * 0.92, 0, 1)
  // El reflejo es más fuerte cuando la cara mira a medio camino entre la lámpara y quien mira.
  const half = Math.atan2(lampX, 1.92)
  const facing = Math.cos(a - half)
  return {
    '--shade': (Math.max(0, 0.95 - diffuse) * 0.62).toFixed(3),
    '--spec': (facing > 0 ? 0.12 + 0.5 * facing ** 10 : 0).toFixed(3),
    '--sx': clamp((a - half) * 1.6, -1.6, 1.6).toFixed(3),
  }
}

export function Book3D({ book }: { book: Book }) {
  const D = Math.round(clamp(book.totalPages / 9, 22, 64))
  // Si se ha abierto desde un lomo o una portada, el libro sale de allí: de canto o de frente.
  const [flight] = useState<Flight | null>(() => takeFlight(book.id))
  const [rot, setRot] = useState(() => (flight ? { x: 0, y: flight.from === 'spine' ? 90 : 0 } : REST))
  const [animating, setAnimating] = useState(!flight)
  const [flying, setFlying] = useState(!!flight)
  const drag = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null)
  const fly = useRef<HTMLDivElement>(null)
  // Una portada enlazada que no carga (sin conexión) deja paso a la tapa generada.
  const [broken, setBroken] = useState<string | null>(null)
  const [brokenBack, setBrokenBack] = useState<string | null>(null)
  const bookEl = useRef<HTMLDivElement>(null)
  // Velocidad del arrastre (grados por ms), para que el libro siga girando un poco al soltarlo.
  const vel = useRef({ x: 0, y: 0, t: 0, cx: 0, cy: 0 })
  const spin = useRef(0)
  const [lampX, setLampX] = useState(0.42)
  const segmented = useSegmentThumb<HTMLDivElement>(faceOf(rot.y))
  // El marcapáginas: se inclina con el giro (--rb-lean) y se mece al aterrizar o al cambiar de cinta.
  const ribbonEl = useRef<HTMLDivElement>(null)
  const setLean = (deg: number) => ribbonEl.current?.style.setProperty('--rb-lean', `${clamp(deg, -LEAN_MAX, LEAN_MAX).toFixed(2)}deg`)
  const swayed = useRef<string | undefined>(undefined)
  useEffect(() => {
    const el = ribbonEl.current
    // Se mece una vez cuando el libro ya está quieto en su sitio: al aterrizar, o con una cinta nueva.
    if (!book.ribbon) swayed.current = undefined
    if (!el || flying || swayed.current === book.ribbon) return
    swayed.current = book.ribbon
    if (reducedMotion()) return
    const ease = cssVar('--ease-in-out') || 'ease-in-out'
    const frames = [0, 7, -4.2, 2.2, -0.9, 0].map((a) => ({ rotate: `${a}deg`, easing: ease }))
    // Sin cancelar al desmontar: el doble montaje del modo estricto no debe quitarle el vaivén.
    for (const part of el.querySelectorAll<HTMLElement>('.b3-ribbon__tail, .b3-ribbon__shadow')) {
      part.animate(frames, { duration: cssMs('--dur-focal', 720) * 1.4 })
    }
  }, [flying, book.ribbon])

  // La lámpara de la hora del día: a la izquierda por la mañana, a la derecha por la tarde y la noche.
  useEffect(() => {
    const x = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lamp-x'))
    if (Number.isFinite(x)) setLampX(clamp((x - 50) / 70, -0.6, 0.6))
  }, [])

  const stopSpin = () => {
    if (spin.current) setLean(0)
    cancelAnimationFrame(spin.current)
    spin.current = 0
  }
  useEffect(() => stopSpin, [])

  const setTilt = (value: string) => bookEl.current?.style.setProperty('--tilt', value)

  useLayoutEffect(() => {
    const el = fly.current
    if (!flight || !el) return
    landFlight()
    const to = el.getBoundingClientRect()
    const from = flight.rect
    // El lomo mide lo que el alto del libro; la portada, lo que su ancho.
    const scale = flight.from === 'spine' ? from.height / H : from.width / W
    const dx = from.left + from.width / 2 - (to.left + to.width / 2)
    const dy = from.top + from.height / 2 - (to.top + to.height / 2)
    const easing = getComputedStyle(el).getPropertyValue('--fly-ease').trim() || 'cubic-bezier(0.22, 1, 0.36, 1)'
    const anim = el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }], { duration: FLIGHT_MS, easing })
    // En el siguiente cuadro el libro empieza a girar hacia su pose de reposo mientras vuela.
    const raf = requestAnimationFrame(() => setRot(REST))
    // Cancelar (al desmontar, o el doble montaje del modo estricto) no cuenta como aterrizar.
    let live = true
    anim.finished.then(
      () => live && setFlying(false),
      () => undefined,
    )
    return () => {
      live = false
      cancelAnimationFrame(raf)
      anim.cancel()
    }
  }, [flight])

  const goTo = (face: Face) => {
    stopSpin()
    setAnimating(true)
    // Gira por el camino más corto desde la rotación actual.
    const target = PRESETS[face]
    const turns = Math.round((rot.y - target) / 360)
    setRot({ x: -6, y: target + turns * 360 })
  }

  /** Al soltar: sigue con la velocidad que llevaba y se frena poco a poco, sin rebotes. */
  const release = () => {
    const d = drag.current
    drag.current = null
    setLean(0)
    if (!d || reducedMotion()) return
    const v = vel.current
    // Si se quedó quieto antes de soltar, no hay inercia.
    if (performance.now() - v.t > 90) return
    let vy = clamp(v.y, -SPIN_MAX, SPIN_MAX)
    let vx = clamp(v.x, -SPIN_MAX / 2, SPIN_MAX / 2)
    if (Math.abs(vy) < SPIN_MIN * 4 && Math.abs(vx) < SPIN_MIN * 4) return
    setLean(vy * LEAN_PER_SPIN)
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      const k = Math.exp(-dt / SPIN_TAU)
      setRot((r) => ({ x: clamp(r.x + vx * dt, -55, 55), y: r.y + vy * dt }))
      vy *= k
      vx *= k
      setLean(vy * LEAN_PER_SPIN)
      spin.current = Math.abs(vy) > SPIN_MIN || Math.abs(vx) > SPIN_MIN ? requestAnimationFrame(step) : 0
      if (!spin.current) setLean(0)
    }
    spin.current = requestAnimationFrame(step)
  }

  // Inclinación al pasar el ratón cuando el libro está quieto: lo justo para notar que es un objeto.
  const tiltTo = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || drag.current || flying || spin.current || reducedMotion()) return
    const box = e.currentTarget.getBoundingClientRect()
    const nx = clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1)
    const ny = clamp(((e.clientY - box.top) / box.height) * 2 - 1, -1, 1)
    const mag = Math.hypot(nx, ny)
    setTilt(mag < 0.02 ? 'none' : `${(-ny).toFixed(3)} ${nx.toFixed(3)} 0 ${(Math.min(1, mag) * 7).toFixed(2)}deg`)
    // La cinta se queda un poquito atrás al inclinarse el libro, y vuelve con un leve vaivén.
    setLean(nx * 3)
  }

  const face = faceOf(rot.y)
  const frontLight = lighting(rot.y, lampX)

  return (
    <div className={`book3d${flying ? ' is-flying' : animating ? ' is-easing' : ''}`}>
      <div
        className="book3d__stage"
        tabIndex={0}
        role="img"
        aria-label={`Libro en 3D: ${book.title}. Arrastra o usa las flechas para girarlo.`}
        onPointerDown={(e) => {
          if (flying) return
          stopSpin()
          setTilt('none')
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, rx: rot.x, ry: rot.y }
          vel.current = { x: 0, y: 0, t: performance.now(), cx: e.clientX, cy: e.clientY }
          setAnimating(false)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return tiltTo(e)
          // Velocidad suavizada: la del último tramo pesa más, pero un temblor no la dispara.
          const v = vel.current
          const now = performance.now()
          const dt = Math.max(1, now - v.t)
          // Con el dedo solo gira de lado: el gesto vertical es para hacer scroll.
          const touch = e.pointerType !== 'mouse'
          v.y = 0.65 * (((e.clientX - v.cx) * 0.55) / dt) + 0.35 * v.y
          v.x = touch ? 0 : 0.65 * ((-(e.clientY - v.cy) * 0.35) / dt) + 0.35 * v.x
          v.t = now
          v.cx = e.clientX
          v.cy = e.clientY
          setLean(v.y * LEAN_PER_SPIN)
          setRot({
            x: touch ? d.rx : clamp(d.rx - (e.clientY - d.y) * 0.35, -55, 55),
            y: d.ry + (e.clientX - d.x) * 0.55,
          })
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          drag.current = null
          setLean(0)
        }}
        onPointerLeave={() => {
          setTilt('none')
          if (!drag.current && !spin.current) setLean(0)
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 45 : 15
          const map: Record<string, [number, number]> = {
            ArrowLeft: [0, -step],
            ArrowRight: [0, step],
            ArrowUp: [step, 0],
            ArrowDown: [-step, 0],
          }
          const m = map[e.key]
          if (!m) return
          e.preventDefault()
          stopSpin()
          setAnimating(true)
          setRot((r) => ({ x: clamp(r.x + m[0], -55, 55), y: r.y + m[1] }))
        }}
      >
        <div className="book3d__fly" ref={fly}>
        <div
          ref={bookEl}
          className={`book3d__book${flying ? ' is-flying' : animating ? ' is-animating' : ''}`}
          data-finish={book.finish}
          data-ribbon={book.ribbon}
          style={
            {
              '--w': `${W}px`,
              '--h': `${H}px`,
              '--d': `${D}px`,
              '--c': book.color,
              '--ink': inkOn(book.color),
              transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
            } as React.CSSProperties
          }
        >
          <div className="b3-face b3-front" style={frontLight as React.CSSProperties}>
            {book.coverFront && broken !== book.coverFront ? (
              <img src={book.coverFront} alt="" draggable={false} onError={() => setBroken(book.coverFront ?? null)} />
            ) : (
              <GeneratedCover book={book} />
            )}
            <span className="b3-light" aria-hidden />
          </div>
          <div className="b3-face b3-back" style={lighting(rot.y + 180, lampX) as React.CSSProperties}>
            {book.coverBack && brokenBack !== book.coverBack ? (
              <img src={book.coverBack} alt="" draggable={false} onError={() => setBrokenBack(book.coverBack ?? null)} />
            ) : (
              <GeneratedBack book={book} />
            )}
            <span className="b3-light" aria-hidden />
          </div>
          <div className="b3-face b3-spine" style={lighting(rot.y - 90, lampX) as React.CSSProperties}>
            <span className="b3-spine__title">{book.title}</span>
            {book.author && <span className="b3-spine__author">{book.author.split(',')[0]}</span>}
            {book.publisher && <span className="b3-spine__publisher">{book.publisher}</span>}
            <span className="b3-light" aria-hidden />
          </div>
          <div className="b3-face b3-pages b3-pages--side" style={lighting(rot.y + 90, lampX) as React.CSSProperties}>
            <span className="b3-light" aria-hidden />
          </div>
          <div className="b3-face b3-pages b3-pages--top" />
          <div className="b3-face b3-pages b3-pages--bottom" />
          {book.ribbon && (
            <div
              ref={ribbonEl}
              className="b3-ribbon"
              aria-hidden
              style={{ ...frontLight, '--rb-lift': `${Math.min(60, ribbonLift(rot.x, rot.y)).toFixed(2)}deg` } as React.CSSProperties}
            >
              <span className="b3-ribbon__shadow" />
              <span className="b3-ribbon__top" />
              <span className="b3-ribbon__tail" />
            </div>
          )}
        </div>
        </div>
        <div
          className="book3d__shadow"
          aria-hidden
          style={
            {
              // La sombra del suelo mide lo que el libro ocupa visto desde arriba, y se aclara al inclinarlo.
              '--shadow-sx': ((W * Math.abs(Math.cos(rad(rot.y))) + D * Math.abs(Math.sin(rad(rot.y)))) / W).toFixed(3),
              '--shadow-o': (1 - Math.abs(rot.x) / 110).toFixed(3),
            } as React.CSSProperties
          }
        />
      </div>

      <div className="segmented segmented--small" aria-label="Ver cara del libro" ref={segmented}>
        {(Object.keys(PRESETS) as Face[]).map((f) => (
          <button key={f} type="button" className={face === f ? 'is-on' : ''} onClick={() => goTo(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>
      <p className="muted small book3d__hint">Arrastra el libro para girarlo</p>
    </div>
  )
}

/** Contraportada compuesta con los datos reales: sinopsis, editorial y el código de barras del ISBN. */
function GeneratedBack({ book }: { book: Book }) {
  return (
    <div className="gen-cover gen-cover--back">
      <p>{book.synopsis || 'Añade una sinopsis o una foto de la contraportada desde «Editar» para verla aquí.'}</p>
      <div className="gen-cover__foot">
        {book.publisher && <span className="gen-cover__publisher">{book.publisher}</span>}
        <Barcode isbn={book.isbn} />
      </div>
    </div>
  )
}
