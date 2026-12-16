import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLibrary } from '../../store'
import { useAchievements, useAwardNews } from '../../achievements'
import { useAuth } from '../../cloud/auth'
import { reducedMotion } from '../../motion'
import { Icon } from '../Icon'
import { Seal } from './Seal'
import { joinList, markFresh, rewardOf } from './text'

const readPath = () => decodeURIComponent(location.hash.replace(/^#/, '')) || '/'

function useHashPath() {
  const [path, setPath] = useState(readPath)
  useEffect(() => {
    const on = () => setPath(readPath())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return path
}

/** Lleva el foco al título de la página cuando aparezca (tras la transición de página). */
function focusHeading(selector: string, tries = 40) {
  const h = document.querySelector<HTMLElement>(selector)
  if (!h) {
    if (tries > 0) requestAnimationFrame(() => focusHeading(selector, tries - 1))
    return
  }
  h.tabIndex = -1
  h.focus({ preventScroll: true })
}

/**
 * El momento del carné: al ganar un sello, una ficha baja bajo la barra de arriba y el sello se
 * estampa en ella («¡Nuevo sello! Fin. Has desbloqueado: Vela»). La primera vez en un dispositivo
 * que ya tenía sellos, solo un resumen. En el propio carné no hace falta avisar: se dan por vistos.
 */
export function LogrosToast({ onGo }: { onGo: (path: string) => void }) {
  const { state, ready, loadFailed } = useLibrary()
  const { user } = useAuth()
  const { list } = useAchievements(state)
  const { news, dismiss } = useAwardNews(list, ready && !loadFailed, user?.uid ?? 'guest')
  const path = useHashPath()
  const onCarne = path === '/logros'
  const [leaving, setLeaving] = useState(false)
  const timer = useRef(0)
  const dismissRef = useRef(dismiss)
  dismissRef.current = dismiss

  useEffect(() => {
    if (!news) return
    if (news.kind === 'new') markFresh(news.items.map((a) => a.id))
    if (onCarne) dismissRef.current()
  }, [news, onCarne])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  if (!news || onCarne) return null

  const close = () => {
    if (leaving) return
    setLeaving(true)
    timer.current = window.setTimeout(
      () => {
        setLeaving(false)
        dismiss()
        focusHeading('.app h1')
      },
      reducedMotion() ? 120 : 190,
    )
  }
  const see = () => {
    dismiss()
    onGo('/logros')
    focusHeading('.carne h1')
  }

  const stamps =
    news.kind === 'summary'
      ? [{ key: 'carne', id: 'carne', ink: 'objeto' as const, count: news.count }]
      : news.items.slice(0, 3).map((a) => ({ key: a.id, id: a.id, ink: rewardOf(a).kind, count: undefined }))

  let kicker: string
  let title: string
  let line: string
  if (news.kind === 'summary') {
    kicker = 'Tu carné de lectora'
    title = `Ya tiene ${news.count} ${news.count === 1 ? 'sello' : 'sellos'}`
    line = 'Cada uno te ha regalado algo para tu biblioteca.'
  } else {
    const n = news.items.length
    const titles = news.items.map((a) => a.title)
    kicker = n === 1 ? '¡Nuevo sello!' : `¡${n} sellos nuevos!`
    title = n <= 2 ? joinList(titles) : `${titles[0]}, ${titles[1]} y ${n - 2} más`
    // Con muchos de golpe (una versión con sellos nuevos) la lista no cabría en la ficha.
    line = n <= 4 ? `Has desbloqueado: ${joinList(news.items.map((a) => rewardOf(a).name))}.` : `Has desbloqueado ${n} recompensas para tu biblioteca.`
  }

  return (
    <div className={`seal-toast${leaving ? ' is-leaving' : ''}`} role="status">
      <div className="seal-toast__stamps" style={{ '--n': stamps.length } as CSSProperties} aria-hidden="true">
        {stamps.map((s, k) => (
          <span key={s.key} className="seal-toast__stamp" data-ink={s.ink} style={{ '--k': k } as CSSProperties}>
            <Seal id={s.id} done ink={s.ink} size={60} count={s.count} />
          </span>
        ))}
      </div>
      <div className="seal-toast__text">
        <p className="seal-toast__kicker">{kicker}</p>
        <p className="seal-toast__title">{title}</p>
        <p className="seal-toast__line">{line}</p>
      </div>
      <button type="button" className="btn btn--sm seal-toast__go" onClick={see} disabled={leaving}>
        Ver carné
      </button>
      <button type="button" className="icon-btn seal-toast__close" onClick={close} aria-label="Cerrar el aviso del carné" disabled={leaving}>
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}
