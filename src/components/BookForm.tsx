import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { Modal } from './Modal'
import { Icon } from './Icon'
import { Stars, Stepper } from './Bits'
import { useLibrary } from '../store'
import { FORMAT_LABEL, STATUSES, STATUS_LABEL, type Book, type BookDraft, type BookFormat, type ReadingStatus } from '../types'
import { SPINE_PALETTE, dayKey, fileToDataUrl, keyToIso, pickColor, spineColorFrom, todayKey, uid, urlToDataUrl } from '../utils'
import { SAVED_COVER_MARK, fetchBookDetails, findCover, hitCover, isPartialIsbn, looksLikeIsbn, searchBooks, thumbUrl, type BookDetails, type BookHit, type CoverOption } from '../books-api'
import { CoverPicks } from './formularios/CoverPicks'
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
  const ownColor = book?.color && book.color !== coverColor && !SPINE_PALETTE.some((c) => c.hex === book.color) ? book.color : null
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
  /** De dónde sale la portada: la que ha puesto la persona no se toca; la del buscador es del libro que eligió. */
  const coverFrom = useRef<'persona' | 'buscador' | null>(null)
  const coversRef = useRef<HTMLDivElement>(null)
  /** De qué libro se buscan portadas. Al cambiarlo, las que se ofrecían para el otro dejan de valer. */
  const about = aboutOf({ title, author, isbn })
  const [found, setFound] = useState<{ about: string; options: CoverOption[]; open: boolean; quiet?: boolean } | null>(null)
  const picks = found?.about === about && found.options.length ? found : null
  /** La portada elegida mientras carga: si se guarda antes, se espera por ella. */
  const arriving = useRef<Promise<void> | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const [saving, setSaving] = useState<'esperando' | 'lista' | null>(null)
  useEffect(() => {
    if (saving === 'lista') formRef.current?.requestSubmit()
  }, [saving])
  const closePicks = () => setFound((f) => f && { ...f, open: false })

  /** Cambia la portada. El lomo toma su color si nadie ha elegido otro, y lo deja si la nueva no lo trae. */
  const changeCover = (src: string | undefined, from: 'persona' | 'buscador' | null, tint?: string) => {
    coverFrom.current = from
    setCoverFront(src)
    const now = valuesRef.current.color
    if (!now || now === coverColor) {
      const next = tint ?? book?.color ?? ''
      setColor(next)
      autoRef.current.color = tint
      if (startRef.current) startRef.current.color = next
    }
    setCoverColor(tint ?? null)
  }

  const total = Number(totalPages)
  const tracksPages = status === 'leyendo' || status === 'pausado' || status === 'abandonado'
  const read = status === 'terminado' ? total : tracksPages ? Number(pagesRead) : book && status !== 'deseado' && status !== 'por-leer' ? book.pagesRead : 0
  const valid = title.trim() && Number.isInteger(total) && total > 0 && read >= 0 && read <= total

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    if (arriving.current) {
      setSaving('esperando')
      arriving.current.then(
        () => setSaving('lista'),
        () => setSaving(null),
      )
      return
    }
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
    if (coverFrom.current === 'persona') cover = undefined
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
    const final = { ...now }
    for (const key of Object.keys(setters) as (keyof typeof values)[]) {
      const current = now[key]
      if (key === 'coverFront') {
        if (coverFrom.current === 'persona') continue
        setCoverFront(next.coverFront)
        coverFrom.current = next.coverFront ? 'buscador' : null
        if (next.coverFront) filled.coverFront = next.coverFront
        continue
      }
      const editedDuringFill = current !== start[key]
      const editedAfterLastFill = prev[key] !== undefined && current !== prev[key]
      if (editedDuringFill || editedAfterLastFill) continue
      const value = next[key]
      if (value) {
        ;(setters[key] as (v: typeof value) => void)(value)
        filled[key] = value
        final[key] = value
      } else if (prev[key] !== undefined && current === prev[key]) {
        // Lo puso la elección anterior y esta edición no lo trae: se vacía.
        ;(setters[key] as (v: string) => void)('')
        final[key] = ''
      }
    }
    setCoverColor(cover?.color ?? null)
    // Sin portada segura, se ofrecen las parecidas.
    setFound({ about: aboutOf(final), options: d.coverOptions ?? [], open: !cover && coverFrom.current !== 'persona' })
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

  /** Pone la portada elegida a mano entre las parecidas. */
  const pickCover = async (option: CoverOption, signal: AbortSignal) => {
    const url = await hitCover(option.hit, signal)
    if (!url) throw new Error('sin portada')
    const cover = await loadCover(url, signal)
    if (signal.aborted) return
    // Si mientras cargaba se ha puesto a escribir en la ficha, el foco se queda donde está.
    const focus = document.activeElement
    if (!focus || focus === document.body || focus.closest('.cover-picks')) coversRef.current?.querySelector('button')?.focus()
    changeCover(cover.src, 'buscador', cover.color)
    closePicks()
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
      <form ref={formRef} onSubmit={submit} className="form form--grid">
        {picks?.open && (
          <CoverPicks
            key={picks.about}
            options={picks.options}
            quiet={picks.quiet}
            onPick={(option, signal) => {
              const job = pickCover(option, signal).finally(() => {
                if (arriving.current === job) arriving.current = null
              })
              arriving.current = job
              return job
            }}
            onNone={() => {
              coversRef.current?.querySelector('button')?.focus()
              closePicks()
            }}
          />
        )}
        <div className="form__covers" ref={coversRef}>
          <CoverInput
            label="Portada"
            value={coverFront}
            onChange={(src, found) => {
              changeCover(src, src ? (found ? 'buscador' : 'persona') : null)
              // Con la foto puesta, elegir sobra (y si una de las parecidas estaba cargando, se deja).
              if (src) closePicks()
            }}
            onError={setError}
            wave={wave}
            about={about}
            notFound={
              picks?.open
                ? 'Elige la tuya entre las parecidas.'
                : author.trim() || picks
                  ? 'No la encuentro. Puedes subir una foto.'
                  : 'No la encuentro. Prueba a escribir el autor.'
            }
            onMore={picks && !picks.open && coverFrom.current !== 'persona' ? () => setFound({ ...picks, open: true, quiet: false }) : undefined}
            find={
              title.trim()
                ? async (signal) => {
                    setFound(null)
                    const { url, options } = await findCover({ title: title.trim(), author: author.trim(), isbn: isbn.trim() || undefined }, signal)
                    if (signal.aborted) return undefined
                    // Si ya está rellenando otros campos, la ficha no se le mueve.
                    setFound({ about, options, open: !url, quiet: !!document.activeElement?.closest('.form__fields') })
                    return url && (await loadCover(url, signal)).src
                  }
                : undefined
            }
          />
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
              {/* El color que ya tenía el libro, si no es uno de estos (por ejemplo, el de una portada anterior). */}
              {ownColor && (
                <button
                  type="button"
                  className={`swatch${color === ownColor ? ' is-on' : ''}`}
                  style={{ background: ownColor }}
                  aria-label="El color que tenía"
                  aria-pressed={color === ownColor}
                  title="El que tenía"
                  onClick={() => setColor(ownColor)}
                />
              )}
              {SPINE_PALETTE.map(({ hex, name }) => {
                const on = (color || pickColor(title)) === hex
                return (
                  <button
                    key={hex}
                    type="button"
                    className={`swatch${on ? ' is-on' : ''}`}
                    style={{ background: hex }}
                    aria-label={`Color ${name}`}
                    aria-pressed={on}
                    title={name[0].toUpperCase() + name.slice(1)}
                    onClick={() => setColor(hex)}
                  />
                )
              })}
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
              {saving === 'esperando' ? 'Guardando…' : book ? 'Guardar cambios' : 'Añadir a la biblioteca'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

const aboutOf = (b: { title: string; author: string; isbn: string }) => [b.title, b.author, b.isbn].map((s) => s.trim()).join('|')

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files')

function CoverInput({
  label,
  value,
  onChange,
  onError,
  wave = NO_WAVE,
  find,
  about,
  notFound,
  onMore,
}: {
  label: string
  value?: string
  /** `found`: la imagen la ha traído la búsqueda, no la persona. */
  onChange: (v: string | undefined, found?: boolean) => void
  onError: (e: string | null) => void
  wave?: FillWave
  /** Busca la imagen por los datos del libro; sin ella no hay botón. */
  find?: (signal: AbortSignal) => Promise<string | undefined>
  /** De qué libro se busca: si cambia, la búsqueda en marcha y su aviso ya no valen. */
  about?: string
  notFound?: string
  /** Hay otras portadas parecidas para elegir. */
  onMore?: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const drop = useRef<HTMLButtonElement>(null)
  const finder = useRef<HTMLButtonElement>(null)
  const finding = useRef<AbortController | null>(null)
  const foundSrc = useRef<string | undefined>(undefined)
  const [search, setSearch] = useState<'idle' | 'busy' | 'found' | 'none' | 'failed'>('idle')
  // Si mientras tanto llega otra imagen o la ficha pasa a ser de otro libro, la búsqueda sobra.
  useEffect(() => {
    setSearch((s) => (s === 'found' && value === foundSrc.current ? s : 'idle'))
    return () => finding.current?.abort()
  }, [value, about])
  const lookUp = async () => {
    if (!find || search === 'busy') return
    const ctl = new AbortController()
    finding.current = ctl
    setSearch('busy')
    try {
      const src = await find(ctl.signal)
      if (ctl.signal.aborted) return
      if (src) {
        // El botón de buscar desaparece: si el foco sigue en él, pasa a la portada.
        if (document.activeElement === finder.current) drop.current?.focus()
        foundSrc.current = src
        setSearch('found')
        onChange(src, true)
      } else setSearch('none')
    } catch {
      if (!ctl.signal.aborted) setSearch('failed')
    }
  }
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
        ref={drop}
        type="button"
        className={`cover-input__drop${value ? ' has-image' : ''}${over ? ' is-over' : ''}`}
        onClick={() => input.current?.click()}
        aria-label={`${value ? 'Cambiar' : 'Elegir'} ${label.toLowerCase()}`}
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
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            drop.current?.focus()
            onChange(undefined)
          }}
        >
          Quitar
        </button>
      )}
      {onMore && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setSearch('idle')
            onMore()
          }}
        >
          {value ? 'No es esta' : 'Ver parecidas'}
        </button>
      )}
      {!value && find && (
        <button ref={finder} type="button" className="link-btn" onClick={lookUp} aria-disabled={search === 'busy'}>
          Buscar portada
        </button>
      )}
      {find && (
        <span className="muted small cover-input__status" role="status">
          {{ idle: '', busy: 'Buscando la portada…', found: 'Portada encontrada.', none: notFound, failed: 'No se pudo buscar. Prueba otra vez.' }[search]}
        </span>
      )}
    </div>
  )
}

