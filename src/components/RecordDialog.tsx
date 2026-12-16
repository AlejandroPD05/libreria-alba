import { useState } from 'react'
import { Modal } from './Modal'
import { useLibrary } from '../store'
import { keyToIso, todayKey } from '../utils'
import { useSegmentThumb } from './formularios/useSegmentThumb'

/** Registrar una sesión de lectura: hasta qué página se ha llegado (o cuántas se han leído), minutos y fecha. */
export function RecordDialog({
  bookId,
  initialMinutes,
  onClose,
}: {
  bookId: string
  initialMinutes?: number
  onClose: () => void
}) {
  const { state, dispatch } = useLibrary()
  const book = state.books.find((b) => b.id === bookId)
  const [mode, setMode] = useState<'sumar' | 'hasta'>('hasta')
  const [value, setValue] = useState('')
  const [minutes, setMinutes] = useState(initialMinutes ? String(initialMinutes) : '')
  const [date, setDate] = useState(todayKey())
  const modeToggle = useSegmentThumb(mode)

  if (!book) return null
  const left = book.totalPages - book.pagesRead
  const n = Number(value) || 0
  // Sin página escrita no se suma nada: así se pueden registrar solo los minutos.
  const pages = mode === 'sumar' || value === '' ? n : n - book.pagesRead
  const mins = Number(minutes) || 0
  const valid = (pages > 0 || mins > 0) && pages >= 0 && Number.isFinite(pages)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const at = date === todayKey() ? new Date().toISOString() : keyToIso(date)
    dispatch({ type: 'addSession', id: book.id, pages: Math.min(pages, left), minutes: mins || undefined, date: at })
    onClose()
  }

  return (
    <Modal title="Registrar lectura" onClose={onClose}>
      <p className="muted small modal__sub">
        {book.title}. Vas por la página {book.pagesRead} de {book.totalPages}.
      </p>
      <form className="form" onSubmit={submit}>
        <div className="segmented" role="radiogroup" aria-label="Cómo indicar las páginas" ref={modeToggle}>
          <button type="button" role="radio" aria-checked={mode === 'hasta'} className={mode === 'hasta' ? 'is-on' : ''} onClick={() => setMode('hasta')}>
            Hasta la página
          </button>
          <button type="button" role="radio" aria-checked={mode === 'sumar'} className={mode === 'sumar' ? 'is-on' : ''} onClick={() => setMode('sumar')}>
            Páginas leídas
          </button>
        </div>
        <div className="field-row">
          <label className="field">
            <span>{mode === 'sumar' ? 'Páginas' : 'He llegado a la página'}</span>
            <input
              type="number"
              inputMode="numeric"
              min={mode === 'sumar' ? 1 : book.pagesRead}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={mode === 'sumar' ? '20' : String(Math.min(book.totalPages, book.pagesRead + 20))}
            />
          </label>
          <label className="field">
            <span>Minutos (opcional)</span>
            <input type="number" inputMode="numeric" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Fecha</span>
          <input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value || todayKey())} />
        </label>
        {pages > left && <p className="muted small field--appear">Solo quedan {left} páginas; se sumarán {left} y el libro quedará terminado.</p>}
        {mode === 'hasta' && n > 0 && pages < 0 && <p className="error field--appear">Esa página es anterior a la que llevas.</p>}
        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn" disabled={!valid}>
            Guardar registro
          </button>
        </div>
      </form>
    </Modal>
  )
}
