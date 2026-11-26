import { useCalmReturn } from '../motion'
import { useMemo, useState } from 'react'
import { useLibrary } from '../store'
import { finishesByDay, sessionsByDay } from '../derive'
import { MONTHS, dayKey, formatMinutes, todayKey } from '../utils'
import { Cover } from '../components/Bits'
import { Icon } from '../components/Icon'
import { CountUp } from '../components/inicio/CountUp'
import type { Book } from '../types'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export function CalendarPage({ onOpenBook }: { onOpenBook: (id: string) => void }) {
  const { state } = useLibrary()
  const today = new Date()
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() })
  const [selected, setSelected] = useState(todayKey())
  // Hacia dónde se pasó la hoja: el mes nuevo entra desde ese lado. Al llegar a la página no se mueve.
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  const calm = useCalmReturn('calendario', ym)
  const byDay = useMemo(() => sessionsByDay(state), [state])
  const finished = useMemo(() => finishesByDay(state), [state])

  const first = new Date(ym.y, ym.m, 1)
  const offset = (first.getDay() + 6) % 7
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate()
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => dayKey(new Date(ym.y, ym.m, i + 1))),
  ]
  while (cells.length % 7) cells.push(null)

  const monthKeys = cells.filter((c): c is string => !!c)
  const entries = monthKeys.flatMap((k) => byDay.get(k) ?? [])
  const monthPages = entries.reduce((a, e) => a + e.session.pages, 0)
  const monthMinutes = entries.reduce((a, e) => a + (e.session.minutes ?? 0), 0)
  const readDays = monthKeys.filter((k) => byDay.has(k)).length
  const monthFinished = monthKeys.flatMap((k) => finished.get(k) ?? []).length

  const move = (d: number) => {
    setDir(d > 0 ? 'next' : 'prev')
    setYm(({ y, m }) => {
      const n = new Date(y, m + d, 1)
      return { y: n.getFullYear(), m: n.getMonth() }
    })
  }

  const dayEntries = byDay.get(selected) ?? []
  const dayFinished = finished.get(selected) ?? []

  return (
    <div className="calendar-page" data-calm={calm || undefined}>
      <header className="page-head">
        <div>
          <h1>Calendario</h1>
        </div>
      </header>

      <section className="calendar">
        <div className="calendar__nav">
          <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="Mes anterior">
            <Icon name="left" />
          </button>
          <h2 aria-live="polite">
            <span key={`${ym.y}-${ym.m}`} className="calendar__month" data-dir={dir ?? undefined}>
              {MONTHS[ym.m]} {ym.y}
            </span>
          </h2>
          <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="Mes siguiente">
            <Icon name="right" />
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              const back = ym.y * 12 + ym.m - (today.getFullYear() * 12 + today.getMonth())
              if (back) setDir(back > 0 ? 'prev' : 'next')
              setYm({ y: today.getFullYear(), m: today.getMonth() })
              setSelected(todayKey())
            }}
          >
            Hoy
          </button>
        </div>

        <dl className="calendar__summary">
          <div>
            <dt>Días leyendo</dt>
            <dd>
              <CountUp value={readDays} />
            </dd>
          </div>
          <div>
            <dt>Páginas</dt>
            <dd>
              <CountUp value={monthPages} />
            </dd>
          </div>
          <div>
            <dt>Tiempo</dt>
            <dd>
              <CountUp value={monthMinutes} format={(n) => (n >= 1 ? formatMinutes(Math.round(n)) : '0 min')} />
            </dd>
          </div>
          <div>
            <dt>Terminados</dt>
            <dd>
              <CountUp value={monthFinished} />
            </dd>
          </div>
        </dl>

        <div className="calendar__grid" role="grid" aria-label={`${MONTHS[ym.m]} de ${ym.y}`} data-dir={dir ?? undefined}>
          {WEEKDAYS.map((d) => (
            <span key={d} className="calendar__wd" role="columnheader">
              {d}
            </span>
          ))}
          {cells.map((k, i) => {
            if (!k) return <span key={`e${i}`} className="calendar__cell calendar__cell--empty" />
            const list = byDay.get(k) ?? []
            const books = [...new Map(list.map((e) => [e.book.id, e.book])).values()] as Book[]
            const fin = finished.get(k) ?? []
            const day = Number(k.slice(-2))
            // Las portadas se posan en diagonal, de arriba a la izquierda hacia abajo a la derecha (como mucho 8 pasos).
            const wave = Math.min(8, Math.floor(i / 7) + (i % 7))
            return (
              <button
                key={k}
                type="button"
                role="gridcell"
                aria-selected={selected === k}
                className={`calendar__cell${selected === k ? ' is-selected' : ''}${k === todayKey() ? ' is-today' : ''}${books.length ? ' has-reading' : ''}`}
                style={{ '--i': wave } as React.CSSProperties}
                onClick={() => setSelected(k)}
                aria-label={`${day} de ${MONTHS[ym.m]}${books.length ? `, ${books.length} libros leídos` : ''}${fin.length ? `, ${fin.length} terminados` : ''}`}
              >
                <span className="calendar__day">{day}</span>
                {books.length > 0 && (
                  <span className="calendar__covers">
                    {books.slice(0, 3).map((b) => (
                      <Cover key={b.id} book={b} className="cover--mini" />
                    ))}
                  </span>
                )}
                {fin.length > 0 && <span className="calendar__ribbon" aria-hidden />}
              </button>
            )
          })}
        </div>
      </section>

      <section key={selected} className="block day-detail">
        <header className="block__head">
          <h2>{new Date(`${selected}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        </header>
        {dayEntries.length === 0 && dayFinished.length === 0 ? (
          <p className="muted empty-line">Sin lectura registrada este día.</p>
        ) : (
          <ul className="day-detail__list">
            {dayFinished.map((b, i) => (
              <li key={`f-${b.id}`} className="day-detail__finish" style={{ '--i': Math.min(8, i) } as React.CSSProperties}>
                <span className="calendar__ribbon calendar__ribbon--inline" aria-hidden />
                <button type="button" className="link-btn" onClick={() => onOpenBook(b.id)}>
                  {b.title}
                </button>
                <span>terminado</span>
              </li>
            ))}
            {dayEntries.map(({ book, session }, i) => (
              <li key={session.id} style={{ '--i': Math.min(8, dayFinished.length + i) } as React.CSSProperties}>
                <span className="day-detail__dot" style={{ background: book.color }} />
                <button type="button" className="link-btn" onClick={() => onOpenBook(book.id)}>
                  {book.title}
                </button>
                <span>{session.pages ? `+${session.pages} págs.` : ''}</span>
                <span className="muted">{session.minutes ? formatMinutes(session.minutes) : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
