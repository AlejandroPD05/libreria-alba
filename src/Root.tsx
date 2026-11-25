import App from './App'
import { LibraryProvider } from './store'
import { TimerProvider } from './components/Timer'
import { useAuth } from './cloud/auth'
import { AuthScreen } from './cloud/AuthScreen'
import { UpdatePrompt } from './pwa'

/** Decide qué mostrar: pantalla de acceso, biblioteca en la nube o biblioteca local. */
export function Root() {
  const { status, user, guest } = useAuth()
  let screen
  if (status === 'loading') screen = <div className="loading">Encendiendo las lámparas…</div>
  else if (status === 'signed-out' && !guest) screen = <AuthScreen />
  else {
    const uid = status === 'signed-in' && user ? user.uid : null
    screen = (
      <LibraryProvider key={uid ?? 'local'} uid={uid}>
        <TimerProvider>
          <App />
        </TimerProvider>
      </LibraryProvider>
    )
  }
  return (
    <>
      {screen}
      <UpdatePrompt />
    </>
  )
}
