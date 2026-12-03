import { rewardById } from '../../achievements'
import { DecorArt } from '../decor/DecorArt'
import { FinishSwatch, RibbonSwatch } from '../rewards/Swatches'

/** El dibujo de una recompensa, sea del tipo que sea, en una caja cuadrada de `size`. */
export function RewardArt({ id, size = 40, locked = false }: { id: string; size?: number; locked?: boolean }) {
  const kind = rewardById(id)?.kind
  return (
    <span className="reward-art" style={{ width: size, height: size }} aria-hidden="true">
      {kind === 'marcapaginas' ? (
        <RibbonSwatch id={id} size={size} locked={locked} />
      ) : kind === 'acabado' ? (
        <FinishSwatch id={id} size={size} locked={locked} />
      ) : (
        <DecorArt id={id} size={size} locked={locked} />
      )}
    </span>
  )
}
