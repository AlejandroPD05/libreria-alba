import { useState, type CSSProperties } from 'react'
import { useLibrary } from '../store'
import { useAchievements, type AchievementState } from '../achievements'
import { useAuth } from '../cloud/auth'
import { useCalmReturn } from '../motion'
import { Seal } from '../components/logros/Seal'
import { RewardArt } from '../components/logros/RewardArt'
import { KIND_USE, progressLabel, rewardOf, useFresh } from '../components/logros/text'
import { SettingsDialog } from './Settings'

/**
 * Carné de lectora: una tarjeta de biblioteca con los sellos conseguidos y, debajo, las páginas
 * del carné. Cada sello dice cómo se consigue, cuánto falta y qué regala.
 */
export function Logros({ onGo }: { onGo: (path: string) => void }) {
  const { state } = useLibrary()
  const { list } = useAchievements(state)
  const { status, user } = useAuth()
  const fresh = useFresh()
  const calm = useCalmReturn('logros')
  const [goalsOpen, setGoalsOpen] = useState(false)

  const name = status === 'signed-in' ? (user?.displayName?.trim().split(/\s+/)[0] ?? '') : 'Alba'
  const yearlyGoal = state.goals.yearlyBooks
  const done = list.filter((a) => a.done)
  const pending = list.filter((a) => !a.done).sort((a, b) => b.progress - a.progress)
  const next = pending.find((a) => a.progress > 0)
  const since = state.books.reduce<string | undefined>((min, b) => (!min || b.createdAt < min ? b.createdAt : min), undefined)
  const sinceLabel = since ? new Date(since).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : ''

  return (
    <div className="carne" data-calm={calm || undefined}>
      <header className="page-head">
        <div>
          <h1>Carné de lectora</h1>
          <p className="page-head__meta">Cada sello que consigues te regala algo para tu biblioteca.</p>
        </div>
      </header>

      <div className="carne-top">
        <section className="carne-card" aria-label="Tu carné">
          <div className="carne-card__band">
            <span className="carne-card__lib">
              <span className="carne-card__mark" aria-hidden>
                ❦
              </span>
              La librería de Alba
            </span>
            <span>Carné de lectora</span>
          </div>
          <div className="carne-card__body">
            <div className="carne-card__holder">
              {name ? (
                <>
                  <span className="carne-card__label">A nombre de</span>
                  <p className="carne-card__name">{name}</p>
                </>
              ) : (
                <p className="carne-card__name">Tu carné</p>
              )}
              {sinceLabel && <p className="carne-card__since">Lectora desde {sinceLabel}</p>}
            </div>
            <div className="carne-card__count">
              <p className="carne-card__figure">
                <span className="carne-card__n figure">{done.length}</span>
                <span className="carne-card__of"> de {list.length} sellos</span>
              </p>
              <ol className="punches" aria-hidden="true">
                {list.map((a) => (
                  <li key={a.id} className={a.done ? 'is-punched' : undefined} data-ink={rewardOf(a).kind} />
                ))}
              </ol>
            </div>
          </div>
        </section>

        <aside className="carne-aside">
          {next ? (
            <div className="carne-aside__item carne-next">
              <h2>{next.progress >= 0.6 ? 'Te falta poco para' : 'El siguiente sello'}</h2>
              <Seal id={next.id} done={false} ink={rewardOf(next).kind} progress={next.progress} size={64} />
              <p className="carne-next__title">{next.title}</p>
              <p className="carne-next__how">
                {progressLabel(next, yearlyGoal)}. Desbloquea: {rewardOf(next).name}.
              </p>
            </div>
          ) : (
            done.length === list.length && (
              <div className="carne-aside__item">
                <h2>Carné completo</h2>
                <p>Tienes los {list.length} sellos. Eres una lectora de las que ya no quedan.</p>
              </div>
            )
          )}
          <div className="carne-aside__item">
            <h2>Dónde usar tus recompensas</h2>
            <p>
              Los objetos se colocan en las estanterías desde la{' '}
              <button type="button" className="link-btn" onClick={() => onGo('/biblioteca')}>
                Biblioteca
              </button>
              , con «Decorar». Los marcapáginas y los acabados, en la ficha de cada libro, con «Personalizar».
            </p>
          </div>
        </aside>
      </div>

      {done.length > 0 && (
        <section className="block carne-section" aria-labelledby="sellos-conseguidos">
          <header className="block__head">
            <h2 id="sellos-conseguidos">Tus sellos</h2>
            <span className="carne-section__count">{done.length}</span>
          </header>
          <ul className="seals">
            {done.map((a, i) => (
              <SealTile key={a.id} a={a} index={i} fresh={fresh.has(a.id)} yearlyGoal={yearlyGoal} />
            ))}
          </ul>
        </section>
      )}

      {pending.length > 0 && (
        <section className="block carne-section" aria-labelledby="sellos-pendientes">
          <header className="block__head">
            <h2 id="sellos-pendientes">Por conseguir</h2>
            <span className="carne-section__count">{pending.length}</span>
          </header>
          <ul className="seals">
            {pending.map((a, i) => (
              <SealTile
                key={a.id}
                a={a}
                index={done.length + i}
                fresh={false}
                yearlyGoal={yearlyGoal}
                onSetGoal={a.id === 'reto' && !yearlyGoal ? () => setGoalsOpen(true) : undefined}
              />
            ))}
          </ul>
        </section>
      )}

      {goalsOpen && <SettingsDialog onClose={() => setGoalsOpen(false)} />}
    </div>
  )
}

function SealTile({
  a,
  index,
  fresh,
  yearlyGoal,
  onSetGoal,
}: {
  a: AchievementState
  index: number
  fresh: boolean
  yearlyGoal?: number
  onSetGoal?: () => void
}) {
  const reward = rewardOf(a)
  return (
    <li
      className={`seal-tile ${a.done ? 'is-done' : 'is-locked'}${fresh ? ' is-fresh' : ''}`}
      data-ink={reward.kind}
      style={{ '--i': Math.min(index, 12) } as CSSProperties}
    >
      <Seal id={a.id} done={a.done} ink={reward.kind} progress={a.progress} />
      <div className="seal-tile__body">
        <h3 className="seal-tile__title">
          {a.title}
          {fresh && <span className="seal-tile__new">Nuevo</span>}
        </h3>
        <p className="seal-tile__how">{a.how}</p>
        {!a.done && (
          <div className="seal-tile__progress">
            <span className="carne-meter" aria-hidden="true">
              <span style={{ '--p': a.progress } as CSSProperties} />
            </span>
            <span className="seal-tile__figure">
              {progressLabel(a, yearlyGoal)}
              {onSetGoal && (
                <>
                  {' '}
                  <button type="button" className="link-btn" onClick={onSetGoal}>
                    Ponerme un reto
                  </button>
                </>
              )}
            </span>
          </div>
        )}
        <div className="seal-tile__reward">
          <RewardArt id={reward.id} size={40} locked={!a.done} />
          <p>
            <span className="seal-tile__unlock">{a.done ? 'Tu recompensa:' : 'Desbloquea:'}</span> <strong>{reward.name}</strong>,{' '}
            {KIND_USE[reward.kind]}
          </p>
        </div>
      </div>
    </li>
  )
}
