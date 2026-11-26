import { useEffect, useRef, useState } from 'react'
import { useAuth } from './auth'
import { useSegmentThumb } from '../components/formularios/useSegmentThumb'

type Mode = 'entrar' | 'crear' | 'recuperar'

/** Pantalla de entrada: iniciar sesión, crear cuenta, recuperar contraseña o seguir sin cuenta. */
export function AuthScreen() {
  const { api, setGuest, refresh, loadError } = useAuth()
  const [mode, setMode] = useState<Mode>('entrar')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(loadError)
  const [info, setInfo] = useState<string | null>(null)
  /** Cuenta los fallos: el aviso se monta de nuevo con cada uno y vuelve a sacudirse. */
  const [failures, setFailures] = useState(0)
  const tabs = useSegmentThumb(mode)
  const form = useRef<HTMLFormElement>(null)
  const firstRender = useRef(true)

  // Al cambiar de modo, el foco va al primer campo (el botón pulsado puede haber desaparecido).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    form.current?.querySelector('input')?.focus()
  }, [mode])

  const run = async (fn: () => Promise<unknown>) => {
    if (!api) return
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await fn()
    } catch (err) {
      setError(api.authMessage(err))
      setFailures((n) => n + 1)
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!api) return
    if (mode === 'crear')
      run(async () => {
        await api.signUp(name.trim(), email.trim(), password)
        refresh()
      })
    else if (mode === 'entrar') run(() => api.signIn(email.trim(), password))
    else
      run(async () => {
        await api.resetPassword(email.trim())
        setInfo('Si hay una cuenta con ese correo, te llegará un enlace para elegir otra contraseña. Mira también en spam.')
      })
  }

  const switchTo = (m: Mode) => {
    setMode(m)
    setError(null)
    setInfo(null)
  }

  return (
    <main className="auth">
      <div className="auth__card well">
        <p className="auth__orn" aria-hidden>
          ❦
        </p>
        <h1 className="auth__title">La librería de Alba</h1>
        <p className="muted auth__sub">Tu rincón de lectura, guardado en tu cuenta y en todos tus dispositivos.</p>

        {mode !== 'recuperar' && (
          <div className="segmented auth__tabs" role="group" aria-label="Acceso" ref={tabs}>
            <button type="button" aria-pressed={mode === 'entrar'} className={mode === 'entrar' ? 'is-on' : ''} onClick={() => switchTo('entrar')}>
              Entrar
            </button>
            <button type="button" aria-pressed={mode === 'crear'} className={mode === 'crear' ? 'is-on' : ''} onClick={() => switchTo('crear')}>
              Crear cuenta
            </button>
          </div>
        )}

        <form className="form" onSubmit={submit} ref={form} aria-label={mode === 'crear' ? 'Crear cuenta' : mode === 'entrar' ? 'Entrar' : 'Recuperar contraseña'}>
          {mode === 'recuperar' && (
            <p className="muted small">Escribe tu correo y te enviaremos un enlace para elegir una contraseña nueva.</p>
          )}
          {mode === 'crear' && (
            <label className="field field--appear">
              <span>Tu nombre</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} />
            </label>
          )}
          <label className="field">
            <span>Correo</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
          </label>
          {mode !== 'recuperar' && (
            <label className="field">
              <span>Contraseña</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'crear' ? 'new-password' : 'current-password'}
                aria-describedby={mode === 'crear' ? 'pw-hint' : undefined}
              />
              {mode === 'crear' && (
                <small id="pw-hint" className="muted">
                  Al menos 6 caracteres.
                </small>
              )}
            </label>
          )}

          {error && (
            <p className="error auth__error" role="alert" key={failures}>
              {error}
            </p>
          )}
          {info && (
            <p className="auth__info" role="status">
              {info}
            </p>
          )}

          <button type="submit" className="btn auth__submit" disabled={busy || !api}>
            {busy ? 'Un momento…' : mode === 'crear' ? 'Crear cuenta' : mode === 'entrar' ? 'Entrar' : 'Enviar enlace'}
          </button>

          {mode === 'entrar' && (
            <button type="button" className="link-btn auth__link" onClick={() => switchTo('recuperar')}>
              ¿Has olvidado la contraseña?
            </button>
          )}
          {mode === 'recuperar' && (
            <button type="button" className="link-btn auth__link" onClick={() => switchTo('entrar')}>
              Volver a entrar
            </button>
          )}
        </form>

        {mode !== 'recuperar' && (
          <>
            <div className="auth__or">
              <span>o</span>
            </div>
            <button type="button" className="btn btn--ghost auth__google" disabled={busy || !api} onClick={() => run(() => api!.signInWithGoogle())}>
              <GoogleMark /> Continuar con Google
            </button>
          </>
        )}

        <button type="button" className="link-btn auth__guest" onClick={() => setGuest(true)}>
          Usar sin cuenta (solo en este navegador)
        </button>
      </div>
    </main>
  )
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
    </svg>
  )
}
