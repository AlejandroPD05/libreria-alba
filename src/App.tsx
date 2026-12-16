import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { findOriginInView, nameForTransition, noteOrigin, transition } from './motion'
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
import { RatePrompt } from './components/RateDialog'
import { NovedadesToast } from './components/Novedades'
import { Logros } from './pages/Logros'
import { LogrosToast } from './components/logros/LogrosToast'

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
const bookIdOf = (p: string) => p.match(/^\/libro\/(.+)$/)?.[1]
const navIndex = (p: string) => NAV.findIndex((n) => n.path === p)

/** Qué tipo de transición toca: abrir o cerrar un libro, o moverse entre secciones hacia un lado. */
function transitionKind(from: string, to: string) {
  if (bookIdOf(to)) return 'open'
  if (bookIdOf(from)) return 'close'
  return navIndex(to) >= navIndex(from) ? 'next' : 'prev'
}

export default function App() {
  const { state, ready, saveError, mode } = useLibrary()
  const online = useOnline()
  const [path, setPath] = useState(readPath)
  const [settings, setSettings] = useState(false)
  const lastSection = useRef('/')
  const current = useRef(path)
  const scrolls = useRef(new Map<string, number>())
  const topbar = useRef<HTMLElement>(null)

  useEffect(() => {
    const onHash = () => {
      const from = current.current
      const to = readPath()
      if (from === to) return
      scrolls.current.set(from, window.scrollY)
      const kind = transitionKind(from, to)
      const closing = kind === 'close' ? bookIdOf(from) : undefined
      // Al cerrar un libro, el 3D vuelve a su lomo o su portada si está a la vista.
      if (closing) nameForTransition(document.querySelector<HTMLElement>('.book3d__fly'), 'book-fly')
      current.current = to
      transition(kind, () => {
        flushSync(() => setPath(to))
        // Volver a una sección deja la página donde estaba; ir a otra empieza arriba.
        window.scrollTo({ top: kind === 'close' ? (scrolls.current.get(to) ?? 0) : 0 })
        if (closing) nameForTransition(findOriginInView(closing), 'book-fly')
        // Al abrir, el libro que vuela va por encima del fundido de la página, siempre opaco.
        if (kind === 'open') nameForTransition(document.querySelector<HTMLElement>('.book3d__book.is-flying')?.parentElement, 'book-fly')
      })
    }
    // Recuerda de dónde sale cada libro que se abre (lomo o portada con data-vt-book).
    const onPress = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-vt-book]')
      if (el) noteOrigin(el)
    }
    const onScroll = () => topbar.current?.classList.toggle('is-scrolled', window.scrollY > 4)
    window.addEventListener('hashchange', onHash)
    document.addEventListener('click', onPress, true)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('hashchange', onHash)
      document.removeEventListener('click', onPress, true)
      window.removeEventListener('scroll', onScroll)
    }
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
  else if (path === '/logros') page = <Logros onGo={go} />
  else page = <Home onOpenBook={openBook} onGo={go} />

  return (
    <div className="shell">
      <header className="topbar" ref={topbar}>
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
              {section === n.path && <span className="nav-ink" aria-hidden />}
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
            {section === n.path && <span className="nav-ink" aria-hidden />}
          </a>
        ))}
      </nav>

      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
      <CloudImportPrompt />
      <NovedadesToast />
      <LogrosToast onGo={go} />
      <RatePrompt />
    </div>
  )
}
