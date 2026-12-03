import { useId, useState } from 'react'
import { Modal } from '../Modal'
import { useLibrary } from '../../store'
import { useAchievements } from '../../achievements'
import type { Shelf } from '../../types'
import { DecorArt } from './DecorArt'
import { DECOR_OBJECTS, MAX_DECOR, shelfDecor } from './decor'

/**
 * Decorar una estantería: los objetos ganados se ponen o se quitan de la balda (hasta tres, en el
 * orden en que se eligen) y los que faltan dicen con qué sello se consiguen.
 */
export function DecorDialog({ shelf, onClose }: { shelf: Shelf; onClose: () => void }) {
  const { state, dispatch } = useLibrary()
  const { list, unlocked } = useAchievements(state)
  const [initial] = useState(() => shelfDecor(shelf))
  const [picked, setPicked] = useState(initial)
  /** Veces que se ha intentado poner un cuarto objeto: el aviso de balda llena se vuelve a marcar. */
  const [nudge, setNudge] = useState(0)
  const ownedId = useId()
  const pendingId = useId()
  const noticeId = useId()

  // Lo que ya estaba en la balda se puede quitar aunque su sello ya no cuente.
  const owned = DECOR_OBJECTS.filter((r) => unlocked.has(r.id) || initial.includes(r.id))
  const pending = DECOR_OBJECTS.filter((r) => !owned.includes(r))
  const sealFor = new Map(list.map((a) => [a.reward, a]))
  const full = picked.length >= MAX_DECOR

  const toggle = (id: string) => {
    if (picked.includes(id)) {
      setPicked(picked.filter((x) => x !== id))
      setNudge(0)
    } else if (full) {
      setNudge((n) => n + 1)
    } else {
      setPicked([...picked, id])
    }
  }

  const save = () => {
    if (picked.join() !== initial.join()) dispatch({ type: 'setShelfDecor', id: shelf.id, decor: picked })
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
                {picked.length} de {MAX_DECOR} en la balda
              </span>
            </div>
            <p className="decor-dialog__lead">
              Elige hasta tres para «{shelf.name}». Se colocan al final de la balda, en el orden en que los elijas.
            </p>
            <ul className="decor-picks">
              {owned.map((r) => {
                const at = picked.indexOf(r.id)
                const on = at !== -1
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
                            {at + 1}
                          </span>
                        )}
                      </span>
                      <span className="decor-pick__name">{r.name}</span>
                      <span className="decor-pick__state" aria-hidden>
                        {on ? 'En la balda' : ''}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p id={noticeId} className="decor-dialog__notice" role="status">
              {full && (
                <span key={nudge} className={nudge ? 'is-nudged' : undefined}>
                  La balda ya tiene tres objetos. Quita uno para poner otro.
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
