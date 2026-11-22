import { useRef, useState } from 'react'
import { migrate, useLibrary } from '../store'
import { Modal, ConfirmModal } from '../components/Modal'
import type { LibraryState } from '../types'

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useLibrary()
  const [daily, setDaily] = useState(state.goals.dailyPages ? String(state.goals.dailyPages) : '')
  const [yearly, setYearly] = useState(state.goals.yearlyBooks ? String(state.goals.yearlyBooks) : '')
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<LibraryState | null>(null)
  const [error, setError] = useState<string | null>(null)

  const saveGoals = (e: React.FormEvent) => {
    e.preventDefault()
    const n = (v: string) => (Number(v) > 0 ? Math.round(Number(v)) : undefined)
    dispatch({ type: 'setGoals', goals: { dailyPages: n(daily), yearlyBooks: n(yearly) } })
    onClose()
  }

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `biblioteca-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <Modal title="Metas y ajustes" onClose={onClose}>
      <form className="form" onSubmit={saveGoals}>
        <div className="field-row">
          <label className="field">
            <span>Páginas al día</span>
            <input type="number" inputMode="numeric" min={0} value={daily} onChange={(e) => setDaily(e.target.value)} placeholder="30" />
          </label>
          <label className="field">
            <span>Libros este año</span>
            <input type="number" inputMode="numeric" min={0} value={yearly} onChange={(e) => setYearly(e.target.value)} placeholder="24" />
          </label>
        </div>
        <p className="muted small">Déjalo vacío para no tener meta. Las relecturas completas cuentan para el reto anual.</p>
        <div className="form-actions">
          <button type="submit" className="btn">
            Guardar metas
          </button>
        </div>
      </form>

      <hr className="rule" />

      <h3 className="settings__h">Copia de seguridad</h3>
      <p className="muted small">
        Todo se guarda solo en este navegador. Descarga una copia de vez en cuando; con ella puedes pasar la biblioteca a otro dispositivo.
      </p>
      <div className="form-actions form-actions--start">
        <button type="button" className="btn btn--ghost" onClick={exportJson}>
          Descargar copia
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => file.current?.click()}>
          Restaurar copia…
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            const data = migrate(JSON.parse(await f.text()))
            if (!data) throw new Error()
            setError(null)
            setPending(data)
          } catch {
            setError('Ese archivo no es una copia válida de la biblioteca.')
          }
        }}
      />
      {error && <p className="error">{error}</p>}
      {pending && (
        <ConfirmModal
          title="Restaurar copia"
          message={`Se sustituirá todo lo actual por la copia (${pending.shelves.length} estanterías, ${pending.books.length} libros, ${pending.notes.length} notas).`}
          confirmLabel="Restaurar"
          onConfirm={() => {
            dispatch({ type: 'load', state: pending })
            onClose()
          }}
          onClose={() => setPending(null)}
        />
      )}
    </Modal>
  )
}
