import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useLibrary } from '../store'
import { finishedInYear, pagesOn, sessionsByDay } from '../derive'
import { greeting, percent, streak, todayKey } from '../utils'
import { NOTE_LABEL, type Book } from '../types'
import { Cover } from '../components/Bits'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { useTimer } from '../components/Timer'
import { useCountUp } from '../components/inicio/useCountUp'
import { noteOrigin, reducedMotion } from '../motion'
import { SettingsDialog } from './Settings'
import { useAuth } from '../cloud/auth'
import { useAchievements } from '../achievements'
import { SealMark } from '../components/logros/Seal'

/*
 * La primera vez que se abre Inicio en la sesión, el libro de cuentas se enciende: prende la vela,
 * las reglas de las metas se llenan y las cifras cuentan hasta su valor. Las visitas siguientes
 * lo encuentran ya encendido y tranquilo.
 */
const LIT_KEY = 'libreria.home.lit'
let unlit = (() => {
  try {
    return !sessionStorage.getItem(LIT_KEY)
  } catch {
    return false
  }
})()

/** Otro número al azar que no caiga en el mismo elemento de una lista de `len`. */
function reroll(seed: number, len: number) {
  if (len < 2) return Math.random()
  let next = seed
  while (Math.floor(next * len) === Math.floor(seed * len)) next = Math.random()
  return next
}

/**
 * Cambio con salida y entrada: la ficha que se va se vuelve (`out`), y la nueva entra ya montada
 * con su propia animación (`n` cuenta los cambios y sirve de clave). Sin movimiento, cambia al momento.
 */
function useSwap(ms = 140) {
  const [out, setOut] = useState(false)
  const [n, setN] = useState(0)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const run = (change: () => void) => {
    if (out) return
    if (reducedMotion()) {
      change()
      setN((x) => x + 1)
      return
    }
    setOut(true)
    timer.current = window.setTimeout(() => {
      change()
      setN((x) => x + 1)
      setOut(false)
    }, ms)
  }
  /** Para cambios que no pueden esperar (empezar un libro): solo la entrada. */
  const bump = () => setN((x) => x + 1)
  return { out, n, run, bump }
}

