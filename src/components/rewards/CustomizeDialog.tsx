import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { REWARDS, useAchievements, type AchievementState } from '../../achievements'
import { useLibrary } from '../../store'
import type { Book } from '../../types'
import { inkOn } from '../../utils'
import { Cover } from '../Bits'
import { Icon } from '../Icon'
import { Modal } from '../Modal'
import { FinishSwatch, RibbonSwatch } from './Swatches'

/** Una frase de cada recompensa, para que se sepa qué es antes de elegirla. */
const DESCRIPTION: Record<string, string> = {
  'cinta-granate': 'Terciopelo de color vino',
  'cinta-dorada': 'Raso con brillo de oro',
  'cinta-escocesa': 'Lana de cuadros rojos y verdes',
  'cinta-encaje': 'Encaje de bolillos',
  'cinta-estrellas': 'Azul noche con estrellitas',
  'cinta-esmeralda': 'Raso verde, con brillo de joya',
  'cinta-plateada': 'Raso con brillo de plata',
  'cinta-marinera': 'Algodón azul y blanco, como una camiseta de mar',
  'cinta-flores': 'Flores rosas y azules sobre crudo',
  'cinta-corazones': 'Corazones crema sobre rosa',
  tela: 'Lino tejido, mate y suave',
  'pan-de-oro': 'Láminas de oro batido',
  piel: 'Cuero gastado, con sus roces',
  marmol: 'Papel jaspeado, como las guardas antiguas',
  terciopelo: 'Pelo suave que coge la luz',
  rayas: 'Rayas finas, como el papel de una pared antigua',
  madera: 'Con su veta a lo largo del lomo',
  damasco: 'Palmetas tejidas en la tela',
  nacar: 'Claro y con reflejos, como una concha',
  constelaciones: 'Estrellas doradas unidas por líneas',
}

const RIBBONS = REWARDS.filter((r) => r.kind === 'marcapaginas')
const FINISHES = REWARDS.filter((r) => r.kind === 'acabado')

interface Choice {
  id: string
  name: string
  art: ReactNode
  desc: string
  /** El sello que la regala, si aún no se tiene. */
  seal?: AchievementState
}

/**
 * Personalizar un libro con las recompensas del carné: un marcapáginas que cuelga del lomo y un
 * acabado para el lomo y las tapas generadas. Lo que aún no se tiene se ve, pero dice con qué sello
 * se consigue. La vista previa cambia al momento; se guarda al pulsar «Guardar».
 */