/**
 * Prepara una portada para guardarla con el libro. Las de Google Books no se dejan copiar desde otra
 * web: se guarda el enlace y se ve igual (el service worker la guarda para verla sin conexión), pero
 * el lomo no toma su color. Las demás se descargan.
 */
async function loadCover(url: string, signal?: AbortSignal): Promise<{ src: string; color?: string }> {
  if (url.includes(SAVED_COVER_MARK)) return { src: url }
  const src = await urlToDataUrl(url, signal)
  return { src, color: await spineColorFrom(src).catch(() => undefined) }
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
      if (details.coverUrl) {
        try {
          cover = await loadCover(details.coverUrl, ctl.signal)
          if (details.coverFromOtherEdition) notes.push('La portada es de otra edición de la misma obra.')
        } catch (err) {
          if (ctl.signal.aborted) return
          notes.push('No se pudo descargar la portada.')
        }
      } else notes.push('Esta edición no tiene portada.')
      if (details.partial) notes.push('Algunos datos no han llegado: revísalos o vuelve a elegir el libro.')
      if (ctl.signal.aborted) return
      onPick(details, cover)
      setDone({ key: hit.key, note: [details.partial ? 'Ficha rellenada a medias.' : 'Ficha completada.', ...notes, 'Revisa las páginas: cambian según la edición.'].join(' ') })
    } catch (err) {
      if (!ctl.signal.aborted) setError(`No se pudo completar la ficha: ${(err as Error).message}.`)
    } finally {
      if (!ctl.signal.aborted) setFilling(null)
    }
  }

  const status = error
    ? error
    : searching
      ? 'Buscando libros…'
      : filling
        ? 'Completando la ficha: datos, sinopsis y portada…'
        : isPartialIsbn(q)
          ? 'Sigue escribiendo el ISBN: 10 o 13 cifras.'
          : (done?.note ??
            (missed.length
              ? `La búsqueda no se ha completado: ${hits && hits.length ? 'puede que falten resultados' : 'puede que el libro sí esté'}. Pulsa Intro para volver a buscar.`
              : hits && hits.length === 0
                ? 'No encuentro ese libro.'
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
              ? 'No encuentro ese ISBN. '
              : 'Puede que sea muy reciente o que se busque por otro título. '}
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
