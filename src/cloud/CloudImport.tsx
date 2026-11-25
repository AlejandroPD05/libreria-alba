import { useEffect, useState } from 'react'
import { isEmptyLibrary, mergeLibraries, readLocalLibrary, useLibrary } from '../store'
import type { LibraryState } from '../types'
import { Modal } from '../components/Modal'
import { useAuth } from './auth'

const dismissKey = (uid: string) => `libreria.import.${uid}`

const summary = (s: LibraryState) =>
  [
    s.shelves.length && `${s.shelves.length} ${s.shelves.length === 1 ? 'estantería' : 'estanterías'}`,
    s.books.length && `${s.books.length} ${s.books.length === 1 ? 'libro' : 'libros'}`,
    s.notes.length && `${s.notes.length} ${s.notes.length === 1 ? 'nota' : 'notas'}`,
  ]
    .filter(Boolean)
    .join(', ')

/**
 * Al entrar por primera vez con una cuenta vacía, ofrece subir la biblioteca
 * que había en este navegador sin cuenta.
 */
export function CloudImportPrompt() {
  const { state, ready, mode, loadFailed } = useLibrary()
  const { user } = useAuth()
  const [local, setLocal] = useState<LibraryState | null>(null)
  const uid = user?.uid

  useEffect(() => {
    // Si la cuenta no se pudo leer, no está vacía: está sin cargar.
    if (mode !== 'cloud' || !ready || loadFailed || !uid || !isEmptyLibrary(state) || localStorage.getItem(dismissKey(uid))) return
    let alive = true
    readLocalLibrary()
      .then((s) => alive && s && !isEmptyLibrary(s) && setLocal(s))
      .catch(() => undefined)
    return () => {
      alive = false
    }
    // Solo se comprueba al quedar lista la biblioteca de la cuenta, no en cada cambio.
  }, [mode, ready, loadFailed, uid])

  if (!local || !uid) return null
  const close = () => {
    localStorage.setItem(dismissKey(uid), '1')
    setLocal(null)
  }

  return (
    <Modal title="¿Subir tu biblioteca?" onClose={close}>
      <UploadBody local={local} onDone={close} />
    </Modal>
  )
}

function UploadBody({ local, onDone }: { local: LibraryState; onDone: () => void }) {
  const { state, dispatch } = useLibrary()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const upload = async () => {
    setBusy(true)
    setFailed(false)
    // Solo se da por subida cuando la nube confirma; si falla, se puede reintentar.
    const ok = await dispatch({ type: 'load', state: mergeLibraries(state, local) })
    setBusy(false)
    if (ok) onDone()
    else setFailed(true)
  }
  return (
    <>
      <p>
        En este navegador tienes guardado, sin cuenta: <strong>{summary(local)}</strong>.
      </p>
      <p className="muted small">
        Si lo subes, lo tendrás en tu cuenta y en todos tus dispositivos. Lo que ya hubiera en la cuenta se conserva.
      </p>
      {failed && (
        <p className="error" role="alert">
          No se ha podido subir. Comprueba la conexión y vuelve a intentarlo; lo de este navegador sigue intacto.
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={onDone} disabled={busy}>
          Ahora no
        </button>
        <button type="button" className="btn" onClick={upload} disabled={busy}>
          {busy ? 'Subiendo…' : failed ? 'Reintentar' : 'Subir a mi cuenta'}
        </button>
      </div>
    </>
  )
}

/** Botón para Ajustes: subir en cualquier momento lo guardado en este navegador. */
export function UploadLocalButton() {
  const { loadFailed } = useLibrary()
  const [local, setLocal] = useState<LibraryState | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    readLocalLibrary()
      .then((s) => s && !isEmptyLibrary(s) && setLocal(s))
      .catch(() => undefined)
  }, [])
  if (!local || loadFailed) return null
  return (
    <>
      <button type="button" className="btn btn--ghost" onClick={() => setOpen(true)}>
        Subir lo guardado en este navegador…
      </button>
      {open && (
        <Modal title="Subir biblioteca del navegador" onClose={() => setOpen(false)}>
          <UploadBody local={local} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  )
}