export function CustomizeDialog({ book, onClose }: { book: Book; onClose: () => void }) {
  const { state, dispatch } = useLibrary()
  const { list, unlocked } = useAchievements(state)
  const [ribbon, setRibbon] = useState(book.ribbon ?? '')
  const [finish, setFinish] = useState(book.finish ?? '')
  const ribbonsId = useId()
  const finishesId = useId()
  const body = useRef<HTMLDivElement>(null)

  // Al abrir, el foco va a lo que el libro lleva puesto (el diálogo lo pondría en «Ninguno»).
  useEffect(() => {
    body.current?.querySelector<HTMLInputElement>('.rw-group input:checked')?.focus({ preventScroll: true })
  }, [])

  const sealFor = useMemo(() => new Map(list.map((a) => [a.reward, a])), [list])
  // Lo que el libro ya lleva se puede seguir eligiendo aunque su sello ya no cuente.
  const owns = (id: string) => unlocked.has(id) || id === book.ribbon || id === book.finish
  const anyOwned = [...RIBBONS, ...FINISHES].some((r) => owns(r.id))
  const dirty = ribbon !== (book.ribbon ?? '') || finish !== (book.finish ?? '')
  const photo = !!book.coverFront

  const ribbonChoices: Choice[] = [
    { id: '', name: 'Ninguno', art: <RibbonSwatch id="" size={44} />, desc: 'Sin cinta' },
    ...RIBBONS.map((r) => ({
      id: r.id,
      name: r.name,
      art: <RibbonSwatch id={r.id} size={44} locked={!owns(r.id)} />,
      desc: DESCRIPTION[r.id] ?? '',
      seal: owns(r.id) ? undefined : sealFor.get(r.id),
    })),
  ]
  const finishChoices: Choice[] = [
    { id: '', name: 'Ninguno', art: <FinishSwatch id="" size={44} color={book.color} />, desc: 'El color del libro, liso' },
    ...FINISHES.map((r) => ({
      id: r.id,
      name: r.name,
      art: <FinishSwatch id={r.id} size={44} color={book.color} locked={!owns(r.id)} />,
      desc: DESCRIPTION[r.id] ?? '',
      seal: owns(r.id) ? undefined : sealFor.get(r.id),
    })),
  ]

  const save = () => {
    if (dirty) dispatch({ type: 'updateBook', id: book.id, patch: { ribbon: ribbon || undefined, finish: finish || undefined } })
    onClose()
  }

  return (
    <Modal title="Personalizar libro" onClose={onClose} wide>
      <div className="rw-dialog" ref={body}>
        <p className="rw-lead">
          Una cinta para saber por dónde vas y un acabado para el lomo{photo ? '' : ' y las tapas'}. Los vas ganando con los
          sellos de tu carné de lectora.
        </p>

        <Preview book={book} ribbon={ribbon} finish={finish} />

        {!anyOwned && (
          <div className="rw-empty">
            <p>
              <strong>Todavía no tienes marcapáginas ni acabados.</strong> Cada sello de tu carné regala uno: lee, termina libros
              y guarda tus citas favoritas, y aquí irán apareciendo.
            </p>
            <a className="btn btn--soft" href="#/logros" onClick={onClose}>
              Ver mi carné de lectora
            </a>
          </div>
        )}

        <ChoiceGroup id={ribbonsId} title="Marcapáginas" name={`${ribbonsId}-r`} choices={ribbonChoices} value={ribbon} onPick={setRibbon} />
        <ChoiceGroup id={finishesId} title="Acabado" name={`${finishesId}-f`} choices={finishChoices} value={finish} onPick={setFinish} />

        {anyOwned ? (
          <div className="form-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn" onClick={save}>
              Guardar
            </button>
          </div>
        ) : (
          <div className="form-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cerrar
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}

/** El libro en su balda con lo elegido: el lomo y, si la tapa no es una foto, la tapa. */
function Preview({ book, ribbon, finish }: { book: Book; ribbon: string; finish: string }) {
  const width = Math.round(Math.min(64, Math.max(34, 24 + book.totalPages / 16)))
  const shown: Book = { ...book, ribbon: ribbon || undefined, finish: finish || undefined }
  return (
    <div className="rw-preview" aria-hidden="true">
      <span
        className="spine rw-preview__spine"
        data-finish={finish || undefined}
        data-ribbon={ribbon || undefined}
        style={{ '--w': `${width}px`, '--h': '198px', '--c': book.color, '--ink': inkOn(book.color) } as React.CSSProperties}
      >
        <span className="spine__band spine__band--head" />
        {ribbon && <span key={ribbon} className="spine__ribbon" />}
        <span className="spine__title" style={{ fontSize: book.title.length <= 12 ? '1rem' : book.title.length <= 20 ? '0.86rem' : '0.76rem' }}>
          {book.title}
        </span>
        <span className="spine__band spine__band--tail" />
      </span>
      {!book.coverFront && <Cover book={shown} className="rw-preview__cover" />}
    </div>
  )
}

function ChoiceGroup({
  id,
  title,
  name,
  choices,
  value,
  onPick,
}: {
  id: string
  title: string
  name: string
  choices: Choice[]
  value: string
  onPick: (id: string) => void
}) {
  return (
    <fieldset className="rw-group" aria-labelledby={id}>
      <legend id={id} className="rw-group__title">
        {title}
      </legend>
      <div className="rw-options">
        {choices.map((c) => {
          const locked = !!c.seal
          const on = value === c.id
          const howId = `${name}-${c.id || 'none'}-how`
          return (
            <label key={c.id || 'none'} className={`rw-option${on ? ' is-on' : ''}${locked ? ' is-locked' : ''}`}>
              <input
                type="radio"
                className="sr-only"
                name={name}
                value={c.id}
                checked={on}
                disabled={locked}
                aria-describedby={howId}
                onChange={() => onPick(c.id)}
              />
              <span className="rw-option__art">{c.art}</span>
              <span className="rw-option__text">
                <span className="rw-option__name">{c.name}</span>
                {c.seal ? (
                  <span className="rw-option__how" id={howId}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9.5h-13z" />
                    </svg>
                    <span>
                      Lo regala el sello «{c.seal.title}». {c.seal.how}
                    </span>
                  </span>
                ) : (
                  <span className="rw-option__desc" id={howId}>
                    {c.desc}
                  </span>
                )}
              </span>
              {on && (
                <span className="rw-option__check" aria-hidden="true">
                  <Icon name="check" size={13} />
                </span>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** El dibujo del botón «Personalizar»: una cinta de marcapáginas con su corte. */
export function RibbonGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg className="rw-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2.5h8v19l-4-3.6-4 3.6zM8 6.5h8" />
    </svg>
  )
}
