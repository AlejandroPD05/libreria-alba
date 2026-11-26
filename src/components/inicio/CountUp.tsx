import { useCountUp } from './useCountUp'

const plain = (n: number) => Math.round(n).toLocaleString('es-ES')

/**
 * Una cifra de resumen (calendario, estadísticas) que cuenta desde cero al montarse y, al cambiar
 * de mes o de año, de la cifra anterior a la nueva. Lo que se lee en voz alta es siempre el valor final.
 */
export function CountUp({ value, format = plain, duration = 520 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const shown = useCountUp(value, { start: 0, duration })
  const final = format(value)
  return (
    <>
      <span aria-hidden>{shown === value ? final : format(shown)}</span>
      <span className="sr-only">{final}</span>
    </>
  )
}
