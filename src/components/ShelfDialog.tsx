import { useId, useState } from 'react'
import { Modal } from './Modal'
import { useLibrary } from '../store'
import type { Shelf, ShelfKind } from '../types'
import { GENRES } from '../utils'
import { Icon } from './Icon'
import { useSegmentThumb } from './formularios/useSegmentThumb'

const key = (s: string) => s.trim().toLowerCase()
/** Si lo escrito coincide con un género de la lista, usa su nombre tal cual aparece en el chip. */
const canonical = (s: string) => GENRES.find((g) => key(g) === key(s)) ?? s.trim()

export function ShelfDialog({ shelf, onClose }: { shelf?: Shelf; onClose: () => void }) {
  const { state, dispatch } = useLibrary()
  const inputId = useId()
  const errorId = useId()
  const [kind, setKind] = useState<ShelfKind>(shelf?.kind ?? 'genero')
  const [name, setName] = useState(shelf?.name ?? '')
  /** Géneros elegidos al crear: se crea una estantería por cada uno. */
  const [selected, setSelected] = useState<string[]>([])
  /** Géneros propios escritos; siguen visibles aunque se desmarquen. */
  const [extra, setExtra] = useState<string[]>([])
  const taken = new Set(state.shelves.filter((s) => s.id !== shelf?.id).map((s) => key(s.name)))
  const trimmed = name.trim()
  const duplicate = taken.has(key(trimmed))
  const multi = !shelf && kind === 'genero'
  const kindToggle = useSegmentThumb(kind)

  const isSelected = (g: string) => selected.some((s) => key(s) === key(g))
  const toggle = (g: string) =>
    setSelected((list) => (list.some((s) => key(s) === key(g)) ? list.filter((s) => key(s) !== key(g)) : [...list, g]))

  // Lo escrito en el campo también cuenta si no está repetido ni elegido ya.
  const typedCounts = multi && !!trimmed && !duplicate && !isSelected(trimmed)
  const toCreate = multi ? [...selected, ...(typedCounts ? [canonical(trimmed)] : [])] : []

  const addTyped = () => {
    if (!typedCounts) return
    const g = canonical(trimmed)
    setSelected((list) => [...list, g])
    if (!GENRES.includes(g) && !extra.some((x) => key(x) === key(g))) setExtra((list) => [...list, g])
    setName('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (multi) {
      if (!toCreate.length) return
      for (const g of toCreate) dispatch({ type: 'addShelf', name: g, kind })
    } else {
      if (!trimmed || duplicate) return
      if (shelf) dispatch({ type: 'updateShelf', id: shelf.id, name: trimmed, kind })
      else dispatch({ type: 'addShelf', name: trimmed, kind })
    }
    onClose()
  }

  const chips = [...GENRES, ...extra]
  const anyTaken = chips.some((g) => taken.has(key(g)))

  return (
    <Modal title={shelf ? 'Editar estantería' : 'Nueva estantería'} onClose={onClose}>
      <form onSubmit={submit} className="form shelf-form">
        <div className="segmented" role="radiogroup" aria-label="Tipo de estantería" ref={kindToggle}>
          {(['genero', 'etiqueta'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              className={kind === k ? 'is-on' : ''}
              onClick={() => setKind(k)}
            >
              {k === 'genero' ? 'Por género' : 'Etiqueta propia'}
            </button>
          ))}
        </div>

        {kind === 'genero' && (
          <>
            {multi && (
              <p className="muted small shelf-hint">
                Elige todos los que quieras: se crea una estantería por cada género.
                {anyTaken && (
                  <>
                    {' Los marcados con '}
                    <span className="shelf-hint__mark" role="img" aria-label="una marca de verificación">
                      <Icon name="check" size={14} />
                    </span>
                    {' ya están en tu biblioteca.'}
                  </>
                )}
              </p>
            )}
            <div className="chips">
              {chips.map((g) => {
                const on = multi ? isSelected(g) : key(name) === key(g)
                const exists = taken.has(key(g))
                return (
                  <button
                    key={g}
                    type="button"
                    className={`chip${on ? ' is-on' : ''}${exists ? ' chip--exists' : ''}`}
                    aria-pressed={on}
                    aria-disabled={exists || undefined}
                    onPointerDown={(e) => {
                      // La tinta del chip empieza donde se pulsa.
                      const r = e.currentTarget.getBoundingClientRect()
                      e.currentTarget.style.setProperty('--ink-x', `${e.clientX - r.left}px`)
                      e.currentTarget.style.setProperty('--ink-y', `${e.clientY - r.top}px`)
                    }}
                    onClick={() => {
                      if (exists) return
                      if (multi) toggle(g)
                      else setName(g)
                    }}
                  >
                    {exists && (
                      <span className="chip__mark" aria-hidden>
                        <Icon name="check" size={14} />
                      </span>
                    )}
                    {g}
                    {exists && <span className="sr-only"> (ya tienes esta estantería)</span>}
                  </button>
                )
              })}
            </div>
          </>
        )}

        <div className="field">
          <label htmlFor={inputId} className="field__label">
            {multi ? 'Otro género' : kind === 'genero' ? 'Género (o escribe otro)' : 'Nombre de la etiqueta'}
          </label>
          <div className="field-inline">
            <input
              id={inputId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (multi && e.key === 'Enter' && trimmed) {
                  e.preventDefault()
                  addTyped()
                }
              }}
              placeholder={multi ? 'Novela gráfica, Ensayo…' : kind === 'genero' ? 'Fantasía' : 'Para leer en verano, Favoritos…'}
              maxLength={40}
              aria-invalid={duplicate || undefined}
              aria-describedby={duplicate ? errorId : undefined}
            />
            {multi && (
              <button type="button" className="btn btn--soft btn--sm" onClick={addTyped} disabled={!typedCounts}>
                Añadir
              </button>
            )}
          </div>
          {duplicate && (
            <small id={errorId} className="error">
              Ya tienes una estantería con ese nombre.
            </small>
          )}
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          {multi ? (
            <button type="submit" className="btn" disabled={!toCreate.length}>
              {toCreate.length > 1 ? `Crear ${toCreate.length} estanterías` : 'Crear estantería'}
            </button>
          ) : (
            <button type="submit" className="btn" disabled={!trimmed || duplicate}>
              {shelf ? 'Guardar' : 'Crear estantería'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
