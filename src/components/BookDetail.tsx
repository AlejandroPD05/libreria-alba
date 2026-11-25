import { useState } from 'react'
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

type Tab = 'registros' | 'notas' | 'resena' | 'datos'

export function BookDetail({ book, onBack }: { book: Book; onBack: () => void }) {
  const { state, dispatch } = useLibrary()
  const [tab, setTab] = useState<Tab>('registros')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [rereading, setRereading] = useState(false)
  const notes = state.notes.filter((n) => n.bookId === book.id)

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
          <span className={`status-pill status-pill--${book.status}`} role="status">{STATUS_LABEL[book.status]}</span>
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

          {book.status === 'terminado' && (
            <button type="button" className="btn btn--soft reread-btn" onClick={() => setRereading(true)}>
              ↻ Empezar relectura
            </button>
          )}
        </div>
      </div>

      <section className="detail__tabs">
        <div className="tabs" role="tablist">
          {(
            [
              ['registros', `Registros (${book.sessions.length})`],
              ['notas', `Notas (${notes.length})`],
              ['resena', 'Reseña'],
              ['datos', 'Datos'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>
              {label}
            </button>
          ))}
        </div>
        <div className="tabs__panel" role="tabpanel">
          {tab === 'registros' && <Sessions book={book} />}
          {tab === 'notas' && <BookNotes bookId={book.id} />}
          {tab === 'resena' && <Review key={book.id} book={book} />}
          {tab === 'datos' && <Data book={book} />}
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
    <section className="progress" aria-label="Progreso de lectura">
      <div className="progress__head">
        <strong className="progress__pct">{pct}% leído</strong>
        <span className="muted small">
          {shown} de {book.totalPages} páginas
        </span>
      </div>

      <input
        type="range"
        className="progress__slider"
        min={0}
        max={book.totalPages}
        value={shown}
        style={{ '--pct': `${pct}%` } as React.CSSProperties}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        onTouchEnd={commit}
        aria-label="Páginas leídas"
        aria-valuetext={`${shown} páginas, ${pct}%`}
      />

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
        <p className="progress__done">Terminado. ¡Bien leído!</p>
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

function Sessions({ book }: { book: Book }) {
  const { dispatch } = useLibrary()
  if (!book.sessions.length) return <p className="muted empty-line">Aún no hay registros. Suma páginas o usa el cronómetro.</p>
  return (
    <ul className="sessions">
      {book.sessions.map((s) => (
        <li key={s.id}>
          <span>{formatDate(s.date)}</span>
          <strong>{s.pages ? `+${s.pages} págs.` : 'Solo tiempo'}</strong>
          <span className="muted">{s.minutes ? formatMinutes(s.minutes) : ''}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Borrar este registro"
            title="Borrar (resta esas páginas)"
            onClick={() => dispatch({ type: 'removeSession', id: book.id, sessionId: s.id })}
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
