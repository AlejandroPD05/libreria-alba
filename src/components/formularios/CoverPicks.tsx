import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { CoverOption } from '../../books-api'

/**
 * Las portadas que podrían ser la del libro, cuando no está claro cuál es (los tomos de una saga, sobre
 * todo): se toca la buena. `onPick` la carga y la pone; mientras, su tapa queda marcada.
 */
export function CoverPicks({
  options,
  quiet,
  onPick,
  onNone,
}: {
  options: CoverOption[]
  /** Aparece sin desplazar la página: la persona está escribiendo en otro sitio. */
  quiet?: boolean
  onPick: (option: CoverOption, signal: AbortSignal) => Promise<void>
  onNone: () => void
}) {
  const box = useRef<HTMLElement>(null)
  const loading = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    // Sale encima del formulario: si este estaba desplazado, que no quede escondida.
    if (!quiet) box.current?.scrollIntoView({ block: 'nearest' })
    // El botón que la ha abierto ya no está («No es esta»): el foco sigue en la primera.
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('li button')?.focus({ preventScroll: true })
    return () => loading.current?.abort()
    // Solo al salir: luego no se vuelve a mover.
  }, [])

  const pick = async (option: CoverOption) => {
    if (busy === option.key) return
    loading.current?.abort() // tarda y ha tocado otra: vale la última
    const ctl = new AbortController()
    loading.current = ctl
    setBusy(option.key)
    setFailed(false)
    try {
      await onPick(option, ctl.signal)
    } catch {
      if (!ctl.signal.aborted) setFailed(true)
    } finally {
      if (!ctl.signal.aborted) setBusy(null)
    }
  }

  return (
    <section ref={box} className="cover-picks" aria-label="Portadas posibles">
      <div className="cover-picks__head">
        <p>
          <strong>¿Cuál es tu portada?</strong>
        </p>
        <button type="button" className="link-btn" onClick={onNone}>
          Ninguna de estas
        </button>
      </div>
      <ul className="cover-picks__list">
        {options.map((o, i) => (
          <li key={o.key} style={{ '--i': i } as CSSProperties}>
            <button type="button" title={o.title} onClick={() => pick(o)} aria-busy={busy === o.key || undefined}>
              <img src={o.thumb} alt="" width={96} height={144} />
              <strong>{o.label}</strong>
              {o.detail && <small>{o.detail}</small>}
            </button>
          </li>
        ))}
      </ul>
      <p className="error small" role="status">
        {failed ? 'No se pudo cargar esa portada. Prueba con otra.' : ''}
      </p>
    </section>
  )
}
