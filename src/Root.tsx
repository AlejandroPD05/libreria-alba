import App from './App'
import { LibraryProvider } from './store'
import { TimerProvider } from './components/Timer'
import { useAuth } from './cloud/auth'
import { AuthScreen } from './cloud/AuthScreen'

/** Decide qué mostrar: pantalla de acceso, biblioteca en la nube o biblioteca local. */
export function Root() {
  const { status, user, guest } = useAuth()
  if (status === 'loading') return <div className="loading">Encendiendo las lámparas…</div>
  if (status === 'signed-out' && !guest) return <AuthScreen />
  const uid = status === 'signed-in' && user ? user.uid : null
  return (
    <LibraryProvider key={uid ?? 'local'} uid={uid}>
      <TimerProvider>
        <App />
      </TimerProvider>
    </LibraryProvider>
  )
}
