import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

// ---------------------------------------------------------------- Instalar la app

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/**
 * Se llama al arrancar: Chrome avisa una sola vez de que la app se puede instalar
 * y hay que guardar ese aviso para el botón de Ajustes.
 */
export function initInstall() {
  installed = standalone()
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installed = true
    emit()
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
let snapshot = { canPrompt: false, installed: false }
const getSnapshot = () => {
  const next = { canPrompt: !!deferred, installed: installed || standalone() }
  if (next.canPrompt !== snapshot.canPrompt || next.installed !== snapshot.installed) snapshot = next
  return snapshot
}

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function useInstall() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    ...state,
    ios: isIos(),
    /** Abre el diálogo de instalación del navegador. Devuelve true si la persona aceptó. */
    async install() {
      if (!deferred) return false
      const ev = deferred
      await ev.prompt()
      const { outcome } = await ev.userChoice
      deferred = null
      emit()
      return outcome === 'accepted'
    },
  }
}

// ---------------------------------------------------------------- Versión nueva

const HOUR = 60 * 60 * 1000
/** Esta pestaña pulsó «Actualizar»: solo ella se recarga sola. */
let requested = false
let updateTimer: ReturnType<typeof setInterval> | undefined

/**
 * Cuando hay una versión nueva publicada, lo dice y deja elegir el momento de actualizar:
 * recargar sin avisar podría cortar a alguien a mitad de escribir una nota.
 * Si otra ventana actualiza, esta no se recarga: avisa y espera.
 */
export function UpdatePrompt() {
  const [dismissed, setDismissed] = useState(false)
  /** «Ahora no»: el aviso se va (más deprisa de lo que llegó) y luego desaparece. */
  const [leaving, setLeaving] = useState(false)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [updatedElsewhere, setUpdatedElsewhere] = useState(false)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Una app instalada puede pasar días abierta: se mira cada hora si hay versión nueva.
      if (registration && !updateTimer) updateTimer = setInterval(() => registration.update().catch(() => undefined), HOUR)
    },
    onNeedReload() {
      if (requested) location.reload()
      else setUpdatedElsewhere(true)
    },
  })

  useEffect(() => {
    if (needRefresh) setDismissed(false)
  }, [needRefresh])
  useEffect(() => () => clearTimeout(leaveTimer.current), [])

  const dismiss = () => {
    setLeaving(true)
    // Lo que dura la salida en pwa.css (--dur-short).
    leaveTimer.current = setTimeout(() => {
      setDismissed(true)
      setLeaving(false)
    }, 200)
  }

  if (updatedElsewhere) {
    return (
      <div className="update-banner" role="status">
        <span>La librería se ha actualizado en otra ventana. Recarga cuando termines.</span>
        <button type="button" className="btn btn--sm" onClick={() => location.reload()}>
          Recargar
        </button>
      </div>
    )
  }
  if (!needRefresh || dismissed) return null
  return (
    <div className={`update-banner${leaving ? ' is-leaving' : ''}`} role="status">
      <span>Hay una versión nueva de la librería.</span>
      <button
        type="button"
        className="btn btn--sm"
        onClick={() => {
          requested = true
          // Una página que aún no controla el service worker no recibe el cambio: se recarga y ya.
          if (!navigator.serviceWorker?.controller) location.reload()
          else updateServiceWorker(true)
        }}
      >
        Actualizar
      </button>
      <button type="button" className="link-btn update-banner__later" onClick={dismiss} disabled={leaving}>
        Ahora no
      </button>
    </div>
  )
}
