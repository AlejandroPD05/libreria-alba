import { useEffect, useRef, useState } from 'react'
import { useLibrary } from './store'
import { BookDetail } from './components/BookDetail'
import { Icon, type IconName } from './components/Icon'
import { Home } from './pages/Home'
import { Library } from './pages/Library'
import { CalendarPage } from './pages/CalendarPage'
import { StatsPage } from './pages/StatsPage'
import { NotesPage } from './pages/NotesPage'
import { SettingsDialog } from './pages/Settings'
import { CloudImportPrompt } from './cloud/CloudImport'

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

const NAV: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Inicio', icon: 'home' },
  { path: '/biblioteca', label: 'Biblioteca', icon: 'books' },
  { path: '/calendario', label: 'Calendario', icon: 'calendar' },
  { path: '/estadisticas', label: 'Estadísticas', icon: 'chart' },
  { path: '/notas', label: 'Cuaderno', icon: 'quote' },
]

const readPath = () => decodeURIComponent(location.hash.replace(/^#/, '')) || '/'

export default function App() {
  const { state, ready, saveError, mode } = useLibrary()
  const online = useOnline()
  const [path, setPath] = useState(readPath)
  const [settings, setSettings] = useState(false)
  const lastSection = useRef('/')

  useEffect(() => {
    const onHash = () => {
      setPath(readPath())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (p: string) => (location.hash = p)
  const openBook = (id: string) => go(`/libro/${encodeURIComponent(id)}`)
  const bookMatch = path.match(/^\/libro\/(.+)$/)
  if (!bookMatch) lastSection.current = path
  const back = () => go(lastSection.current)

  if (!ready) return <div className="loading">Encendiendo las lámparas…</div>

  const book = bookMatch ? state.books.find((b) => b.id === bookMatch[1]) : undefined
  const section = bookMatch ? lastSection.current : path

  let page
  if (bookMatch) {
    page = book ? (
      <BookDetail key={book.id} book={book} onBack={back} />
    ) : (
      <p className="banner-error">Ese libro ya no está en la biblioteca.</p>
    )
  } else if (path === '/biblioteca') page = <Library onOpenBook={openBook} />
  else if (path === '/calendario') page = <CalendarPage onOpenBook={openBook} />
  else if (path === '/estadisticas') page = <StatsPage onOpenBook={openBook} />
  else if (path === '/notas') page = <NotesPage onOpenBook={openBook} />
  else page = <Home onOpenBook={openBook} onGo={go} />

  return (
    <div className="shell">
      <header className="topbar">
        <a href="#/" className="brand">
          <span className="brand__mark" aria-hidden>
            ❦
          </span>
          <span className="brand__name">La librería de Alba</span>
        </a>
        <nav className="topnav" aria-label="Secciones">
          {NAV.map((n) => (
            <a key={n.path} href={`#${n.path}`} className={section === n.path ? 'is-on' : ''} aria-current={section === n.path ? 'page' : undefined}>
              <Icon name={n.icon} size={18} />
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
        <button type="button" className="icon-btn topbar__gear" onClick={() => setSettings(true)} aria-label="Metas y ajustes" title="Metas y ajustes">
          <Icon name="gear" />
        </button>
      </header>

      <div className="app">
        {saveError && (
          <div className="banner-error" role="alert">
            {saveError}
          </div>
        )}
        {mode === 'cloud' && !online && (
          <div className="banner-offline" role="status">
            Sin conexión. Tus cambios se guardan en este dispositivo y se subirán solos cuando vuelva internet.
          </div>
        )}
        {page}
      </div>

      <nav className="bottomnav" aria-label="Secciones">
        {NAV.map((n) => (
          <a key={n.path} href={`#${n.path}`} className={section === n.path ? 'is-on' : ''} aria-current={section === n.path ? 'page' : undefined}>
            <Icon name={n.icon} size={22} />
            <span>{n.label}</span>
          </a>
        ))}
      </nav>

      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
      <CloudImportPrompt />
    </div>
  )
}
