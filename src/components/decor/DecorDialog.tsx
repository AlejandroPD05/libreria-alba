import { useId, useMemo, useState } from 'react'
import { Modal } from '../Modal'
import { Icon } from '../Icon'
import { useLibrary } from '../../store'
import { useAchievements } from '../../achievements'
import type { Shelf } from '../../types'
import { DecorArt } from './DecorArt'
import { DecorPreview } from './DecorPreview'
import { sortBooks, sortOf } from '../../sorting'
import { DECOR_OBJECTS, MAX_DECOR, afterBook, decorAtOf, decorKey, shelfDecor, validPlace, type DecorPlace } from './decor'

/**
 * Decorar una estantería: los objetos ganados se ponen o se quitan (hasta MAX_DECOR) y cada uno se
 * coloca donde se quiera, encima del mueble o en la balda, también entre dos libros. Arriba, la
 * estantería en pequeño enseña cómo queda. Los que faltan dicen con qué sello se consiguen.
 */
export function DecorDialog({ shelf, onClose }: { shelf: Shelf; onClose: () => void }) {
  const { state, dispatch } = useLibrary()
  const { list, unlocked } = useAchievements(state)
  const books = useMemo(() => sortBooks(state.books.filter((b) => b.shelfIds.includes(shelf.id)), sortOf(shelf)), [state.books, shelf])
  // Un objeto junto a un libro que ya no está en la estantería se enseña donde se ve: al final.
  const [initial] = useState(() => shelfDecor(shelf).map((d) => ({ ...d, place: validPlace(d.place, books) })))
  const [picked, setPicked] = useState(initial)
  /** El último objeto puesto o movido, para enseñarlo en la vista previa. */
  const [focus, setFocus] = useState<string | null>(null)
  /** Veces que se ha intentado poner uno de más: el aviso de estantería llena se vuelve a marcar. */
  const [nudge, setNudge] = useState(0)
  const ownedId = useId()
  const pendingId = useId()
  const noticeId = useId()
  const placesId = useId()

  // Lo que ya estaba en la balda se puede quitar aunque su sello ya no cuente.
  const owned = DECOR_OBJECTS.filter((r) => unlocked.has(r.id) || initial.some((d) => d.id === r.id))
  const pending = DECOR_OBJECTS.filter((r) => !owned.includes(r))
  const sealFor = new Map(list.map((a) => [a.reward, a]))
  const full = picked.length >= MAX_DECOR

  const toggle = (id: string) => {
    if (picked.some((d) => d.id === id)) {
      setPicked(picked.filter((d) => d.id !== id))
      setNudge(0)
    } else if (full) {
      setNudge((n) => n + 1)
    } else {
      setPicked([...picked, { id, place: 'final' }])
      setFocus(id)
    }
  }
  const move = (id: string, place: DecorPlace) => {
    setPicked(picked.map((d) => (d.id === id ? { id, place } : d)))
    setFocus(id)
  }

  const save = () => {
    if (decorKey(picked) !== decorKey(initial))
      dispatch({ type: 'setShelfDecor', id: shelf.id, decor: picked.map((d) => d.id), at: decorAtOf(picked) })
    onClose()
  }

  return (
    <Modal title="Decorar estantería" onClose={onClose} wide>
      <div className="decor-dialog">
        {owned.length > 0 ? (
          <section aria-labelledby={ownedId}>
            <div className="decor-dialog__head">
              <h3 id={ownedId}>Tus objetos</h3>
              <span className={`decor-dialog__count${full ? ' is-full' : ''}`}>
                {picked.length} de {MAX_DECOR} puestos
              </span>
            </div>
            <p className="decor-dialog__lead">
              Elige hasta seis para «{shelf.name}» y di dónde va cada uno: encima de la estantería, entre dos libros…
            </p>
            <DecorPreview name={shelf.name} books={books} decor={picked} focus={focus} />
            <ul className="decor-picks">
              {owned.map((r) => {
                const on = picked.some((d) => d.id === r.id)
                const blocked = full && !on
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="decor-pick"
                      aria-pressed={on}
                      aria-disabled={blocked || undefined}
                      aria-describedby={blocked ? noticeId : undefined}
                      onClick={() => toggle(r.id)}
                    >
                      <span className="decor-pick__niche">
                        <DecorArt id={r.id} />
                        {on && (
                          <span className="decor-pick__badge" aria-hidden>
                            <Icon name="check" size={13} />
                          </span>
                        )}
                      </span>
                      <span className="decor-pick__name">{r.name}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {picked.length > 0 && (
              <div className="decor-places">
                <h4 id={placesId}>Dónde va cada uno</h4>
                <ul aria-labelledby={placesId}>
                  {picked.map((d) => {
                    const name = DECOR_OBJECTS.find((r) => r.id === d.id)?.name ?? d.id
                    return (
                      <li key={d.id}>
                        <label className="decor-place">
                          <DecorArt id={d.id} size={36} />
                          <span className="decor-place__name">{name}</span>
                          <select value={d.place} onChange={(e) => move(d.id, e.target.value as DecorPlace)}>
                            <optgroup label="Encima de la estantería">
                              <option value="izquierda">Encima, a la izquierda</option>
                              <option value="centro">Encima, en el centro</option>
                              <option value="derecha">Encima, a la derecha</option>
                            </optgroup>
                            <optgroup label="En la balda">
                              <option value="inicio">Al principio de la balda</option>
                              <option value="final">Al final de la balda</option>
                            </optgroup>
                            {books.length > 0 && (
                              <optgroup label="Entre los libros">
                                {books.map((b) => (
                                  <option key={b.id} value={afterBook(b.id)}>
                                    Después de «{b.title}»
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            <p id={noticeId} className="decor-dialog__notice" role="status">
              {full && (
                <span key={nudge} className={nudge ? 'is-nudged' : undefined}>
                  Ya hay seis objetos en esta estantería. Quita uno para poner otro.
                </span>
              )}
            </p>
          </section>
        ) : (
          <div className="decor-empty">
            <p>
              <strong>Todavía no tienes objetos para tus baldas.</strong> Cada sello de tu carné de lectora regala algo
              bonito para tu biblioteca: aquí abajo tienes cómo conseguir cada uno.
            </p>
            <a className="btn" href="#/logros" onClick={onClose}>
              Ver mi carné de lectora
            </a>
          </div>
        )}

        {pending.length > 0 && (
          <section aria-labelledby={pendingId}>
            <div className="decor-dialog__head">
              <h3 id={pendingId}>Por conseguir</h3>
              {owned.length > 0 && (
                <a className="link-btn small" href="#/logros" onClick={onClose}>
                  Ver mi carné de lectora
                </a>
              )}
            </div>
            <ul className="decor-locked-list">
              {pending.map((r) => {
                const seal = sealFor.get(r.id)
                const pct = seal ? Math.floor(seal.progress * 100) : 0
                return (
                  <li key={r.id} className="decor-locked">
                    <span className="decor-locked__niche">
                      <DecorArt id={r.id} locked />
                    </span>
                    <div className="decor-locked__text">
                      <p className="decor-locked__name">{r.name}</p>
                      {seal && (
                        <>
                          <p className="decor-locked__how">{seal.how}</p>
                          <p className="decor-locked__seal">Lo regala el sello «{seal.title}».</p>
                          {seal.goal > 1 && pct > 0 && (
                            <p className="decor-locked__progress">
                              <span className="decor-meter" aria-hidden>
                                <span style={{ '--p': seal.progress } as React.CSSProperties} />
                              </span>
                              <span>Vas por el {pct}%</span>
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {owned.length > 0 && (
          <div className="form-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn" onClick={save}>
              Guardar
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}
