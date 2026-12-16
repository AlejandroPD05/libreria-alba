import { useSyncExternalStore } from 'react'
import { rewardById, type AchievementState, type Reward, type RewardKind } from '../../achievements'
import { formatMinutes } from '../../utils'

/** Miles con punto, también los de cuatro cifras («1.000 páginas»). */
export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** «Vela, Taza de té y Planta». */
export function joinList(items: string[]) {
  if (items.length < 2) return items.join('')
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`
}

/** Para qué sirve cada clase de recompensa, en una frase corta tras su nombre. */
export const KIND_USE: Record<RewardKind, string> = {
  objeto: 'para tus estanterías',
  marcapaginas: 'un marcapáginas para tus libros',
  acabado: 'un acabado para los lomos',
}

export const rewardOf = (a: AchievementState): Reward => rewardById(a.reward) ?? { id: a.reward, kind: 'objeto', name: a.reward }

/** Cuánto falta para un sello, dicho con las cifras de Alba: «420 de 1.000 páginas». */
export function progressLabel(a: AchievementState, yearlyGoal?: number): string {
  const v = Math.max(0, Math.min(a.value, a.goal))
  const g = a.goal
  switch (a.id) {
    case 'primera-pagina':
      return 'Aún no has registrado ninguna lectura'
    case 'fin':
      return 'Aún no has terminado ningún libro'
    case 'cinco':
    case 'diez':
    case 'veinticinco':
    case 'cincuenta':
    case 'cien':
      return `${num(v)} de ${num(g)} libros terminados`
    case 'racha-7':
    case 'racha-30':
    case 'racha-100':
      return `Tu mejor racha: ${v} de ${g} días`
    case 'mil-paginas':
    case 'diez-mil':
    case 'veinticinco-mil':
      return `${num(v)} de ${num(g)} páginas`
    case 'maraton':
    case 'de-un-tiron':
      return `Tu mejor día: ${v} de ${g} páginas`
    case 'noctambula':
      return 'Todavía no has leído de madrugada'
    case 'ladrillo':
      return v ? `El más largo que has terminado tiene ${num(v)} páginas` : 'Aún no has terminado ningún libro'
    case 'otra-vez':
      return 'Todavía no has releído ninguno'
    case 'citas':
    case 'cuaderno':
      return `${v} de ${g} notas`
    case 'exploradora':
      return `${v} de ${g} géneros`
    case 'reto':
      return yearlyGoal ? `${v} de ${g} libros este año` : 'Primero ponte un reto de libros para este año'
    case 'critica':
      return `${v} de ${g} libros valorados`
    case 'favoritos':
      return `${v} de ${g} ${plural(g, 'libro', 'libros')} con cinco estrellas`
    case 'diez-horas':
    case 'cincuenta-horas':
    case 'cien-horas':
      return `${v ? formatMinutes(v) : '0 horas'} de ${g / 60} horas`
    case 'sin-parar':
      return v ? `Tu lectura más larga: ${formatMinutes(v)}` : 'Aún no has apuntado cuánto tiempo lees'
    case 'madrugadora':
      return 'Todavía no has leído tan temprano'
    case 'bocado':
      return 'Aún no has terminado ninguno tan corto'
    case 'finde':
      return `${v} de ${g} fines de semana`
    case 'tres-mes':
      return `Tu mejor mes: ${v} de ${g} libros`
    case 'mismo-autor':
      return `${v} de ${g} libros de un mismo autor`
    case 'diez-autores':
      return `${v} de ${g} autores`
    case 'resenas':
      return `${v} de ${g} reseñas`
    case 'notas-favoritas':
      return `${v} de ${g} notas favoritas`
    case 'estanterias':
      return `${v} de ${g} estanterías`
    case 'coleccion':
      return `${v} de ${g} libros`
    case 'doce-meses':
      return `Tu mejor año: ${v} de ${g} meses`
    case 'aniversario':
      return `${v} de ${g} días`
    default:
      return `${num(v)} de ${num(g)}`
  }
}

// ---------------------------------------------------------------- Sellos nuevos de esta visita

/*
 * Los sellos ganados durante esta visita llevan la marca «Nuevo» en el carné hasta recargar.
 * Los anota el aviso al aparecer; el carné los lee.
 */
let fresh: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()

export function markFresh(ids: string[]) {
  if (ids.every((id) => fresh.has(id))) return
  fresh = new Set([...fresh, ...ids])
  for (const l of listeners) l()
}

export function useFresh() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => fresh,
  )
}
