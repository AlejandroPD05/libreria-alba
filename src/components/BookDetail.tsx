import { useLayoutEffect, useRef, useState } from 'react'
import { reducedMotion } from '../motion'
import { useLibrary } from '../store'
import { FORMAT_LABEL, NOTE_LABEL, NOTE_TYPES, STATUSES, STATUS_LABEL, type Book, type NoteType, type ReadingStatus } from '../types'
import { formatDate, formatMinutes, percent } from '../utils'
import { Book3D } from './Book3D'
import { BookForm } from './BookForm'
import { Stars, Stepper } from './Bits'
import { ConfirmModal } from './Modal'
import { Icon } from './Icon'
import { RecordDialog } from './RecordDialog'
import { NoteCard, NoteDialog } from './Notes'
import { useTimer } from './Timer'
import { useCountUp } from './inicio/useCountUp'
import { cssMs, cssVar } from './ficha/anim'
import { useInk } from './ficha/useInk'
import { CustomizeDialog, RibbonGlyph } from './rewards/CustomizeDialog'

type Tab = 'registros' | 'notas' | 'resena' | 'datos'
const TABS: Tab[] = ['registros', 'notas', 'resena', 'datos']

export function BookDetail({ book, onBack }: { book: Book; onBack: () => void }) {
  const { state, dispatch } = useLibrary()
  const [tab, setTab] = useState<Tab>('registros')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [rereading, setRereading] = useState(false)
  const [customizing, setCustomizing] = useState(false)
  const notes = state.notes.filter((n) => n.bookId === book.id)
  const tabs = useInk(tab)
  // El panel entra desde el lado de la pestaña nueva: por la derecha si avanzas, por la izquierda si vuelves.
  const [tabDir, setTabDir] = useState<'next' | 'prev'>('next')
  const pickTab = (t: Tab) => {
    setTabDir(TABS.indexOf(t) >= TABS.indexOf(tab) ? 'next' : 'prev')
    setTab(t)
  }

  // La etiqueta de estado da un pequeño salto cuando cambia mientras miras la ficha.
  const pill = useRef<HTMLSpanElement>(null)
  const pillStatus = useRef(book.status)
  useLayoutEffect(() => {
    if (pillStatus.current === book.status) return
    pillStatus.current = book.status
    if (reducedMotion()) return
    pill.current?.animate([{ transform: 'scale(0.82)', opacity: 0.4 }], { duration: cssMs('--dur-medium', 320), easing: cssVar('--ease-pop') || 'ease-out' })
  }, [book.status])

  return (
    <main className="detail">
      <nav className="detail__nav">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onBack}>
          <Icon name="back" size={16} /> Volver
        </button>
      </nav>

      <div className="detail__card">
        <Book3D book={book} />

        <div className="detail__info">
          <h1>{book.title}</h1>
          <p className="detail__author">{book.author || 'Autor desconocido'}</p>
          <span ref={pill} className={`status-pill status-pill--${book.status}`} role="status">{STATUS_LABEL[book.status]}</span>
          <Stars value={book.rating} onChange={(v) => dispatch({ type: 'updateBook', id: book.id, patch: { rating: v } })} />

          <ProgressPanel book={book} />

          <div className="detail__meta">
            <label className="meta-box">
              <span className="muted small">Estado</span>
              <select
                value={book.status}
                onChange={(e) => dispatch({ type: 'setStatus', id: book.id, status: e.target.value as ReadingStatus })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <div className="meta-box">
              <span className="muted small">Veces releído</span>
              <Stepper value={book.rereads} onChange={(v) => dispatch({ type: 'setRereads', id: book.id, rereads: v })} />
            </div>
            {book.startedAt && (
              <div className="meta-box">
                <span className="muted small">Empezado</span>
                <strong>{formatDate(book.startedAt)}</strong>
              </div>
            )}
            {book.finishedAt && (
              <div className="meta-box">
                <span className="muted small">Terminado</span>
                <strong>{formatDate(book.finishedAt)}</strong>
              </div>
            )}
          </div>

          <div className="rw-row">
            <button type="button" className="btn btn--soft rw-open" onClick={() => setCustomizing(true)}>
              <RibbonGlyph /> Personalizar
            </button>
            {book.status === 'terminado' && (
              <button type="button" className="btn btn--soft reread-btn" onClick={() => setRereading(true)}>
                <Icon name="reread" size={16} /> Empezar relectura
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="detail__tabs">
        <div className="tabs" role="tablist" ref={tabs}>
          {(
            [
              ['registros', `Registros (${book.sessions.length})`],
              ['notas', `Notas (${notes.length})`],
              ['resena', 'Reseña'],
              ['datos', 'Datos'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => pickTab(t)}>
              {label}
            </button>
          ))}
          <span className="tabs__ink" aria-hidden />
        </div>
        <div className="tabs__panel" role="tabpanel" data-dir={tabDir}>
          <div key={tab} className="tabs__view">
            {tab === 'registros' && <Sessions book={book} />}
            {tab === 'notas' && <BookNotes bookId={book.id} />}
            {tab === 'resena' && <Review key={book.id} book={book} />}
            {tab === 'datos' && <Data book={book} />}
          </div>
        </div>
      </section>

      <div className="detail__actions">
        <button type="button" className="btn btn--ghost" onClick={() => setEditing(true)}>
          <Icon name="edit" size={16} /> Editar libro
        </button>
        <button type="button" className="btn btn--ghost btn--danger-text" onClick={() => setDeleting(true)}>
          <Icon name="trash" size={16} /> Borrar
        </button>
      </div>

      {editing && <BookForm book={book} onClose={() => setEditing(false)} />}
      {customizing && <CustomizeDialog book={book} onClose={() => setCustomizing(false)} />}
      {rereading && (
        <ConfirmModal
          title="Empezar relectura"
          message={`El contador de relecturas pasará a ${book.rereads + 1} y el progreso volverá a 0. Los registros y notas se conservan.`}
          confirmLabel="Empezar"
          onConfirm={() => dispatch({ type: 'startReread', id: book.id })}
          onClose={() => setRereading(false)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Borrar libro"
          message={`Se borrará «${book.title}» con sus registros y notas. No se puede deshacer.`}
          confirmLabel="Borrar"
          onConfirm={() => {
            dispatch({ type: 'deleteBook', id: book.id })
            onBack()
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </main>
  )
}

function ProgressPanel({ book }: { book: Book }) {
  const { dispatch } = useLibrary()
  const { timer, start } = useTimer()
  const [pages, setPages] = useState('')
  const [recording, setRecording] = useState(false)
  // Mientras se arrastra la barra solo cambia la vista; se guarda al soltar (una escritura, no cien).
  const [draft, setDraft] = useState<number | null>(null)
  const shown = draft ?? book.pagesRead
  const pct = percent(shown, book.totalPages)
  // La cifra cuenta hasta el nuevo porcentaje; mientras arrastras la barra sigue al dedo sin retraso.
  const counted = Math.round(useCountUp(pct, { duration: draft !== null ? 0 : 460 }))
  const done = book.status === 'terminado'
  // El sello solo se estampa si el libro se termina durante esta visita; si ya lo estaba, ya está puesto.
  const [seen, setSeen] = useState({ status: book.status, press: 0 })
  if (seen.status !== book.status) setSeen({ status: book.status, press: book.status === 'terminado' ? seen.press + 1 : seen.press })
  const commit = () => {
    if (draft !== null && draft !== book.pagesRead) dispatch({ type: 'setPages', id: book.id, pages: draft })
    setDraft(null)
  }
  const left = book.totalPages - book.pagesRead
  const n = Number(pages)
  const canAdd = Number.isInteger(n) && n > 0 && left > 0

  // Velocidad a partir de las sesiones con páginas y minutos.
  const timed = book.sessions.filter((s) => s.minutes && s.pages)
  const tPages = timed.reduce((a, s) => a + s.pages, 0)
  const tMin = timed.reduce((a, s) => a + (s.minutes ?? 0), 0)
  const pph = tMin > 0 ? (tPages / tMin) * 60 : 0

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canAdd) return
    dispatch({ type: 'addSession', id: book.id, pages: n })
    setPages('')
  }

  return (
    <section className={`progress${done ? ' is-done' : ''}${seen.press ? ' is-stamped' : ''}`} aria-label="Progreso de lectura">
      <div className="progress__head">
        <strong className="progress__pct">{counted}% leído</strong>
        <span className="muted small">
          {shown} de {book.totalPages} páginas
        </span>
      </div>

      <div className={`progress__track${draft !== null ? ' is-dragging' : ''}`} style={{ '--p': pct / 100 } as React.CSSProperties}>
        <span className="progress__rail" aria-hidden>
          <span className="progress__fill" />
        </span>
        <input
          type="range"
          className="progress__slider"
          min={0}
          max={book.totalPages}
          value={shown}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
          onTouchEnd={commit}
          aria-label="Páginas leídas"
          aria-valuetext={`${shown} páginas, ${pct}%`}
        />
      </div>

      {left > 0 ? (
        <form className="progress__add" onSubmit={add}>
          <label>
            <span>He leído</span>
            <input type="number" inputMode="numeric" min={1} value={pages} onChange={(e) => setPages(e.target.value)} placeholder="nº" />
            <span>páginas</span>
          </label>
          <button type="submit" className="btn btn--sm" disabled={!canAdd}>
            Sumar
          </button>
          <span className="progress__more">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRecording(true)}>
              <Icon name="feather" size={16} /> Registro completo
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => start(book.id)}
              disabled={timer?.bookId === book.id}
              title={timer && timer.bookId !== book.id ? 'Sustituye al cronómetro en marcha' : undefined}
            >
              <Icon name="timer" size={16} /> {timer?.bookId === book.id ? 'Cronometrando…' : 'Cronómetro'}
            </button>
          </span>
        </form>
      ) : (
        <div className="progress__done">
          <p>Terminado. ¡Bien leído!</p>
          {done && <DueStamp key={seen.press} date={book.finishedAt} press={seen.press > 0} />}
        </div>
      )}

      {pph > 0 && left > 0 && (
        <p className="muted small progress__speed">
          Ritmo: {Math.round(pph)} páginas por hora. Te quedan unas {formatMinutes((left / pph) * 60)}.
        </p>
      )}
      {recording && <RecordDialog bookId={book.id} onClose={() => setRecording(false)} />}
    </section>
  )
}

/** Sello de biblioteca con la fecha en que se terminó. `press`: se estampa ahora, con su golpe. */
function DueStamp({ date, press }: { date?: string; press: boolean }) {
  return (
    <span className={`stamp${press ? ' is-pressing' : ''}`} role="img" aria-label={date ? `Terminado el ${formatDate(date)}` : 'Terminado'}>
      <span className="stamp__word">Terminado</span>
      {date && <span className="stamp__date">{formatDate(date)}</span>}
    </span>
  )
}

function Sessions({ book }: { book: Book }) {
  const { dispatch } = useLibrary()
  const list = useRef<HTMLUListElement>(null)
  // Los registros que ya estaban al abrir la pestaña no se animan; los que llegan después, sí.
  const [known] = useState(() => new Set(book.sessions.map((s) => s.id)))
  const [leaving, setLeaving] = useState<string[]>([])
  const tops = useRef(new Map<string, number>())

  // FLIP: cuando entra o sale un registro, los demás se deslizan a su sitio en vez de saltar.
  useLayoutEffect(() => {
    const ul = list.current
    const next = new Map<string, number>()
    const rows = ul ? ([...ul.children] as HTMLElement[]) : []
    for (const li of rows) next.set(li.dataset.id ?? '', li.offsetTop)
    if (!reducedMotion()) {
      const duration = cssMs('--dur-medium', 320)
      const easing = cssVar('--ease-out') || 'ease-out'
      for (const li of rows) {
        const before = tops.current.get(li.dataset.id ?? '')
        const now = next.get(li.dataset.id ?? '')
        if (before !== undefined && now !== undefined && before !== now) {
          li.animate([{ transform: `translateY(${before - now}px)` }, { transform: 'none' }], { duration, easing })
        }
      }
    }
    tops.current = next
  })

  // Primero se desvanece y después se borra de verdad (y la barra devuelve esas páginas). El borrado no
  // depende de la animación: si cambias de pestaña a medias, se borra igual.
  const remove = (id: string) => {
    if (reducedMotion()) return dispatch({ type: 'removeSession', id: book.id, sessionId: id })
    setLeaving((l) => [...l, id])
    window.setTimeout(() => dispatch({ type: 'removeSession', id: book.id, sessionId: id }), cssMs('--dur-short', 200))
  }

  if (!book.sessions.length) return <p className="muted empty-line">Aún no hay registros. Suma páginas o usa el cronómetro.</p>
  return (
    <ul className="sessions" ref={list}>
      {book.sessions.map((s) => (
        <li
          key={s.id}
          data-id={s.id}
          className={leaving.includes(s.id) ? 'is-leaving' : known.has(s.id) ? undefined : 'is-new'}
        >
          <span>{formatDate(s.date)}</span>
          <strong>{s.pages ? `+${s.pages} págs.` : 'Solo tiempo'}</strong>
          <span className="muted">{s.minutes ? formatMinutes(s.minutes) : ''}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Borrar este registro"
            title="Borrar (resta esas páginas)"
            disabled={leaving.includes(s.id)}
            onClick={() => remove(s.id)}
          >
            <Icon name="close" size={15} />
          </button>
        </li>
      ))}
    </ul>
  )
}

function BookNotes({ bookId }: { bookId: string }) {
  const { state } = useLibrary()
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState<NoteType | 'todas'>('todas')
  const notes = state.notes.filter((n) => n.bookId === bookId && (filter === 'todas' || n.type === filter))
  return (
    <div className="book-notes">
      <div className="book-notes__bar">
        <div className="chips">
          {(['todas', ...NOTE_TYPES] as const).map((t) => (
            <button key={t} type="button" className={`chip${filter === t ? ' is-on' : ''}`} onClick={() => setFilter(t)}>
              {t === 'todas' ? 'Todas' : NOTE_LABEL[t]}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--sm" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Nota
        </button>
      </div>
      {notes.length === 0 ? (
        <p className="muted empty-line">Sin notas todavía. Guarda citas, resúmenes o lo que te haga pensar.</p>
      ) : (
        <div className="notes-list">
          {notes.map((n) => (
            <NoteCard key={n.id} note={n} />
          ))}
        </div>
      )}
      {adding && <NoteDialog bookId={bookId} onClose={() => setAdding(false)} />}
    </div>
  )
}

function Review({ book }: { book: Book }) {
  const { dispatch } = useLibrary()
  const [text, setText] = useState(book.review ?? '')
  const dirty = text !== (book.review ?? '')
  return (
    <div className="review">
      <div className="review__stars">
        <span className="muted small">Tu valoración</span>
        <Stars value={book.rating} size={28} onChange={(v) => dispatch({ type: 'updateBook', id: book.id, patch: { rating: v } })} />
      </div>
      <textarea
        className="review__text"
        rows={7}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="¿Qué te ha parecido? ¿A quién se lo recomendarías?"
        aria-label="Reseña"
      />
      <div className="form-actions">
        <button type="button" className="btn" disabled={!dirty} onClick={() => dispatch({ type: 'updateBook', id: book.id, patch: { review: text.trim() || undefined } })}>
          {dirty ? 'Guardar reseña' : 'Guardada'}
        </button>
      </div>
    </div>
  )
}

function Data({ book }: { book: Book }) {
  const { state } = useLibrary()
  const shelves = state.shelves.filter((s) => book.shelfIds.includes(s.id)).map((s) => s.name)
  const minutes = book.sessions.reduce((a, s) => a + (s.minutes ?? 0), 0)
  const rows: [string, string | undefined][] = [
    ['Estanterías', shelves.join(', ') || 'Ninguna'],
    ['Formato', FORMAT_LABEL[book.format]],
    ['En propiedad', book.owned ? 'Sí' : 'No'],
    ['Editorial', book.publisher],
    ['Año', book.year ? String(book.year) : undefined],
    ['ISBN', book.isbn],
    ['Idioma', book.language],
    ['Añadido', formatDate(book.createdAt)],
    ['Veces terminado', String(book.finishes.length)],
    ['Tiempo registrado', minutes ? formatMinutes(minutes) : undefined],
  ]
  return (
    <dl className="data-list">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      {book.synopsis && (
        <div className="data-list__wide">
          <dt>Sinopsis</dt>
          <dd>{book.synopsis}</dd>
        </div>
      )}
    </dl>
  )
}
