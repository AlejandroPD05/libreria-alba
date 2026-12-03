import { useRef, useState } from 'react'
import { migrate, useLibrary } from '../store'
import { Modal, ConfirmModal } from '../components/Modal'
import type { LibraryState } from '../types'
import { useAuth } from '../cloud/auth'
import { cloudEnabled } from '../cloud/config'
import { UploadLocalButton } from '../cloud/CloudImport'
import { timerKey } from '../components/Timer'
import { useInstall } from '../pwa'
import { SKINS, systemReducesMotion, useMotionPref, useSkin, useThemePref, type MotionPref, type ThemePref } from '../theme'
import { Icon, type IconName } from '../components/Icon'
import { useSegmentThumb } from '../components/formularios/useSegmentThumb'
import { NovedadesSection } from '../components/Novedades'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch, mode, loadFailed } = useLibrary()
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
      <div className="settings">
        {cloudEnabled && <AccountSection />}
        <AppearanceSection />
        <InstallSection />
      <hr className="rule" />
      <NovedadesSection />
        <section className="settings__section" aria-labelledby="ajustes-metas">
          <h3 className="settings__h" id="ajustes-metas">
            Metas
          </h3>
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
        </section>

        <section className="settings__section" aria-labelledby="ajustes-copia">
          <h3 className="settings__h" id="ajustes-copia">
            Copia de seguridad
          </h3>
          <p className="muted small">
            {mode === 'cloud'
              ? 'Tu biblioteca se guarda en tu cuenta. Aun así, puedes descargar una copia para tenerla a mano.'
              : 'Todo se guarda solo en este navegador. Descarga una copia de vez en cuando; con ella puedes pasar la biblioteca a otro dispositivo.'}
          </p>
          <div className="form-actions form-actions--start">
            <button type="button" className="btn btn--ghost" onClick={exportJson}>
              Descargar copia
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => file.current?.click()}
              disabled={loadFailed}
              title={loadFailed ? 'No disponible: la biblioteca no se ha podido cargar' : undefined}
            >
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
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
      {pending && (
        <ConfirmModal
          title="Restaurar copia"
          message={`Se sustituirá todo lo actual por la copia (${plural(pending.shelves.length, 'estantería', 'estanterías')}, ${plural(pending.books.length, 'libro', 'libros')}, ${plural(pending.notes.length, 'nota', 'notas')}).`}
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

function AccountSection() {
  const { status, user, api, setGuest } = useAuth()
  const { state } = useLibrary()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [unsynced, setUnsynced] = useState(false)
  const [password, setPassword] = useState('')

  if (status !== 'signed-in' || !user || !api) {
    return (
      <section className="account settings__section">
        <h3 className="settings__h">Cuenta</h3>
        <p className="muted small account__who">
          Estás usando la librería sin cuenta: todo se queda en este navegador. Con una cuenta la tendrás en la nube y en todos tus
          dispositivos.
        </p>
        <div className="form-actions form-actions--start">
          <button type="button" className="btn" onClick={() => setGuest(false)}>
            Crear cuenta o entrar
          </button>
        </div>
      </section>
    )
  }

  const logOut = async (force = false) => {
    setBusy(true)
    setError(null)
    try {
      await api.logOut(force)
    } catch (err) {
      setBusy(false)
      if ((err as { code?: string }).code === api.PENDING_WRITES) setUnsynced(true)
      else setError(api.authMessage(err))
      return
    }
    setGuest(false)
    localStorage.removeItem(timerKey(user.uid))
    location.reload()
  }

  const removeAccount = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.deleteAccount(password)
      setGuest(false)
      localStorage.removeItem(timerKey(user.uid))
      location.reload()
    } catch (err) {
      setError(api.authMessage(err))
      setBusy(false)
    }
  }

  return (
    <section className="account settings__section">
      <h3 className="settings__h">Cuenta</h3>
      <p className="account__who">
        Has entrado como <strong>{user.displayName || user.email}</strong>
        {user.displayName && user.email ? <span className="muted"> ({user.email})</span> : null}. Tu biblioteca se sincroniza
        entre tus dispositivos.
      </p>
      <div className="form-actions form-actions--start">
        <button type="button" className="btn btn--ghost" onClick={() => logOut()} disabled={busy}>
          {busy && !deleting ? 'Cerrando…' : 'Cerrar sesión'}
        </button>
        <UploadLocalButton />
        <button type="button" className="btn btn--ghost btn--danger-text" onClick={() => setDeleting(true)} disabled={busy}>
          Borrar cuenta…
        </button>
      </div>
      {error && !deleting && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {unsynced && (
        <Modal title="Cambios sin subir" onClose={() => setUnsynced(false)}>
          <p>
            Hay cambios que todavía no han llegado a la nube (¿estás sin conexión?). Si cierras sesión ahora, <strong>se perderán</strong>.
          </p>
          <p className="muted small">Lo mejor es esperar a tener internet unos segundos y volver a probar.</p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setUnsynced(false)}>
              Esperar
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--danger-text"
              onClick={() => {
                setUnsynced(false)
                logOut(true)
              }}
            >
              Cerrar sesión igualmente
            </button>
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal title="Borrar cuenta" onClose={() => !busy && setDeleting(false)}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              removeAccount()
            }}
          >
            <p>
              Se borrarán tu cuenta y toda tu biblioteca en la nube ({state.books.length} {state.books.length === 1 ? 'libro' : 'libros'}, {state.notes.length} {state.notes.length === 1 ? 'nota' : 'notas'}). No se puede
              deshacer. Si quieres conservarla, descarga antes una copia.
            </p>
            {user.usesPassword ? (
              <label className="field">
                <span>Escribe tu contraseña para confirmar</span>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </label>
            ) : (
              <p className="muted small">Te pediremos que confirmes con Google.</p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button type="button" className="btn btn--ghost" onClick={() => setDeleting(false)} disabled={busy}>
                Cancelar
              </button>
              <button type="submit" className="btn btn--danger" disabled={busy || (user.usesPassword && !password)}>
                {busy ? 'Borrando…' : 'Borrar para siempre'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  )
}

/** Instalar la librería como app: botón donde el navegador lo permite, instrucciones en iPhone. */
function InstallSection() {
  const { canPrompt, installed, ios, install } = useInstall()
  const { status } = useAuth()
  const [answer, setAnswer] = useState<string | null>(null)
  return (
    <section className="install settings__section">
      <h3 className="settings__h">App en el móvil</h3>
      {installed ? (
        <p className="muted small">Ya la tienes instalada: se abre desde su icono, a pantalla completa.</p>
      ) : canPrompt ? (
        <>
          <p className="muted small">Instálala para tenerla con su propio icono, a pantalla completa y abrirla aunque no haya conexión.</p>
          <div className="form-actions form-actions--start">
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const ok = await install()
                setAnswer(ok ? 'Instalada. Ya puedes abrirla desde su icono.' : 'Sin instalar. Puedes hacerlo cuando quieras desde aquí.')
              }}
            >
              Instalar la app
            </button>
          </div>
        </>
      ) : ios ? (
        <>
          <p className="muted small">
            En iPhone o iPad, ábrela en Safari, toca el botón Compartir y elige «Añadir a pantalla de inicio».
          </p>
          {status !== 'signed-in' && (
            <p className="small">
              Sin cuenta, la app del iPhone empieza vacía: no ve lo guardado en Safari. Antes de instalarla, crea una cuenta aquí en Safari y acepta «Subir a mi
              cuenta» cuando te lo ofrezca, o descarga una copia y restáurala dentro de la app.
            </p>
          )}
        </>
      ) : (
        <p className="muted small">
          Abre el menú del navegador y elige «Instalar app» o «Añadir a pantalla de inicio». Si no aparece, ábrela en Chrome, Edge o Safari.
        </p>
      )}
      {answer && (
        <p className="muted small install__answer" role="status">
          {answer}
        </p>
      )}
    </section>
  )
}

const THEMES: { value: ThemePref; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Claro', icon: 'sun' },
  { value: 'dark', label: 'Oscuro', icon: 'moon' },
  { value: 'auto', label: 'Automático', icon: 'auto' },
]

/** Teclado de un grupo de opciones: flechas para moverse y elegir, Inicio y Fin para los extremos. */
function radioKeys<T>(values: T[], current: T, choose: (v: T) => void) {
  return (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = values.indexOf(current)
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (i + 1) % values.length
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (i - 1 + values.length) % values.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? values.length - 1
              : -1
    if (next < 0) return
    e.preventDefault()
    choose(values[next])
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
  }
}

const MOTIONS: { value: MotionPref; label: string }[] = [
  { value: 'full', label: 'Completas' },
  { value: 'reduced', label: 'Reducidas' },
  { value: 'auto', label: 'Automático' },
]

function AppearanceSection() {
  const [pref, setPref] = useThemePref()
  const [motion, setMotion] = useMotionPref()
  const [skin, setSkin] = useSkin()
  const themeThumb = useSegmentThumb(pref)
  const motionThumb = useSegmentThumb(motion)
  return (
    <section className="appearance settings__section" aria-labelledby="apariencia">
      <h3 className="settings__h" id="apariencia">
        Apariencia
      </h3>

      <h4 className="appearance__sub" id="tema">
        Tema
      </h4>
      <div
        className="skin-picker"
        role="radiogroup"
        aria-labelledby="tema"
        onKeyDown={radioKeys(
          SKINS.map((s) => s.value),
          skin,
          setSkin,
        )}
      >
        {SKINS.map((s) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={skin === s.value}
            tabIndex={skin === s.value ? 0 : -1}
            className={`skin-card skin-card--${s.value}${skin === s.value ? ' is-on' : ''}`}
            onClick={() => setSkin(s.value)}
          >
            <span className="skin-card__preview" aria-hidden="true">
              <span className="skin-card__half skin-card__half--light">
                <span className="skin-card__ink" />
                <span className="skin-card__accent" />
              </span>
              <span className="skin-card__half skin-card__half--dark">
                <span className="skin-card__ink" />
                <span className="skin-card__accent" />
              </span>
            </span>
            <span className="skin-card__name">{s.label}</span>
            <span className="skin-card__modes">{s.summary}</span>
            {skin === s.value && (
              <span className="skin-card__check" aria-hidden="true">
                <Icon name="check" size={14} />
              </span>
            )}
          </button>
        ))}
      </div>

      <h4 className="appearance__sub" id="modo">
        Modo
      </h4>
      <div
        className="segmented appearance__choice"
        role="radiogroup"
        aria-labelledby="modo"
        ref={themeThumb}
        onKeyDown={radioKeys(
          THEMES.map((t) => t.value),
          pref,
          setPref,
        )}
      >
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={pref === t.value}
            tabIndex={pref === t.value ? 0 : -1}
            className={pref === t.value ? 'is-on' : ''}
            onClick={() => setPref(t.value)}
          >
            <Icon name={t.icon} size={17} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>
      <p className="muted small">Automático: oscuro de las nueve de la noche a las siete de la mañana, o si el dispositivo está en modo oscuro.</p>

      <h4 className="appearance__sub" id="animaciones">
        Animaciones
      </h4>
      <div
        className="segmented"
        role="radiogroup"
        aria-labelledby="animaciones"
        ref={motionThumb}
        onKeyDown={radioKeys(
          MOTIONS.map((m) => m.value),
          motion,
          setMotion,
        )}
      >
        {MOTIONS.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={motion === m.value}
            tabIndex={motion === m.value ? 0 : -1}
            className={motion === m.value ? 'is-on' : ''}
            onClick={() => setMotion(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="muted small">
        {systemReducesMotion()
          ? 'Este dispositivo pide reducir el movimiento, así que en Automático la librería apenas se mueve. Elige Completas para ver todas las animaciones.'
          : 'Automático sigue el ajuste de movimiento del dispositivo.'}
      </p>
    </section>
  )
}
