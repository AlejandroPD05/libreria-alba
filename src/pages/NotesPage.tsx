import { useCalmReturn } from '../motion'
import { useState } from 'react'
import { useLibrary } from '../store'
import { NOTE_LABEL, NOTE_TYPES, type NoteType } from '../types'
import { NoteCard, NoteDialog } from '../components/Notes'
import { Icon } from '../components/Icon'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function NotesPage({ onOpenBook }: { onOpenBook: (id: string) => void }) {
  const { state } = useLibrary()
  const [filter, setFilter] = useState<NoteType | 'todas' | 'favoritas'>('todas')
  const [query, setQuery] = useState('')
  const [pickBook, setPickBook] = useState(false)
  const [newFor, setNewFor] = useState<string | null>(null)
  const calm = useCalmReturn('cuaderno', filter, query)
  const titles = new Map(state.books.map((b) => [b.id, b.title]))
  const q = norm(query.trim())

  const notes = state.notes.filter(
    (n) =>
      (filter === 'todas' || (filter === 'favoritas' ? n.favorite : n.type === filter)) &&
      (!q || norm(`${n.text} ${titles.get(n.bookId) ?? ''}`).includes(q)),
  )

  return (
    <div className="notes-page" data-calm={calm || undefined}>
      <header className="page-head">
        <div>
          <h1>Cuaderno</h1>
          <p className="page-head__meta">
            {state.notes.length} {state.notes.length === 1 ? 'anotación' : 'anotaciones'}
          </p>
        </div>
        {state.books.length > 0 && (
          <div className="page-head__actions">
            {pickBook ? (
              <select
                className="notes-pick"
                autoFocus
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) setNewFor(e.target.value)
                  setPickBook(false)
                }}
                onBlur={() => setPickBook(false)}
                aria-label="Libro de la nota"
              >
                <option value="" disabled>
                  ¿De qué libro?
                </option>
                {state.books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            ) : (
              <button type="button" className="btn" onClick={() => setPickBook(true)}>
                <Icon name="plus" size={17} /> Nueva nota
              </button>
            )}
          </div>
        )}
      </header>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en tus notas" aria-label="Buscar en las notas" />
        </label>
        <div className="chips toolbar__status">
          {(['todas', 'favoritas', ...NOTE_TYPES] as const).map((t) => (
            <button key={t} type="button" className={`chip${filter === t ? ' is-on' : ''}`} aria-pressed={filter === t} onClick={() => setFilter(t)}>
              {t === 'todas' ? 'Todas' : t === 'favoritas' ? 'Favoritas' : NOTE_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="empty">
          <p className="empty__orn" aria-hidden="true">
            ❧
          </p>
          <h2>{state.notes.length ? 'Nada por aquí' : 'El cuaderno está en blanco'}</h2>
          <p className="muted">
            {state.notes.length ? 'Ninguna nota coincide con el filtro.' : 'Guarda citas, resúmenes, pensamientos y preguntas desde la ficha de cada libro.'}
          </p>
        </div>
      ) : (
        // Con cada filtro las tarjetas se montan de nuevo y vuelven a posarse, una tras otra.
        <div className="notes-list notes-list--masonry" key={filter}>
          {notes.map((n) => (
            <NoteCard key={n.id} note={n} bookTitle={titles.get(n.bookId)} onOpenBook={() => onOpenBook(n.bookId)} />
          ))}
        </div>
      )}
      {newFor && <NoteDialog bookId={newFor} onClose={() => setNewFor(null)} />}
    </div>
  )
}
