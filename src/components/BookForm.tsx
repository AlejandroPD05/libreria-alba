import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { Modal } from './Modal'
import { Icon } from './Icon'
import { Stars, Stepper } from './Bits'
import { useLibrary } from '../store'
import { FORMAT_LABEL, STATUSES, STATUS_LABEL, type Book, type BookDraft, type BookFormat, type ReadingStatus } from '../types'
import { SPINE_COLORS, dayKey, fileToDataUrl, keyToIso, pickColor, spineColorFrom, todayKey, uid, urlToDataUrl } from '../utils'
import { fetchBookDetails, googleBooksEnabled, isPartialIsbn, looksLikeIsbn, searchBooks, thumbUrl, type BookDetails, type BookHit } from '../books-api'
import { Autofill, NO_WAVE, useChangeCount, waveAttrs, type FillWave } from './formularios/Autofill'

/** Orden en que se ven los campos que rellena el buscador: así se encienden, de arriba abajo. */
const FILL_ORDER = ['title', 'author', 'totalPages', 'coverFront', 'color', 'publisher', 'year', 'isbn', 'language', 'synopsis'] as const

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
  const [language, setLanguage] = useState(book?.language ?? '')
  const [moreOpen, setMoreOpen] = useState(!!(book?.publisher || book?.isbn || book?.year || book?.language))
  const [startDate, setStartDate] = useState(book?.startedAt ? dayKey(book.startedAt) : '')
  const [endDate, setEndDate] = useState(book?.finishedAt ? dayKey(book.finishedAt) : '')
  const [error, setError] = useState<string | null>(null)
  /** Color sacado de la portada al completar la ficha; su muestra se puede volver a elegir. */
  const [coverColor, setCoverColor] = useState<string | null>(null)
  /** Campos que acaba de rellenar el buscador, para encenderlos uno tras otro. */
  const [wave, setWave] = useState<FillWave>(NO_WAVE)
  const titleRef = useRef<HTMLInputElement>(null)

  // Valores actuales en una ref: la ficha se completa de forma asíncrona y no debe leer estado viejo.
  const values = { title, author, totalPages, publisher, year, isbn, language, synopsis, coverFront, color }
  const valuesRef = useRef(values)
  valuesRef.current = values
  /** Lo que rellenó la última búsqueda elegida, para saber qué es de la búsqueda y qué ha escrito la persona. */
  const autoRef = useRef<Partial<typeof values> & { shelfIds?: string[] }>({})
  /** Foto de los campos al empezar a completar: lo que cambie mientras tanto es de la persona. */
  const startRef = useRef<typeof values | null>(null)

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
      language: language.trim() || undefined,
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

  /**
   * Rellena el formulario con la edición elegida. Un campo que la persona ha tocado se respeta;
   * uno que rellenó una elección anterior se sustituye o se vacía, para no mezclar dos ediciones.
   */
  const fillFrom = (d: BookDetails, cover?: { src: string; color?: string }) => {
    const now = valuesRef.current
    const start = startRef.current ?? now
    const prev = autoRef.current
    const next: Partial<typeof values> = {
      title: d.title.slice(0, 160),
      author: d.author.slice(0, 160),
      totalPages: d.pages ? String(d.pages) : '',
      publisher: (d.publisher ?? '').slice(0, 120),
      year: d.year ? String(d.year) : '',
      isbn: (d.isbn ?? '').slice(0, 20),
      language: (d.language ?? '').slice(0, 40),
      synopsis: (d.synopsis ?? '').slice(0, 2000),
      coverFront: cover?.src,
      color: cover?.color ?? '',
    }
    const setters: { [K in keyof typeof values]: (v: (typeof values)[K]) => void } = {
      title: setTitle,
      author: setAuthor,
      totalPages: setTotalPages,
      publisher: setPublisher,
      year: setYear,
      isbn: setIsbn,
      language: setLanguage,
      synopsis: setSynopsis,
      coverFront: setCoverFront,
      color: setColor,
    }
    const filled: Partial<typeof values> = {}
    for (const key of Object.keys(setters) as (keyof typeof values)[]) {
      const current = now[key]
      const editedDuringFill = current !== start[key]
      const editedAfterLastFill = prev[key] !== undefined && current !== prev[key]
      if (editedDuringFill || editedAfterLastFill) continue
      const value = next[key]
      if (value) {
        ;(setters[key] as (v: typeof value) => void)(value)
        filled[key] = value
      } else if (prev[key] !== undefined && current === prev[key]) {
        // Lo puso la elección anterior y esta edición no lo trae: se vacía.
        ;(setters[key] as (v: string | undefined) => void)(key === 'coverFront' ? undefined : '')
      }
    }
    setCoverColor(cover?.color ?? null)
    setWave((w) => ({ gen: w.gen + 1, keys: FILL_ORDER.filter((k) => filled[k] !== undefined) }))

    // Estanterías: fuera las que añadió la elección anterior, dentro las del género de esta.
    const wanted = new Set(d.genres.map((g) => g.toLowerCase()))
    const matches = state.shelves.filter((sh) => wanted.has(sh.name.trim().toLowerCase())).map((sh) => sh.id)
    const prevAuto = new Set(prev.shelfIds ?? [])
    setShelfIds((ids) => [...new Set([...ids.filter((id) => !prevAuto.has(id) || matches.includes(id)), ...matches])])

    autoRef.current = { ...filled, shelfIds: matches }
    startRef.current = null
    if (filled.publisher || filled.isbn || filled.year || filled.language) setMoreOpen(true)
    titleRef.current?.focus()
  }

  // La muestra del color de la portada se coloca en su balda cuando le toca en la tanda.
  const coverWave = waveAttrs(wave, wave.keys.includes('color') ? 'color' : 'coverFront')

  const toggleShelf = (id: string) => setShelfIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  return (
    <Modal title={book ? 'Editar libro' : 'Añadir libro'} onClose={onClose} wide>
      {!book && (
        <BookSearch
          onStart={() => (startRef.current = { ...valuesRef.current })}
          onPick={fillFrom}
          onManual={(term) => {
            // Lo que se buscó pasa a la ficha: el título, o el ISBN en «Más datos».
            if (looksLikeIsbn(term)) {
              setIsbn(term.replace(/[\s-]/g, ''))
              setMoreOpen(true)
            } else {
              setTitle(term.slice(0, 160))
            }
            titleRef.current?.focus()
          }}
        />
      )}
      <form onSubmit={submit} className="form form--grid">
        <div className="form__covers">
          <CoverInput label="Portada" value={coverFront} onChange={setCoverFront} onError={setError} wave={wave} />
          <CoverInput label="Contraportada" value={coverBack} onChange={setCoverBack} onError={setError} />
        </div>

        <div className="form__fields">
          <label className="field">
            <span>Título *</span>
            <Autofill wave={wave} name="title">
              <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} />
            </Autofill>
          </label>
          <label className="field">
            <span>Autor/a</span>
            <Autofill wave={wave} name="author">
              <input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={160} />
            </Autofill>
          </label>

          <div className="field-row field-row--3">
            <label className="field">
              <span>Páginas *</span>
              <Autofill wave={wave} name="totalPages">
                <input type="number" inputMode="numeric" min={1} step={1} value={totalPages} onChange={(e) => setTotalPages(e.target.value)} required />
              </Autofill>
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
              <label className="field field--appear">
                <span>Páginas leídas</span>
                <input type="number" inputMode="numeric" min={0} max={total || undefined} value={pagesRead} onChange={(e) => setPagesRead(e.target.value)} />
              </label>
            )}
            {status !== 'deseado' && status !== 'por-leer' && (
              <label className="field field--appear">
                <span>Empezado</span>
                <input type="date" value={startDate} max={todayKey()} onChange={(e) => setStartDate(e.target.value)} />
              </label>
            )}
            {status === 'terminado' && (
              <label className="field field--appear">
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
              {coverColor && (
                <button
                  key={coverColor}
                  type="button"
                  className={`swatch swatch--cover${color === coverColor ? ' is-on' : ''}`}
                  data-filled={coverWave['data-filled']}
                  style={{ ...coverWave.style, background: coverColor }}
                  aria-label="Color tomado de la portada"
                  aria-pressed={color === coverColor}
                  title="De la portada"
                  onClick={() => setColor(coverColor)}
                />
              )}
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

          <details className="more-fields" open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
            <summary>Más datos (editorial, año, ISBN, idioma)</summary>
            <div className="field-row">
              <label className="field">
                <span>Editorial</span>
                <Autofill wave={wave} name="publisher">
                  <input value={publisher} onChange={(e) => setPublisher(e.target.value)} maxLength={120} />
                </Autofill>
              </label>
              <label className="field">
                <span>Año</span>
                <Autofill wave={wave} name="year">
                  <input type="number" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
                </Autofill>
              </label>
              <label className="field">
                <span>ISBN</span>
                <Autofill wave={wave} name="isbn">
                  <input value={isbn} onChange={(e) => setIsbn(e.target.value)} maxLength={20} autoComplete="off" />
                </Autofill>
              </label>
              <label className="field">
                <span>Idioma</span>
                <Autofill wave={wave} name="language">
                  <input value={language} onChange={(e) => setLanguage(e.target.value)} maxLength={40} />
                </Autofill>
              </label>
            </div>
          </details>

          <label className="field">
            <span>Sinopsis (se ve en la contraportada si no hay foto)</span>
            <Autofill wave={wave} name="synopsis">
              <textarea value={synopsis} onChange={(e) => setSynopsis(e.target.value)} rows={4} maxLength={2000} />
            </Autofill>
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

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files')

function CoverInput({
  label,
  value,
  onChange,
  onError,
  wave = NO_WAVE,
}: {
  label: string
  value?: string
  onChange: (v: string | undefined) => void
  onError: (e: string | null) => void
  wave?: FillWave
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  // Cada imagen nueva se monta de nuevo y se revela; la que ya estaba al abrir, no.
  const version = useChangeCount(value)
  const take = async (f?: File) => {
    if (!f) return
    try {
      onChange(await fileToDataUrl(f))
      onError(null)
    } catch (err) {
      onError((err as Error).message)
    }
  }
  return (
    <div className="cover-input">
      <button
        type="button"
        className={`cover-input__drop${value ? ' has-image' : ''}${over ? ' is-over' : ''}`}
        onClick={() => input.current?.click()}
        aria-label={`Elegir ${label.toLowerCase()}`}
        onDragEnter={(e) => {
          if (!hasFiles(e)) return
          e.preventDefault()
          setOver(true)
        }}
        onDragOver={(e) => {
          if (!hasFiles(e)) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          take(Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/')))
        }}
      >
        {value ? (
          <img key={version} src={value} alt="" data-develop={version > 0 || undefined} {...waveAttrs(wave, 'coverFront')} />
        ) : (
          <span className="cover-input__empty">
            <Icon name="plus" size={22} />
            <span>{label}</span>
          </span>
        )}
        <span className="cover-input__over" aria-hidden="true">
          Suéltala aquí
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          take(f)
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

/**
 * Buscador: al escribir un título, autor o ISBN busca en Open Library (sin pulsar nada),
 * y al elegir un resultado completa la ficha: datos de la edición, sinopsis, portada y color del lomo.
 */
function BookSearch({
  onStart,
  onPick,
  onManual,
}: {
  onStart: () => void
  onPick: (d: BookDetails, cover?: { src: string; color?: string }) => void
  onManual: (term: string) => void
}) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<BookHit[] | null>(null)
  const [missed, setMissed] = useState<string[]>([])
  const [searching, setSearching] = useState(false)
  const [filling, setFilling] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ key: string; note: string } | null>(null)
  const searchCtl = useRef<AbortController | null>(null)
  const fillCtl = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTerm = useRef('')
  /** Lo último que se buscó de verdad, para el atajo de rellenar a mano. */
  const shownTerm = useRef('')

  const run = async (query: string) => {
    if (timer.current) clearTimeout(timer.current)
    const term = query.trim()
    // Ya buscado, o un ISBN a medio teclear: no se gasta otra consulta.
    if (term === lastTerm.current) return
    if (term.length < 3 || isPartialIsbn(term)) {
      searchCtl.current?.abort()
      setHits(null)
      setSearching(false)
      return
    }
    searchCtl.current?.abort()
    const ctl = new AbortController()
    searchCtl.current = ctl
    setSearching(true)
    setError(null)
    try {
      const found = await searchBooks(term, ctl.signal)
      if (ctl.signal.aborted) return
      // Si una fuente no contestó, la misma búsqueda se puede repetir (Intro) en vez de darla por hecha.
      lastTerm.current = found.missed.length ? '' : term
      shownTerm.current = term
      setMissed(found.missed)
      setHits(found.hits)
    } catch (err) {
      if (ctl.signal.aborted) return
      setHits(null)
      setMissed([])
      setError(`No se pudo buscar: ${(err as Error).message}. Puedes rellenarlo a mano.`)
    } finally {
      if (!ctl.signal.aborted) setSearching(false)
    }
  }

  // Busca sola al dejar de escribir (Open Library pide no más de una consulta por segundo).
  useEffect(() => {
    timer.current = setTimeout(() => run(q), 1000)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
    // Solo depende del texto: run lee el resto en el momento.
  }, [q])

  useEffect(
    () => () => {
      searchCtl.current?.abort()
      fillCtl.current?.abort()
    },
    [],
  )

  const pick = async (hit: BookHit) => {
    if (filling) return
    fillCtl.current?.abort()
    const ctl = new AbortController()
    fillCtl.current = ctl
    onStart()
    setFilling(hit.key)
    setError(null)
    setDone(null)
    try {
      const details = await fetchBookDetails(hit, ctl.signal)
      let cover: { src: string; color?: string } | undefined
      const notes: string[] = []
      if (details.coverUrl && details.source === 'Google Books') {
        // Google Books no deja copiar sus imágenes desde otra web: se guarda el enlace y se ve igual
        // (el service worker la guarda para verla sin conexión), pero el lomo no toma su color.
        cover = { src: details.coverUrl }
      } else if (details.coverUrl) {
        try {
          const src = await urlToDataUrl(details.coverUrl, ctl.signal)
          cover = { src, color: await spineColorFrom(src).catch(() => undefined) }
          if (details.coverFromOtherEdition) notes.push('La portada es de otra edición de la misma obra.')
        } catch (err) {
          if (ctl.signal.aborted) return
          notes.push('No se pudo descargar la portada.')
        }
      } else notes.push(`Esta edición no tiene portada en ${details.source}.`)
      if (details.partial) notes.push(`Faltan algunos datos: ${details.source} no respondió a todo.`)
      if (ctl.signal.aborted) return
      onPick(details, cover)
      const from = details.synopsisSource === 'Wikipedia' ? `Datos de ${details.source} y sinopsis de Wikipedia.` : `Datos de ${details.source}.`
      setDone({ key: hit.key, note: [from, ...notes, 'Revisa las páginas: cambian según la edición.'].join(' ') })
    } catch (err) {
      if (!ctl.signal.aborted) setError(`No se pudo completar la ficha: ${(err as Error).message}.`)
    } finally {
      if (!ctl.signal.aborted) setFilling(null)
    }
  }

  const status = error
    ? error
    : searching
      ? (googleBooksEnabled ? 'Buscando en Open Library y Google Books…' : 'Buscando en Open Library…')
      : filling
        ? 'Completando la ficha: datos, sinopsis y portada…'
        : isPartialIsbn(q)
          ? 'Sigue escribiendo el ISBN: 10 o 13 cifras.'
          : (done?.note ??
            (missed.length
              ? `${missed.join(' y ')} no ha respondido: ${hits && hits.length ? 'los resultados pueden estar incompletos' : 'puede que el libro esté ahí'}. Pulsa Intro para volver a buscar.`
              : hits && hits.length === 0
                ? googleBooksEnabled
                  ? 'No está ni en Open Library ni en Google Books.'
                  : 'No está en Open Library.'
                : 'Elige un resultado y se rellena todo solo.'))

  return (
    <div className="ol-search">
      <div className="ol-search__bar">
        <label className="search">
          <Icon name="search" size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                run(q)
              }
            }}
            placeholder="Escribe el título, el autor o el ISBN: Don Quijote, Cervantes…"
            aria-label="Buscar el libro para completar la ficha"
            maxLength={160}
            aria-describedby="ol-status"
            autoComplete="off"
          />
        </label>
      </div>
      <p id="ol-status" className={`small ${error ? 'error' : 'muted'}`} role="status">
        {status}
      </p>
      {searching ? (
        // Solo mientras Open Library responde de verdad: filas vacías con un brillo lento.
        <ul className="ol-search__hits ol-search__hits--loading" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <li key={i} style={{ '--i': i } as CSSProperties}>
              <span className="ol-skel">
                <span className="ol-skel__cover" />
                <span className="ol-skel__lines">
                  <span />
                  <span />
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : hits && hits.length === 0 && shownTerm.current && missed.length === 0 ? (
        // Open Library no lo tiene: se ofrece seguir a mano con lo que ya se ha escrito.
        <div className="ol-miss">
          <p>
            {looksLikeIsbn(shownTerm.current)
              ? 'Ese ISBN no está en su catálogo. '
              : googleBooksEnabled
                ? 'Puede que sea muy reciente o que se busque por otro título. '
                : 'Su catálogo en español es corto, sobre todo con los libros de los últimos meses. '}
            Puedes completar la ficha a mano{looksLikeIsbn(shownTerm.current) ? '' : ', o probar con el autor o con el ISBN de la contraportada'}.
          </p>
          <button type="button" className="btn btn--soft btn--sm" onClick={() => onManual(shownTerm.current)}>
            <Icon name="edit" size={16} />
            {looksLikeIsbn(shownTerm.current) ? 'Rellenar a mano con este ISBN' : `Rellenar a mano con «${shownTerm.current}»`}
          </button>
        </div>
      ) : hits && hits.length > 0 ? (
        <ul className="ol-search__hits">
          {hits.map((h, i) => (
            <li key={h.key} style={{ '--i': i } as CSSProperties}>
              <button
                type="button"
                className={done?.key === h.key ? 'is-on' : ''}
                onClick={() => pick(h)}
                aria-disabled={!!filling || undefined}
                aria-busy={filling === h.key || undefined}
              >
                {thumbUrl(h) ? (
                  <img src={thumbUrl(h)} alt="" loading="lazy" width={32} height={46} />
                ) : (
                  <span className="ol-noimg" aria-hidden="true">
                    <Icon name="books" size={16} />
                  </span>
                )}
                <span>
                  <strong>{h.title}</strong>
                  <small>
                    {h.author || 'Autor desconocido'}
                    {h.publisher ? `, ${h.publisher}` : ''}
                    {h.year ? `, ${h.year}` : ''}
                    {h.language && h.language !== 'Español' ? ` (${h.language})` : ''}
                  </small>
                </span>
                {done?.key === h.key && (
                  <span className="ol-hit__check" aria-hidden="true">
                    <Icon name="check" size={16} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
