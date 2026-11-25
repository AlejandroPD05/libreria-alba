import { useMemo, useState } from 'react'
import { useLibrary } from '../store'
import { finishedInYear, pagesOn, sessionsByDay } from '../derive'
import { greeting, percent, streak, todayKey } from '../utils'
import { NOTE_LABEL, type Book } from '../types'
import { Cover, ProgressBar } from '../components/Bits'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { useTimer } from '../components/Timer'
import { SettingsDialog } from './Settings'
import { useAuth } from '../cloud/auth'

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

  const date = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="home">
      <section className="welcome parchment">
        <div>
          <p className="eyebrow">{date}</p>
          <h1>
            {greeting()}
            {name ? `, ${name}` : ''}
          </h1>
          <p className="muted">
            {reading.length
              ? `Tienes ${reading.length} ${reading.length === 1 ? 'libro abierto' : 'libros abiertos'} sobre la mesa.`
              : 'La biblioteca está en silencio. ¿Qué tal si abres un libro?'}
          </p>
        </div>
        <div className="streak" title="Días seguidos con algún registro de lectura">
          <Icon name="candle" size={30} />
          <strong>{run}</strong>
          <span>{run === 1 ? 'día seguido' : 'días seguidos'}</span>
        </div>
      </section>

      <section className="goals">
        <GoalCard
          label="Hoy"
          value={todayPages}
          goal={dailyPages}
          unit="páginas"
          empty="Sin meta diaria"
          onSet={() => setGoalsOpen(true)}
        />
        <GoalCard
          label={`Reto ${year}`}
          value={finishedThisYear}
          goal={yearlyBooks}
          unit="libros"
          empty="Sin reto anual"
          onSet={() => setGoalsOpen(true)}
        />
      </section>

      <section className="block">
        <header className="block__head">
          <h2>Sobre la mesa</h2>
          <button type="button" className="link-btn" onClick={() => onGo('/biblioteca')}>
            Ver biblioteca
          </button>
        </header>
        {reading.length === 0 ? (
          <p className="muted empty-line">Ningún libro en lectura. Marca uno como «Leyendo» desde la biblioteca.</p>
        ) : (
          <div className="reading-cards">
            {reading.map((b) => (
              <article key={b.id} className="reading-card parchment">
                <button type="button" className="reading-card__cover" onClick={() => onOpenBook(b.id)} aria-label={`Abrir ${b.title}`}>
                  <Cover book={b} />
                </button>
                <div className="reading-card__body">
                  <button type="button" className="reading-card__title" onClick={() => onOpenBook(b.id)}>
                    {b.title}
                  </button>
                  <span className="muted small">{b.author}</span>
                  <ProgressBar book={b} />
                  <span className="small">
                    {percent(b.pagesRead, b.totalPages)}% · pág. {b.pagesRead} de {b.totalPages}
                  </span>
                  <div className="reading-card__actions">
                    <button type="button" className="btn btn--sm" onClick={() => setRecordFor(b.id)}>
                      <Icon name="feather" size={15} /> Registrar
                    </button>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => start(b.id)} disabled={timer?.bookId === b.id}>
                      <Icon name="timer" size={15} /> {timer?.bookId === b.id ? 'En marcha' : 'Cronómetro'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="home__duo">
        <section className="block parchment draw">
          <header className="block__head">
            <h2>¿Qué leo ahora?</h2>
            {tbr.length > 1 && (
              <button type="button" className="icon-btn" onClick={() => setSeed(Math.random())} aria-label="Sacar otro libro" title="Otro">
                <Icon name="dice" />
              </button>
            )}
          </header>
          {pick ? (
            <div className="draw__pick">
              <button type="button" className="draw__cover" onClick={() => onOpenBook(pick.id)} aria-label={`Abrir ${pick.title}`}>
                <Cover book={pick} />
              </button>
              <div>
                <strong className="draw__title">{pick.title}</strong>
                <span className="muted">{pick.author}</span>
                <span className="muted small">{pick.totalPages} páginas</span>
                <button type="button" className="btn btn--sm" onClick={() => dispatch({ type: 'setStatus', id: pick.id, status: 'leyendo' })}>
                  Empezar a leerlo
                </button>
              </div>
            </div>
          ) : (
            <p className="muted empty-line">Cuando tengas libros «Por leer», aquí te sugeriré uno al azar.</p>
          )}
        </section>

        <section className="block parchment random-note">
          <header className="block__head">
            <h2>Una nota al azar</h2>
            {state.notes.length > 1 && (
              <button type="button" className="icon-btn" onClick={() => setNoteSeed(Math.random())} aria-label="Otra nota" title="Otra">
                <Icon name="dice" />
              </button>
            )}
          </header>
          {note ? (
            <figure>
              <span className="note__type">{NOTE_LABEL[note.type]}</span>
              <blockquote>{note.text}</blockquote>
              {noteBook && (
                <figcaption>
                  —{' '}
                  <button type="button" className="link-btn" onClick={() => onOpenBook(noteBook.id)}>
                    {noteBook.title}
                  </button>
                  {note.page ? `, p. ${note.page}` : ''}
                </figcaption>
              )}
            </figure>
          ) : (
            <p className="muted empty-line">Las citas y notas que guardes reaparecerán aquí de vez en cuando.</p>
          )}
        </section>
      </div>

      {recent.length > 0 && (
        <section className="block">
          <header className="block__head">
            <h2>Terminados hace poco</h2>
          </header>
          <div className="cover-row">
            {recent.map((b) => (
              <button key={b.id} type="button" onClick={() => onOpenBook(b.id)} aria-label={b.title} title={b.title}>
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

function GoalCard({
  label,
  value,
  goal,
  unit,
  empty,
  onSet,
}: {
  label: string
  value: number
  goal?: number
  unit: string
  empty: string
  onSet: () => void
}) {
  const pct = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <button type="button" className="goal parchment" onClick={onSet} title="Ajustar metas">
      <svg viewBox="0 0 80 80" className="goal__ring" aria-hidden>
        <circle cx="40" cy="40" r={r} className="goal__track" />
        <circle cx="40" cy="40" r={r} className="goal__fill" strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100} />
      </svg>
      <span className="goal__text">
        <span className="eyebrow">{label}</span>
        <strong>
          {value}
          {goal ? <small> / {goal}</small> : null}
        </strong>
        <span className="muted small">{goal ? `${unit} · ${pct}%` : empty}</span>
      </span>
    </button>
  )
}
