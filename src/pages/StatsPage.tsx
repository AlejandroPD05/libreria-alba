import { useCalmReturn } from '../motion'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useLibrary } from '../store'
import { finishedInYear } from '../derive'
import { FORMAT_LABEL, type BookFormat } from '../types'
import { MONTHS_SHORT, formatMinutes } from '../utils'
import { Cover } from '../components/Bits'
import { Icon } from '../components/Icon'
import { CountUp } from '../components/inicio/CountUp'
import { useAchievements } from '../achievements'
import { SealMark } from '../components/logros/Seal'

/** Los doce meses reparten su escalonado en ocho pasos como mucho, para que el año entero tarde poco. */
const step = (i: number) => (i * 8) / 11

/** Una inclinación pequeña y fija para cada libro de la pila, como al apilarlos a mano. */
const tilt = (id: string) => {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return `${((Math.abs(h) % 5) - 2) * 1.2}deg`
}

const avgLabel = (n: number) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 1 })} de 5`

export function StatsPage({ onOpenBook }: { onOpenBook: (id: string) => void }) {
  const { state } = useLibrary()
  const [year, setYear] = useState(new Date().getFullYear())
  // Hacia dónde se cambió de año: la cifra entra desde ese lado.
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  const calm = useCalmReturn('estadisticas', year)
  const seals = useAchievements(state).list
  const go = (d: number) => {
    setDir(d > 0 ? 'next' : 'prev')
    setYear((y) => y + d)
  }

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
    const byLength = uniq.filter((b) => b.totalPages > 0).sort((a, b) => b.totalPages - a.totalPages)
    const longest = byLength[0]
    // Con un solo libro (o todos igual de largos) el más corto sería el mismo que el más largo.
    const last = byLength.at(-1)
    const shortest = last && last.totalPages < longest.totalPages ? last : undefined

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
      shortest,
    }
  }, [state, year])

  const maxPages = Math.max(1, ...data.pagesByMonth)
  const maxBooks = Math.max(1, ...data.booksByMonth.map((m) => m.length))

  return (
    <div className="stats-page" data-calm={calm || undefined}>
      <header className="page-head">
        <div>
          <h1>Estadísticas</h1>
          <a href="#/logros" className="carne-link">
            <SealMark size={18} />
            Carné de lectora: {seals.filter((a) => a.done).length} de {seals.length} sellos
          </a>
        </div>
        <div className="year-picker">
          <button type="button" className="icon-btn" onClick={() => go(-1)} aria-label="Año anterior">
            <Icon name="left" />
          </button>
          <strong aria-live="polite">
            <span key={year} className="year-picker__n" data-dir={dir ?? undefined}>
              {year}
            </span>
          </strong>
          <button type="button" className="icon-btn" onClick={() => go(1)} aria-label="Año siguiente" disabled={year >= new Date().getFullYear()}>
            <Icon name="right" />
          </button>
        </div>
      </header>

      <dl className="tiles">
        <Tile label="Libros terminados" value={data.finished.length} />
        <Tile label="Páginas leídas" value={data.pages} />
        <Tile label="Tiempo leyendo" value={data.minutes} format={(n) => (n >= 1 ? formatMinutes(Math.round(n)) : '0 min')} />
        <Tile label="Días con lectura" value={data.days} />
        <Tile label="Valoración media" value={data.avg} format={(n) => (data.avg ? avgLabel(Math.round(n * 10) / 10) : 'Sin valorar')} />
      </dl>

      {/* Lo de cada año se vuelve a montar al cambiarlo: el año nuevo se funde y sus barras crecen otra vez. */}
      <div key={year} className="stats-year">
        <section className="block chart">
          <header className="block__head">
            <h2>Páginas por mes</h2>
          </header>
          {data.pages === 0 ? (
            <p className="muted empty-line">Sin datos todavía.</p>
          ) : (
          <div className="bars" role="img" aria-label={`Páginas por mes en ${year}`}>
            {data.pagesByMonth.map((p, i) => (
              <div key={i} className="bars__col" style={{ '--i': step(i) } as CSSProperties} title={`${MONTHS_SHORT[i]}: ${p} páginas${data.minutesByMonth[i] ? `, ${formatMinutes(data.minutesByMonth[i])}` : ''}`}>
                <span className="bars__val">{p || ''}</span>
                <span className={`bars__bar${p ? '' : ' is-empty'}`} style={{ height: `${(p / maxPages) * 100}%` }} />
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
                    {list.map((f, j) => (
                      <button
                        key={f.book.id + f.date}
                        type="button"
                        data-vt-book={f.book.id}
                        onClick={() => onOpenBook(f.book.id)}
                        title={f.book.title}
                        aria-label={f.book.title}
                        style={{ '--i': Math.min(8, step(i) + j), '--tilt': tilt(f.book.id + f.date) } as CSSProperties}
                      >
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
          <Ranking title="Valoraciones" rows={data.ratings.map(([r, n]) => [String(r), n, <Stars key={r} n={r} />] as const)} />
        </div>

        {data.longest && (
          <p className="muted small stats-foot">
            El más largo de {year}: «{data.longest.title}», {data.longest.totalPages} páginas.
            {data.shortest && (
              <>
                <br />
                El más corto de {year}: «{data.shortest.title}», {data.shortest.totalPages} {data.shortest.totalPages === 1 ? 'página' : 'páginas'}.
              </>
            )}
          </p>
        )}
      </div>
    </div>
  )
}

function Tile({ label, value, format }: { label: string; value: number; format?: (n: number) => string }) {
  return (
    <div className="tile">
      <dt>{label}</dt>
      <dd>
        <CountUp value={value} format={format} />
      </dd>
    </div>
  )
}

/** La valoración con estrellas dibujadas (no con un carácter), y su número para quien no las ve. */
function Stars({ n }: { n: number }) {
  return (
    <span className="ranking__stars">
      {Array.from({ length: n }, (_, i) => (
        <Icon key={i} name="star" size={14} filled />
      ))}
      <span className="sr-only">{n === 1 ? '1 estrella' : `${n} estrellas`}</span>
    </span>
  )
}

function Ranking({ title, rows }: { title: string; rows: (readonly [string, number, ReactNode?])[] }) {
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
            .map(([k, n, label], i) => (
              <li key={k} style={{ '--i': Math.min(8, i), '--p': n / max } as CSSProperties}>
                <span className="ranking__label">{label ?? k}</span>
                <span className="ranking__bar">
                  <span />
                </span>
                <span className="ranking__n">{n}</span>
              </li>
            ))}
        </ul>
      )}
    </section>
  )
}
