import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { reducedMotion } from '../motion'
import { Icon } from './Icon'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}

/**
 * Al cerrarse, React quita el diálogo de golpe. Para que se despida con un fundido, se deja en su
 * lugar una copia inerte que se desvanece y se borra sola. En modo estricto de desarrollo el
 * desmontaje simulado no quita el nodo, así que no deja copia.
 */
function leaveGhost(d: HTMLDialogElement, top: number) {
  queueMicrotask(() => {
    if (d.isConnected || reducedMotion()) return
    const ghost = d.cloneNode(true) as HTMLDialogElement
    ghost.classList.add('modal--ghost')
    ghost.setAttribute('open', '')
    ghost.setAttribute('inert', '')
    ghost.setAttribute('aria-hidden', 'true')
    const scrim = document.createElement('div')
    scrim.className = 'modal-ghost-scrim'
    scrim.setAttribute('aria-hidden', 'true')
    document.body.append(scrim, ghost)
    // La copia se queda donde estaba el diálogo, no vuelve arriba.
    ghost.scrollTop = top
    const done = () => {
      ghost.remove()
      scrim.remove()
    }
    ghost.addEventListener('animationend', done, { once: true })
    setTimeout(done, 600)
  })
}

export function Modal({ title, onClose, children, wide }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const d = ref.current
    // Lo que tenía el foco antes de abrir (el botón que lo abrió) lo recupera al cerrar.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    return () => {
      if (!d) return
      // Aquí el diálogo aún está en la página: se lee el scroll y se cierra como es debido.
      const top = d.scrollTop
      if (d.open) d.close()
      const lost = !document.activeElement || document.activeElement === document.body
      if (lost && opener?.isConnected) opener.focus({ preventScroll: true })
      leaveGhost(d, top)
    }
  }, [])

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) {
      d.showModal()
      d.querySelector<HTMLElement>('input:not([type=file]), textarea')?.focus()
    }
    return () => d?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`modal${wide ? ' modal--wide' : ''}`}
      onCancel={(e) => {
        e.preventDefault()
        // React hace subir el «cancel» de un diálogo hijo (Novedades dentro de Ajustes): solo cierra el suyo.
        if (e.target === e.currentTarget) onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="modal__inner">
        <header className="modal__head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn modal__close" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string
  message: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{message}</p>
      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="btn btn--danger"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