export function Home({ onOpenBook, onGo }: { onOpenBook: (id: string) => void; onGo: (path: string) => void }) {
  const { state, dispatch } = useLibrary()
  const { start, timer } = useTimer()
  const { status, user } = useAuth()
  // Con cuenta, saluda a quien ha entrado; sin cuenta, a Alba.
  const name = status === 'signed-in' ? (user?.displayName?.trim().split(/\s+/)[0] ?? '') : 'Alba'
  const [recordFor, setRecordFor] = useState<string | null>(null)
  const [goalsOpen, setGoalsOpen] = useState(false)
  const [seed, setSeed] = useState(() => Math.random())
  const [noteSeed, setNoteSeed] = useState(() => Math.random())
  const [rolls, setRolls] = useState({ book: 0, note: 0 })
  const draw = useSwap()
  const card = useSwap()

  const [lighting] = useState(() => unlit && !reducedMotion())
  useEffect(() => {
    if (!unlit) return
    unlit = false
    try {
      sessionStorage.setItem(LIT_KEY, '1')
    } catch {
      // Sin almacenamiento de sesión se encenderá en cada carga, que tampoco molesta.
    }
  }, [])

  const byDay = useMemo(() => sessionsByDay(state), [state])
  const days = useMemo(() => new Set([...byDay.keys()]), [byDay])
  const run = streak(days)
  const todayPages = pagesOn(todayKey(), byDay)
  const year = new Date().getFullYear()
  const finishedThisYear = finishedInYear(state, year).length
  const reading = state.books.filter((b) => b.status === 'leyendo')
  const tbr = state.books.filter((b) => b.status === 'por-leer')
  const pick: Book | undefined = tbr[Math.floor(seed * tbr.length)]
  const note = state.notes[Math.floor(noteSeed * state.notes.length)]
  const noteBook = note && state.books.find((b) => b.id === note.bookId)
  const recent = state.books
    .filter((b) => b.finishedAt)
    .sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))
    .slice(0, 8)
  const { dailyPages, yearlyBooks } = state.goals
  const seals = useAchievements(state).list
  const sealsDone = seals.filter((a) => a.done).length

  // Los libros que ya estaban sobre la mesa al llegar no se animan; uno que se empieza ahora se posa.
  const [onDesk] = useState(() => new Set(reading.map((b) => b.id)))

  const date = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

  // El título también abre el libro: que vuele desde su portada, no desde el texto.
  const openFromCard = (e: MouseEvent<HTMLElement>, id: string) => {
    const cover = e.currentTarget.closest('.reading-card')?.querySelector<HTMLElement>('[data-vt-book]')
    if (cover) noteOrigin(cover)
    onOpenBook(id)
  }

  return (
    <div className="home">
      <header className="desk-head">
        <div className="desk-head__title">
          <h1>
            {greeting()}
            {name ? `, ${name}` : ''}
          </h1>
          <p className="desk-head__date">
            <time dateTime={todayKey()}>{date}</time>
          </p>
          <p className="lead">
            {reading.length
              ? `Tienes ${reading.length} ${reading.length === 1 ? 'libro abierto' : 'libros abiertos'} sobre la mesa.`
              : 'La biblioteca está en silencio. ¿Qué tal si abres un libro?'}
          </p>
        </div>
        <dl className={`ledger${lighting ? ' is-lighting' : ''}`}>
          <div className="ledger__row" title="Días seguidos con algún registro de lectura">
            <dt>Racha</dt>
            <dd>
              <span className="ledger__figure figure">
                <Count value={run} lighting={lighting} index={0} />
              </span>
              <span className="ledger__unit">{run === 1 ? 'día seguido' : 'días seguidos'}</span>
              <span className={`candle${run ? ' is-lit' : ''}`} aria-hidden>
                <Icon name="candle" size={20} />
              </span>
            </dd>
          </div>
          <GoalRow
            label="Hoy"
            value={todayPages}
            goal={dailyPages}
            unit="páginas"
            empty="sin meta diaria"
            onSet={() => setGoalsOpen(true)}
            lighting={lighting}
            index={1}
          />
          <GoalRow
            label={`Reto ${year}`}
            value={finishedThisYear}
            goal={yearlyBooks}
            unit="libros"
            empty="sin reto anual"
            onSet={() => setGoalsOpen(true)}
            lighting={lighting}
            index={2}
          />
          <div className="ledger__row">
            <dt>Carné</dt>
            <dd>
              <a href="#/logros" className="goal carne-entry" aria-label={`Carné de lectora: ${sealsDone} de ${seals.length} sellos`}>
                <span className="ledger__figure figure">
                  <Count value={sealsDone} lighting={lighting} index={3} />
                  <span className="ledger__of"> de {seals.length}</span>
                </span>
                <span className="ledger__unit">sellos</span>
                <SealMark />
              </a>
            </dd>
          </div>
        </dl>
      </header>

      <section className="block desk" aria-labelledby="mesa">
        <header className="block__head">
          <h2 id="mesa">Sobre la mesa</h2>
          <button type="button" className="link-btn" onClick={() => onGo('/biblioteca')}>
            Ver biblioteca
          </button>
        </header>
        {reading.length === 0 ? (
          <p className="muted empty-line">Ningún libro en lectura. Marca uno como «Leyendo» desde la biblioteca.</p>
        ) : (
          <div className="reading-cards">
            {reading.map((b) => {
              const pct = percent(b.pagesRead, b.totalPages)
              return (
                <article
                  key={b.id}
                  className={`reading-card${onDesk.has(b.id) ? '' : ' is-new'}`}
                  onAnimationEnd={(e) => {
                    if (e.target === e.currentTarget) onDesk.add(b.id)
                  }}
                >
                  <button
                    type="button"
                    className="reading-card__cover"
                    data-vt-book={b.id}
                    onClick={() => onOpenBook(b.id)}
                    aria-label={`Abrir ${b.title}`}
                  >
                    <Cover book={b} priority />
                  </button>
                  <div className="reading-card__body">
                    <h3>
                      <button type="button" className="reading-card__title" onClick={(e) => openFromCard(e, b.id)}>
                        {b.title}
                      </button>
                    </h3>
                    <span className="muted small">{b.author}</span>
                    <span className="reading-card__pct figure">{pct}%</span>
                    <Meter value={pct} />
                    <span className="small muted">
                      Página {b.pagesRead} de {b.totalPages}
                    </span>
                    <div className="reading-card__actions">
                      <button type="button" className="btn btn--sm" onClick={() => setRecordFor(b.id)}>
                        <Icon name="feather" size={15} /> Registrar
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => start(b.id)}
                        disabled={timer?.bookId === b.id}
                      >
                        <Icon name="timer" size={15} /> {timer?.bookId === b.id ? 'En marcha' : 'Cronómetro'}
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <div className="home__duo">
        <section className="block draw" aria-labelledby="que-leo">
          <header className="block__head">
            <h2 id="que-leo">¿Qué leo ahora?</h2>
            {tbr.length > 1 && (
              <button
                type="button"
                className="icon-btn dice-btn"
                onClick={() => {
                  setRolls((r) => ({ ...r, book: r.book + 1 }))
                  draw.run(() => setSeed((s) => reroll(s, tbr.length)))
                }}
                aria-label="Sacar otro libro"
                title="Otro"
              >
                <span key={rolls.book} className={`dice${rolls.book ? ' is-rolling' : ''}`}>
                  <Icon name="dice" />
                </span>
              </button>
            )}
          </header>
          {pick ? (
            <div key={`${pick.id}-${draw.n}`} className={`draw__pick${draw.n ? ' is-in' : ''}${draw.out ? ' is-out' : ''}`}>
              <button
                type="button"
                className="draw__cover"
                data-vt-book={pick.id}
                onClick={() => onOpenBook(pick.id)}
                aria-label={`Abrir ${pick.title}`}
              >
                <Cover book={pick} />
              </button>
              <div className="draw__text">
                <h3 className="draw__title">{pick.title}</h3>
                <span className="muted">{pick.author}</span>
                <span className="muted small">{pick.totalPages} páginas</span>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => {
                    dispatch({ type: 'setStatus', id: pick.id, status: 'leyendo' })
                    draw.bump()
                  }}
                >
                  Empezar a leerlo
                </button>
              </div>
            </div>
          ) : (
            <p className="muted empty-line">Cuando tengas libros «Por leer», aquí te sugeriré uno al azar.</p>
          )}
        </section>

        <section className="block random-note" aria-labelledby="nota-azar">
          <header className="block__head">
            <h2 id="nota-azar">Una nota al azar</h2>
            {state.notes.length > 1 && (
              <button
                type="button"
                className="icon-btn dice-btn"
                onClick={() => {
                  setRolls((r) => ({ ...r, note: r.note + 1 }))
                  card.run(() => setNoteSeed((s) => reroll(s, state.notes.length)))
                }}
                aria-label="Otra nota"
                title="Otra"
              >
                <span key={rolls.note} className={`dice${rolls.note ? ' is-rolling' : ''}`}>
                  <Icon name="dice" />
                </span>
              </button>
            )}
          </header>
          {note ? (
            <figure key={`${note.id}-${card.n}`} className={`index-card${card.n ? ' is-in' : ''}${card.out ? ' is-out' : ''}`}>
              <blockquote>{note.text}</blockquote>
              <figcaption>
                {NOTE_LABEL[note.type]}
                {noteBook && (
                  <>
                    {' de '}
                    <button type="button" className="link-btn" onClick={() => onOpenBook(noteBook.id)}>
                      {noteBook.title}
                    </button>
                  </>
                )}
                {note.page ? `, página ${note.page}` : ''}
              </figcaption>
            </figure>
          ) : (
            <p className="muted empty-line">Las citas y notas que guardes reaparecerán aquí de vez en cuando.</p>
          )}
        </section>
      </div>

      {recent.length > 0 && (
        <section className="block recent" aria-labelledby="recientes">
          <header className="block__head">
            <h2 id="recientes">Terminados hace poco</h2>
          </header>
          <div className="cover-row">
            {recent.map((b) => (
              <button key={b.id} type="button" data-vt-book={b.id} onClick={() => onOpenBook(b.id)} aria-label={b.title} title={b.title}>
                <Cover book={b} />
              </button>
            ))}
          </div>
        </section>
      )}

      {recordFor && <RecordDialog bookId={recordFor} onClose={() => setRecordFor(null)} />}
      {goalsOpen && <SettingsDialog onClose={() => setGoalsOpen(false)} />}
    </div>
  )
}

/** Una cifra del libro de cuentas: cuenta desde cero cuando se enciende y, después, de un valor al siguiente. */
function Count({ value, lighting, index }: { value: number; lighting: boolean; index: number }) {
  const shown = useCountUp(value, { start: lighting ? 0 : value, delay: lighting ? index * 120 : 0, duration: lighting ? 640 : 420 })
  return <>{Math.round(shown)}</>
}

/** Regla de progreso: el relleno se desliza (transform) en vez de cambiar de ancho, así crece con suavidad. */
function Meter({ value, thin }: { value: number; thin?: boolean }) {
  return (
    <span className={`pbar meter${thin ? ' pbar--thin' : ''}${value >= 100 ? ' is-full' : ''}`} role="presentation">
      <span style={{ '--p': Math.min(100, value) / 100 } as React.CSSProperties} />
    </span>
  )
}

/** Una meta como fila del libro de cuentas: la cifra, la meta y una regla de progreso. */
function GoalRow({
  label,
  value,
  goal,
  unit,
  empty,
  onSet,
  lighting,
  index,
}: {
  label: string
  value: number
  goal?: number
  unit: string
  empty: string
  onSet: () => void
  lighting: boolean
  index: number
}) {
  const pct = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0
  return (
    <div className="ledger__row" style={{ '--i': index } as React.CSSProperties}>
      <dt>{label}</dt>
      <dd>
        <button type="button" className="goal" onClick={onSet} title="Ajustar metas">
          <span className={`ledger__figure figure${goal ? '' : ' ledger__figure--idle'}`}>
            <Count value={value} lighting={lighting} index={index} />
            {goal ? <span className="ledger__of"> de {goal}</span> : null}
          </span>
          <span className="ledger__unit">{goal ? `${unit}, ${pct}%` : empty}</span>
          {goal ? <Meter value={pct} thin /> : null}
        </button>
      </dd>
    </div>
  )
}
