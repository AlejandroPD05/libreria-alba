import { useRef, useState } from 'react'
import { Modal } from './Modal'
import { Stars, Stepper } from './Bits'
import { useLibrary } from '../store'
import { FORMAT_LABEL, STATUSES, STATUS_LABEL, type Book, type BookDraft, type BookFormat, type ReadingStatus } from '../types'
import { SPINE_COLORS, dayKey, fileToDataUrl, keyToIso, pickColor, searchOpenLibrary, todayKey, uid, type OpenLibraryHit } from '../utils'

interface Props {
  shelfId?: string
  book?: Book
  initialStatus?: ReadingStatus
  onClose: () => void
  onCreated?: (id: string) => void
}

export function BookForm({ shelfId, book, initialStatus, onClose, onCreated }: Props) {
  const { state, dispatch } = useLibrary()
  const [title, setTitle] = useState(book?.title ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [totalPages, setTotalPages] = useState(book ? String(book.totalPages) : '')
  const [pagesRead, setPagesRead] = useState(book ? String(book.pagesRead) : '0')
  const [status, setStatus] = useState<ReadingStatus>(book?.status ?? initialStatus ?? 'por-leer')
  const [rereads, setRereads] = useState(book?.rereads ?? 0)
  const [rating, setRating] = useState(book?.rating)
  const [color, setColor] = useState(book?.color ?? '')
  const [coverFront, setCoverFront] = useState(book?.coverFront)
  const [coverBack, setCoverBack] = useState(book?.coverBack)
  const [synopsis, setSynopsis] = useState(book?.synopsis ?? '')
  const [shelfIds, setShelfIds] = useState<string[]>(book?.shelfIds ?? (shelfId ? [shelfId] : []))
  const [format, setFormat] = useState<BookFormat>(book?.format ?? 'papel')
  const [owned, setOwned] = useState(book?.owned ?? true)
  const [publisher, setPublisher] = useState(book?.publisher ?? '')
  const [year, setYear] = useState(book?.year ? String(book.year) : '')
  const [isbn, setIsbn] = useState(book?.isbn ?? '')
  const [startDate, setStartDate] = useState(book?.startedAt ? dayKey(book.startedAt) : '')
  const [endDate, setEndDate] = useState(book?.finishedAt ? dayKey(book.finishedAt) : '')
  const [error, setError] = useState<string | null>(null)

  const total = Number(totalPages)
  const tracksPages = status === 'leyendo' || status === 'pausado' || status === 'abandonado'
  const read = status === 'terminado' ? total : tracksPages ? Number(pagesRead) : book && status !== 'deseado' && status !== 'por-leer' ? book.pagesRead : 0
  const valid = title.trim() && Number.isInteger(total) && total > 0 && read >= 0 && read <= total

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const finalStatus: ReadingStatus = status === 'leyendo' && read >= total ? 'terminado' : status
    const draft: BookDraft = {
      shelfIds,
      title: title.trim(),
      author: author.trim(),
      totalPages: total,
      pagesRead: finalStatus === 'terminado' ? total : read,
      status: finalStatus,
      rereads,
      rating,
      review: book?.review,
      color: color || pickColor(title),
      coverFront,
      coverBack,
      synopsis: synopsis.trim() || undefined,
      format,
      owned,
      publisher: publisher.trim() || undefined,
      year: Number(year) > 0 ? Math.round(Number(year)) : undefined,
      isbn: isbn.trim() || undefined,
      startedAt: startDate ? keyToIso(startDate) : undefined,
      finishedAt: finalStatus === 'terminado' && endDate ? keyToIso(endDate) : undefined,
    }
    if (book) {
      dispatch({ type: 'updateBook', id: book.id, patch: draft })
      onClose()
    } else {
      const id = uid()
      dispatch({ type: 'addBook', draft, id })
      onClose()
      onCreated?.(id)
    }
  }

  const fillFrom = (hit: OpenLibraryHit) => {
    setTitle(hit.title)
    setAuthor(hit.author)
    if (hit.pages) setTotalPages(String(hit.pages))
    if (hit.cover) setCoverFront(hit.cover)
    if (hit.year) setYear(String(hit.year))
    if (hit.publisher) setPublisher(hit.publisher)
  }

  const toggleShelf = (id: string) => setShelfIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  return (
    <Modal title={book ? 'Editar libro' : 'Añadir libro'} onClose={onClose} wide>
      {!book && <OpenLibrarySearch onPick={fillFrom} />}
      <form onSubmit={submit} className="form form--grid">
        <div className="form__covers">
          <CoverInput label="Portada" value={coverFront} onChange={setCoverFront} onError={setError} />
          <CoverInput label="Contraportada" value={coverBack} onChange={setCoverBack} onError={setError} />
        </div>

        <div className="form__fields">
          <label className="field">
            <span>Título *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} />
          </label>
          <label className="field">
            <span>Autor/a</span>
            <input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={160} />
          </label>

          <div className="field-row field-row--3">
            <label className="field">
              <span>Páginas *</span>
              <input type="number" inputMode="numeric" min={1} step={1} value={totalPages} onChange={(e) => setTotalPages(e.target.value)} required />
            </label>
            <label className="field">
              <span>Formato</span>
              <select value={format} onChange={(e) => setFormat(e.target.value as BookFormat)}>
                {(Object.keys(FORMAT_LABEL) as BookFormat[]).map((f) => (
                  <option key={f} value={f}>
                    {FORMAT_LABEL[f]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field field--check">
              <input type="checkbox" checked={owned} onChange={(e) => setOwned(e.target.checked)} />
              <span>Lo tengo</span>
            </label>
          </div>

          <fieldset className="field">
            <legend>Estado</legend>
            <div className="chips">
              {STATUSES.map((s) => (
                <button key={s} type="button" className={`chip${status === s ? ' is-on' : ''}`} aria-pressed={status === s} onClick={() => setStatus(s)}>
                  {STATUS_LABEL[s]}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field-row field-row--3">
            {tracksPages && (
              <label className="field">
                <span>Páginas leídas</span>
                <input type="number" inputMode="numeric" min={0} max={total || undefined} value={pagesRead} onChange={(e) => setPagesRead(e.target.value)} />
              </label>
            )}
            {status !== 'deseado' && status !== 'por-leer' && (
              <label className="field">
                <span>Empezado</span>
                <input type="date" value={startDate} max={todayKey()} onChange={(e) => setStartDate(e.target.value)} />
              </label>
            )}
            {status === 'terminado' && (
              <label className="field">
                <span>Terminado</span>
                <input type="date" value={endDate} max={todayKey()} onChange={(e) => setEndDate(e.target.value)} />
              </label>
            )}
          </div>

          <div className="field-row">
            <div className="field">
              <span>Valoración</span>
              <Stars value={rating} onChange={setRating} />
            </div>
            <div className="field">
              <span>Veces releído</span>
              <Stepper value={rereads} onChange={setRereads} />
            </div>
          </div>

          {state.shelves.length > 0 && (
            <fieldset className="field">
              <legend>Estanterías</legend>
              <div className="chips">
                {state.shelves.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip${shelfIds.includes(s.id) ? ' is-on' : ''}`}
                    aria-pressed={shelfIds.includes(s.id)}
                    onClick={() => toggleShelf(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div className="field">
            <span>Color del lomo</span>
            <div className="swatches">
              {SPINE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch${(color || pickColor(title)) === c ? ' is-on' : ''}`}
                  style={{ background: c }}
                  aria-label={`Color ${c}`}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>

          <details className="more-fields" open={!!(book?.publisher || book?.isbn || book?.year)}>
            <summary>Más datos (editorial, año, ISBN)</summary>
            <div className="field-row field-row--3">
              <label className="field">
                <span>Editorial</span>
                <input value={publisher} onChange={(e) => setPublisher(e.target.value)} maxLength={120} />
              </label>
              <label className="field">
                <span>Año</span>
                <input type="number" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
              </label>
              <label className="field">
                <span>ISBN</span>
                <input value={isbn} onChange={(e) => setIsbn(e.target.value)} maxLength={20} />
              </label>
            </div>
          </details>

          <label className="field">
            <span>Sinopsis (se ve en la contraportada si no hay foto)</span>
            <textarea value={synopsis} onChange={(e) => setSynopsis(e.target.value)} rows={3} maxLength={1500} />
          </label>

          {error && <p className="error">{error}</p>}
          {read > total && total > 0 && <p className="error">Las páginas leídas no pueden superar el total.</p>}

          <div className="form-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn" disabled={!valid}>
              {book ? 'Guardar cambios' : 'Añadir a la biblioteca'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

function CoverInput({
  label,
  value,
  onChange,
  onError,
}: {
  label: string
  value?: string
  onChange: (v: string | undefined) => void
  onError: (e: string | null) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="cover-input">
      <button type="button" className="cover-input__drop" onClick={() => input.current?.click()} aria-label={`Elegir ${label.toLowerCase()}`}>
        {value ? (
          <img src={value} alt="" />
        ) : (
          <span>
            ＋<br />
            {label}
          </span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            onChange(await fileToDataUrl(f))
            onError(null)
          } catch (err) {
            onError((err as Error).message)
          }
        }}
      />
      {value && (
        <button type="button" className="link-btn" onClick={() => onChange(undefined)}>
          Quitar
        </button>
      )}
    </div>
  )
}

function OpenLibrarySearch({ onPick }: { onPick: (h: OpenLibraryHit) => void }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<OpenLibraryHit[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  const search = async () => {
    if (!q.trim()) return
    setLoading(true)
    setError(null)
    try {
      setHits(await searchOpenLibrary(q.trim()))
    } catch (err) {
      setHits(null)
      setError(`No se pudo buscar: ${(err as Error).message}. Puedes rellenarlo a mano.`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="ol-search">
      <div className="ol-search__bar">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              search()
            }
          }}
          placeholder="Busca por título, autor o ISBN…"
          aria-label="Buscar libro en Open Library"
        />
        <button type="button" className="btn btn--soft" onClick={search} disabled={loading || !q.trim()}>
          {loading ? 'Buscando…' : 'Buscar'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {hits && hits.length === 0 && <p className="muted small">Sin resultados. Rellénalo a mano abajo.</p>}
      {hits && hits.length > 0 && (
        <ul className="ol-search__hits">
          {hits.map((h) => (
            <li key={h.key}>
              <button
                type="button"
                className={picked === h.key ? 'is-on' : ''}
                onClick={() => {
                  setPicked(h.key)
                  onPick(h)
                }}
              >
                {h.cover ? <img src={h.cover.replace('-L.', '-S.')} alt="" loading="lazy" /> : <span className="ol-noimg">❦</span>}
                <span>
                  <strong>{h.title}</strong>
                  <small>
                    {h.author || 'Autor desconocido'}
                    {h.year ? ` · ${h.year}` : ''}
                    {h.pages ? ` · ${h.pages} págs.` : ''}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">Datos de Open Library. Revisa las páginas: cambian según la edición.</p>
    </div>
  )
}
