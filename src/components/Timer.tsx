import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLibrary } from '../store'
import { Icon } from './Icon'
import { RecordDialog } from './RecordDialog'
import { useAuth } from '../cloud/auth'

const KEY = 'libreria.timer.v1'
/** Un cronómetro por biblioteca: el de cada cuenta y el del modo sin cuenta no se mezclan. */
export const timerKey = (uid: string | null) => (uid ? `${KEY}.${uid}` : KEY)

interface TimerState {
  bookId: string
  /** Marca de tiempo del último arranque; null si está en pausa. */
  runningSince: number | null
  /** Milisegundos acumulados antes del último arranque. */
  elapsed: number
}

interface Ctx {
  timer: TimerState | null
  start: (bookId: string) => void
  toggle: () => void
  finish: () => void
  discard: () => void
}

const TimerContext = createContext<Ctx | null>(null)

const read = (key: string): TimerState | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export const elapsedMs = (t: TimerState) => t.elapsed + (t.runningSince ? Date.now() - t.runningSince : 0)

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const { mode } = useLibrary()
  const { user } = useAuth()
  const key = timerKey(mode === 'cloud' && user ? user.uid : null)
  const [timer, setTimer] = useState<TimerState | null>(() => read(key))
  const [recording, setRecording] = useState<{ bookId: string; minutes: number } | null>(null)

  useEffect(() => {
    if (timer) localStorage.setItem(key, JSON.stringify(timer))
    else localStorage.removeItem(key)
  }, [timer, key])

  const ctx: Ctx = {
    timer,
    start: (bookId) => setTimer({ bookId, runningSince: Date.now(), elapsed: 0 }),
    toggle: () =>
      setTimer((t) =>
        t && (t.runningSince ? { ...t, runningSince: null, elapsed: elapsedMs(t) } : { ...t, runningSince: Date.now() }),
      ),
    finish: () => {
      if (!timer) return
      setRecording({ bookId: timer.bookId, minutes: Math.max(1, Math.round(elapsedMs(timer) / 60000)) })
      setTimer(null)
    },
    discard: () => setTimer(null),
  }

  return (
    <TimerContext.Provider value={ctx}>
      {children}
      <TimerPill />
      {recording && (
        <RecordDialog bookId={recording.bookId} initialMinutes={recording.minutes} onClose={() => setRecording(null)} />
      )}
    </TimerContext.Provider>
  )
}

export function useTimer() {
  const ctx = useContext(TimerContext)
  if (!ctx) throw new Error('useTimer fuera de TimerProvider')
  return ctx
}

function TimerPill() {
  const { state } = useLibrary()
  const { timer, toggle, finish, discard } = useTimer()
  const [, tick] = useState(0)

  useEffect(() => {
    if (!timer?.runningSince) return
    const id = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [timer?.runningSince])

  if (!timer) return null
  const book = state.books.find((b) => b.id === timer.bookId)
  if (!book) return null

  return (
    <div className={`timer-pill${timer.runningSince ? ' is-running' : ''}`} role="status">
      <a href={`#/libro/${book.id}`} className="timer-pill__book">
        <Icon name="candle" size={18} />
        <span>{book.title}</span>
      </a>
      <span className="timer-pill__clock">{clock(elapsedMs(timer))}</span>
      <button type="button" className="icon-btn" onClick={toggle} aria-label={timer.runningSince ? 'Pausar' : 'Reanudar'}>
        <Icon name={timer.runningSince ? 'pause' : 'play'} size={18} />
      </button>
      <button type="button" className="icon-btn" onClick={finish} aria-label="Terminar y registrar" title="Terminar y registrar">
        <Icon name="stop" size={18} />
      </button>
      <button type="button" className="icon-btn" onClick={discard} aria-label="Descartar cronómetro" title="Descartar">
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}
