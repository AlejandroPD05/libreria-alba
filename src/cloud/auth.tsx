import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { cloudEnabled } from './config'

type Api = typeof import('./firebase')

export interface AccountUser {
  uid: string
  email: string | null
  displayName: string | null
  usesPassword: boolean
}

interface AuthCtx {
  /** off: Firebase sin configurar (solo modo local). */
  status: 'loading' | 'off' | 'signed-out' | 'signed-in'
  user: AccountUser | null
  /** Ha elegido usar la librería sin cuenta en este navegador. */
  guest: boolean
  setGuest: (v: boolean) => void
  api: Api | null
  /** Vuelve a leer los datos del usuario (p. ej. tras poner el nombre). */
  refresh: () => void
  loadError: string | null
}

const GUEST_KEY = 'libreria.guest'
const AuthContext = createContext<AuthCtx | null>(null)

const snapshot = (api: Api): AccountUser | null => {
  const u = api.auth.currentUser
  return u ? { uid: u.uid, email: u.email, displayName: u.displayName, usesPassword: api.usesPassword(u) } : null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [api, setApi] = useState<Api | null>(null)
  const [status, setStatus] = useState<AuthCtx['status']>(cloudEnabled ? 'loading' : 'off')
  const [user, setUser] = useState<AccountUser | null>(null)
  const [guest, setGuestState] = useState(() => localStorage.getItem(GUEST_KEY) === '1')
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!cloudEnabled) return
    let unsub: (() => void) | undefined
    let cancelled = false
    import('./firebase')
      .then((m) => {
        if (cancelled) return
        setApi(m)
        let lastUid: string | null | undefined
        unsub = m.watchUser(() => {
          const u = snapshot(m)
          const uid = u?.uid ?? null
          // Otra pestaña ha cerrado sesión o cambiado de cuenta (y quizá borrado la caché de Firestore):
          // se recarga para empezar limpio. La pestaña que lo hace ya recarga por su cuenta.
          if (lastUid && lastUid !== uid && !m.session.leaving) {
            location.reload()
            return
          }
          lastUid = uid
          setUser(u)
          setStatus(u ? 'signed-in' : 'signed-out')
        })
      })
      .catch(() => {
        // Sin red al cargar el SDK: se puede seguir sin cuenta.
        setLoadError('No se pudo conectar con el servicio de cuentas.')
        setStatus('signed-out')
      })
    return () => {
      cancelled = true
      unsub?.()
    }
  }, [])

  const setGuest = useCallback((v: boolean) => {
    if (v) localStorage.setItem(GUEST_KEY, '1')
    else localStorage.removeItem(GUEST_KEY)
    setGuestState(v)
  }, [])

  const refresh = useCallback(() => {
    if (api) setUser(snapshot(api))
  }, [api])

  return (
    <AuthContext.Provider value={{ status, user, guest, setGuest, api, refresh, loadError }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fuera de AuthProvider')
  return ctx
}
