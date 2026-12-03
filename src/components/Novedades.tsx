import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import { Icon } from './Icon'
import { APP_VERSION, CHANGELOG, markReleaseSeen, releaseDate, unseenRelease, type Release } from '../changelog'

/** Todas las versiones, de la más nueva a la más antigua. */
export function NovedadesDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Novedades" onClose={onClose} wide>
      <ol className="changelog">
        {CHANGELOG.map((r, i) => (
          <li key={r.version} className={`changelog__release${i === 0 ? ' is-latest' : ''}`}>
            <header className="changelog__head">
              <span className="changelog__version">Versión {r.version}</span>
              <h3>{r.title}</h3>
              <time dateTime={r.date} className="changelog__date">
                {releaseDate(r.date)}
              </time>
            </header>
            <ul className="changelog__items">
              {r.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Modal>
  )
}

/**
 * Tras actualizar a una versión nueva, un aviso discreto la primera vez que se abre:
 * «Novedades de la versión 2.3». Se puede abrir la lista o descartarlo.
 */
export function NovedadesToast() {
  const [release, setRelease] = useState<Release | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let live = true
    void unseenRelease().then((r) => {
      if (!live || !r) return
      // Se avisa una vez: queda vista ya, aunque no se pulse nada (el aviso sigue hasta recargar).
      markReleaseSeen()
      setRelease(r)
    })
    return () => {
      live = false
    }
  }, [])
  const close = () => setRelease(null)
  return (
    <>
      {release && !open && (
        <div className="news-toast" role="status">
          <Icon name="feather" size={18} />
          <span>
            Novedades de la versión {release.version}: <strong>{release.title}</strong>
          </span>
          <button type="button" className="btn btn--sm" onClick={() => setOpen(true)}>
            Ver
          </button>
          <button type="button" className="icon-btn news-toast__close" onClick={close} aria-label="Cerrar el aviso de novedades">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {open && (
        <NovedadesDialog
          onClose={() => {
            setOpen(false)
            close()
            // El botón «Ver» ya no existe: el foco va al título de la página, no al vacío.
            requestAnimationFrame(() => {
              const h = document.querySelector<HTMLElement>('.app h1')
              if (!h) return
              h.tabIndex = -1
              h.focus({ preventScroll: true })
            })
          }}
        />
      )}
    </>
  )
}

/** Sección de Ajustes: la versión instalada y el botón para ver las novedades. */
export function NovedadesSection() {
  const [open, setOpen] = useState(false)
  return (
    <section className="settings__section" aria-labelledby="novedades">
      <h3 className="settings__h" id="novedades">
        Novedades
      </h3>
      <p className="muted small">
        Versión {APP_VERSION}, del {releaseDate(CHANGELOG[0].date)}.
      </p>
      <div className="form-actions form-actions--start">
        <button type="button" className="btn btn--soft btn--sm" onClick={() => setOpen(true)}>
          <Icon name="feather" size={16} />
          Ver qué ha cambiado
        </button>
      </div>
      {open && <NovedadesDialog onClose={() => setOpen(false)} />}
    </section>
  )
}
