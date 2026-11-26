import { useRef, useState } from 'react'
import { Modal, ConfirmModal } from './Modal'
import { Icon } from './Icon'
import { useLibrary } from '../store'
import { NOTE_LABEL, NOTE_TYPES, type Note, type NoteType } from '../types'
import { formatDate } from '../utils'
import { pop } from './ficha/anim'
import { useSegmentThumb } from './formularios/useSegmentThumb'

export function NoteDialog({ bookId, note, onClose }: { bookId: string; note?: Note; onClose: () => void }) {
  const { dispatch } = useLibrary()
  const [type, setType] = useState<NoteType>(note?.type ?? 'cita')
  const [text, setText] = useState(note?.text ?? '')
  const [page, setPage] = useState(note?.page ? String(note.page) : '')
  const typeToggle = useSegmentThumb(type)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    const p = Number(page) > 0 ? Math.round(Number(page)) : undefined
    if (note) dispatch({ type: 'updateNote', id: note.id, patch: { type, text: t, page: p } })
    else dispatch({ type: 'addNote', bookId, noteType: type, text: t, page: p })
    onClose()
  }

  return (
    <Modal title={note ? 'Editar nota' : 'Nueva nota'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="segmented" role="radiogroup" aria-label="Tipo de nota" ref={typeToggle}>
          {NOTE_TYPES.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} className={type === t ? 'is-on' : ''} onClick={() => setType(t)}>
              {NOTE_LABEL[t]}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{type === 'cita' ? 'La cita, tal cual' : 'Texto'}</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={4000} className={type === 'cita' ? 'is-quote' : ''} />
        </label>
        <label className="field field--narrow">
          <span>Página (opcional)</span>
          <input type="number" inputMode="numeric" min={1} value={page} onChange={(e) => setPage(e.target.value)} />
        </label>
        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn" disabled={!text.trim()}>
            Guardar nota
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function NoteCard({ note, bookTitle, onOpenBook }: { note: Note; bookTitle?: string; onOpenBook?: () => void }) {
  const { dispatch } = useLibrary()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  // Una nota recién escrita (hace unos segundos) se posa en la lista al aparecer; las demás ya estaban.
  const [fresh] = useState(() => Date.now() - Date.parse(note.createdAt) < 4000)
  const heart = useRef<HTMLSpanElement>(null)

  return (
    <article className={`note note--${note.type}${fresh ? ' is-fresh' : ''}`}>
      <header className="note__head">
        <span className="note__type">{NOTE_LABEL[note.type]}</span>
        {note.page && <span className="muted small">p. {note.page}</span>}
        <span className="note__tools">
          <button
            type="button"
            className={`icon-btn${note.favorite ? ' is-fav' : ''}`}
            aria-pressed={note.favorite}
            aria-label={note.favorite ? 'Quitar de favoritas' : 'Marcar como favorita'}
            onClick={() => {
              dispatch({ type: 'updateNote', id: note.id, patch: { favorite: !note.favorite } })
              // Al marcarla, el corazón salta; al quitarla, solo se encoge un poco y vuelve.
              pop(heart.current, note.favorite ? 0.85 : 0.5, note.favorite ? 200 : 420)
            }}
          >
            <span className="note__heart" ref={heart}>
              <Icon name="heart" size={17} filled={note.favorite} />
            </span>
          </button>
          <button type="button" className="icon-btn" aria-label="Editar nota" onClick={() => setEditing(true)}>
            <Icon name="edit" size={17} />
          </button>
          <button type="button" className="icon-btn" aria-label="Borrar nota" onClick={() => setDeleting(true)}>
            <Icon name="trash" size={17} />
          </button>
        </span>
      </header>
      {note.type === 'cita' ? <blockquote>{note.text}</blockquote> : <p>{note.text}</p>}
      <footer className="note__foot muted small">
        {bookTitle && onOpenBook && (
          <button type="button" className="link-btn" onClick={onOpenBook}>
            {bookTitle}
          </button>
        )}
        <span>{formatDate(note.createdAt)}</span>
      </footer>
      {editing && <NoteDialog bookId={note.bookId} note={note} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmModal
          title="Borrar nota"
          message="La nota se borrará. No se puede deshacer."
          confirmLabel="Borrar"
          onConfirm={() => dispatch({ type: 'deleteNote', id: note.id })}
          onClose={() => setDeleting(false)}
        />
      )}
    </article>
  )
}
