import { useMemo, useState } from 'react'
import { useLibrary } from '../store'
import { finishedInYear } from '../derive'
import { FORMAT_LABEL, type BookFormat } from '../types'
import { MONTHS_SHORT, formatMinutes } from '../utils'
import { Cover } from '../components/Bits'
import { Icon } from '../components/Icon'

export function StatsPage({ onOpenBook }: { onOpenBook: (id: string) => void }) {
  const { state } = useLibrary()
  const [year, setYear] = useState(new Date().getFullYear())

  const data = useMemo(() => {
    const pagesByMonth = Array(12).fill(0) as number[]
    const minutesByMonth = Array(12).fill(0) as number[]
    const days = new Set<string>()
    for (const b of state.books)
      for (const s of b.sessions) {
        const d = new Date(s.date)
        if (d.getFullYear() !== year) continue
        pagesByMonth[d.getMonth()] += s.pages
        minutesByMonth[d.getMonth()] += s.minutes ?? 0
        days.add(d.toDateString())
      }
    const finished = finishedInYear(state, year).sort((a, b) => a.date.localeCompare(b.date))
    const booksByMonth = Array.from({ length: 12 }, () => [] as typeof finished)
    for (const f of finished) booksByMonth[new Date(f.date).getMonth()].push(f)

    const uniq = [...new Map(finished.map((f) => [f.book.id, f.book])).values()]
    const rated = uniq.filter((b) => b.rating)
    const avg = rated.length ? rated.reduce((a, b) => a + (b.rating ?? 0), 0) / rated.length : 0
    const countBy = (keys: string[]) => {
      const m = new Map<string, number>()
      for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1)
      return [...m.entries()].sort((a, b) => b[1] - a[1])
    }
    const shelves = countBy(uniq.flatMap((b) => b.shelfIds.map((id) => state.shelves.find((s) => s.id === id)?.name ?? '')).filter(Boolean))
    const authors = countBy(uniq.map((b) => b.author.split(',')[0].trim()).filter(Boolean)).slice(0, 5)
    const formats = countBy(uniq.map((b) => FORMAT_LABEL[b.format as BookFormat]))
    const ratings = [5, 4, 3, 2, 1].map((r) => [r, rated.filter((b) => Math.ceil(b.rating!) === r).length] as const)
    const longest = [...uniq].sort((a, b) => b.totalPages - a.totalPages)[0]

    return {
      pagesByMonth,
      minutesByMonth,
      booksByMonth,
      finished,
      pages: pagesByMonth.reduce((a, b) => a + b, 0),
      minutes: minutesByMonth.reduce((a, b) => a + b, 0),
      days: days.size,
      avg,
      shelves,
      authors,
      formats,
      ratings,
      longest,
    }
  }, [state, year])

  const maxPages = Math.max(1, ...data.pagesByMonth)
  const maxBooks = Math.max(1, ...data.booksByMonth.map((m) => m.length))

  return (
    <div className="stats-page">
      <header className="page-head">
        <div>
          <h1>Estadísticas</h1>
        </div>
        <div className="year-picker">
          <button type="button" className="icon-btn" onClick={() => setYear((y) => y - 1)} aria-label="Año anterior">
            <Icon name="left" />
          </button>
          <strong>{year}</strong>
          <button type="button" className="icon-btn" onClick={() => setYear((y) => y + 1)} aria-label="Año siguiente" disabled={year >= new Date().getFullYear()}>
            <Icon name="right" />
          </button>
        </div>
      </header>

      <dl className="tiles">
        <Tile label="Libros terminados" value={data.finished.length} />
        <Tile label="Páginas leídas" value={data.pages.toLocaleString('es-ES')} />
        <Tile label="Tiempo leyendo" value={data.minutes ? formatMinutes(data.minutes) : '0 min'} />
        <Tile label="Días con lectura" value={data.days} />
        <Tile label="Valoración media" value={data.avg ? `${data.avg.toLocaleString('es-ES', { maximumFractionDigits: 1 })} de 5` : 'Sin valorar'} />
      </dl>

      <section className="block chart">
        <header className="block__head">
          <h2>Páginas por mes</h2>
        </header>
        {data.pages === 0 ? (
          <p className="muted empty-line">Sin datos todavía.</p>
        ) : (
        <div className="bars" role="img" aria-label={`Páginas por mes en ${year}`}>
          {data.pagesByMonth.map((p, i) => (
            <div key={i} className="bars__col" title={`${MONTHS_SHORT[i]}: ${p} páginas${data.minutesByMonth[i] ? `, ${formatMinutes(data.minutesByMonth[i])}` : ''}`}>
              <span className="bars__val">{p || ''}</span>
              <span className="bars__bar" style={{ height: `${(p / maxPages) * 100}%` }} />
              <span className="bars__label">{MONTHS_SHORT[i]}</span>
            </div>
          ))}
        </div>
        )}
      </section>

      <section className="block chart">
        <header className="block__head">
          <h2>Libros terminados por mes</h2>
        </header>
        {data.finished.length === 0 ? (
          <p className="muted empty-line">Ningún libro terminado en {year}.</p>
        ) : (
          <div className="stacks" style={{ '--rows': maxBooks } as React.CSSProperties}>
            {data.booksByMonth.map((list, i) => (
              <div key={i} className="stacks__col">
                <div className="stacks__pile">
                  {list.map((f) => (
                    <button key={f.book.id + f.date} type="button" onClick={() => onOpenBook(f.book.id)} title={f.book.title} aria-label={f.book.title}>
                      <Cover book={f.book} className="cover--mini" />
                    </button>
                  ))}
                </div>
                <span className="bars__label">{MONTHS_SHORT[i]}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="stats-grid">
        <Ranking title="Por estantería" rows={data.shelves} />
        <Ranking title="Autores más leídos" rows={data.authors} />
        <Ranking title="Formato" rows={data.formats} />
        <Ranking title="Valoraciones" rows={data.ratings.map(([r, n]) => ['★'.repeat(r), n])} />
      </div>

      {data.longest && (
        <p className="muted small stats-foot">
          El más largo de {year}: «{data.longest.title}», {data.longest.totalPages} páginas.
        </p>
      )}
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="tile">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function Ranking({ title, rows }: { title: string; rows: (readonly [string, number])[] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <section className="block ranking">
      <h3>{title}</h3>
      {rows.every((r) => !r[1]) ? (
        <p className="muted small">Sin datos todavía.</p>
      ) : (
        <ul>
          {rows
            .filter((r) => r[1])
            .map(([k, n]) => (
              <li key={k}>
                <span className="ranking__label">{k}</span>
                <span className="ranking__bar">
                  <span style={{ width: `${(n / max) * 100}%` }} />
                </span>
                <span className="ranking__n">{n}</span>
              </li>
            ))}
        </ul>
      )}
    </section>
  )
}
