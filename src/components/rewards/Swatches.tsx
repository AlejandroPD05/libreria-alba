/**
 * Muestras de las recompensas para libros (ids de REWARDS en src/achievements.ts): un marcapáginas
 * o un acabado de lomo en pequeño. Las usan la ficha del libro (Personalizar) y el carné de lectora.
 * Los dibujos son de rewards.css: la tela de cada cinta y la superficie de cada acabado.
 * Con `id` vacío dibujan «ninguno»: el hueco de una cinta o una tapa lisa.
 */
export function RibbonSwatch({ id, size = 40, locked = false }: { id: string; size?: number; locked?: boolean }) {
  return (
    <span
      className={`ribbon-swatch${locked ? ' is-locked' : ''}`}
      data-ribbon={id || undefined}
      style={{ '--rs': `${size}px` } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="ribbon-swatch__fabric" />
    </span>
  )
}

/** `color`: el del libro, para ver el acabado sobre su propia tapa (si no, un color de muestra). */
export function FinishSwatch({ id, size = 40, locked = false, color }: { id: string; size?: number; locked?: boolean; color?: string }) {
  const style = { '--fs': `${size}px`, ...(color ? { '--c': color } : {}) } as React.CSSProperties
  return <span className={`finish-swatch${locked ? ' is-locked' : ''}`} data-finish={id || undefined} style={style} aria-hidden="true" />
}
