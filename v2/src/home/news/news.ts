import type { Lang } from '../../i18n/useI18n'
import type { ReleaseNews } from './whatsNew'

const DAY_MS = 86_400_000
export const MAX_ITEMS = 6
export const MAX_ITEM_LENGTH = 200
export const MAX_TITLE_LENGTH = 80
export const MAX_TAG_LENGTH = 24
export const MAX_DAYS = 365

/** Texto guardado por el admin en `announcement/current`; solo vale mientras `baseId` sea la versión publicada. */
export interface NewsDoc {
  baseId: string
  id: string
  title: string
  tag: string
  items: string[]
  publishedAt: number
  days: number
  visible: boolean
}

export interface ResolvedNews {
  id: string
  baseId: string
  title: string
  tag: string
  items: string[]
  publishedAt: number
  days: number
  visible: boolean
  custom: boolean
}

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max

/** Devuelve el documento si es válido; `undefined` si falta algo o no cumple los límites. */
export function parseNewsDoc(data: unknown): NewsDoc | undefined {
  if (typeof data !== 'object' || data === null) return undefined
  const d = data as Record<string, unknown>
  const { items } = d
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) return undefined
  if (!items.every((i) => isText(i, MAX_ITEM_LENGTH) && i.trim() !== '')) return undefined
  if (!isText(d.baseId, 64) || !isText(d.id, 96) || !isText(d.title, MAX_TITLE_LENGTH) || !isText(d.tag, MAX_TAG_LENGTH)) {
    return undefined
  }
  const { publishedAt, days, visible } = d
  if (typeof publishedAt !== 'number' || !Number.isFinite(publishedAt)) return undefined
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 0 || days > MAX_DAYS) return undefined
  if (typeof visible !== 'boolean') return undefined
  return { baseId: d.baseId, id: d.id, title: d.title, tag: d.tag, items: items as string[], publishedAt, days, visible }
}

/** Lo que se muestra: el texto del admin si es de esta versión; si no, la novedad de la versión. */
export function resolveNews(release: ReleaseNews, remote: NewsDoc | null, lang: Lang): ResolvedNews {
  if (remote && remote.baseId === release.id) return { ...remote, custom: true }
  return {
    id: release.id,
    baseId: release.id,
    title: release.title[lang],
    tag: release.tag,
    items: [...release.items[lang]],
    publishedAt: Date.parse(`${release.publishedAt}T00:00:00`),
    days: release.days,
    visible: true,
    custom: false,
  }
}

/** Momento en que se oculta solo, o `null` si no caduca. */
export function endsAt(news: Pick<ResolvedNews, 'publishedAt' | 'days'>): number | null {
  return news.days > 0 ? news.publishedAt + news.days * DAY_MS : null
}

export function isExpired(news: Pick<ResolvedNews, 'publishedAt' | 'days'>, now: number): boolean {
  const end = endsAt(news)
  return end !== null && now >= end
}

export function isShown(news: ResolvedNews, now: number): boolean {
  return news.visible && !isExpired(news, now)
}

/** Días enteros que faltan (mínimo 1 mientras siga visible); `null` si no caduca. */
export function daysLeft(news: Pick<ResolvedNews, 'publishedAt' | 'days'>, now: number): number | null {
  const end = endsAt(news)
  return end === null ? null : Math.max(1, Math.ceil((end - now) / DAY_MS))
}

/** Convierte el texto del editor (una novedad por línea) en la lista a guardar. */
export function linesToItems(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '')
}

const seenKey = (uid: string) => `cjlb.news.seen.${uid}`

export function hasSeen(uid: string, id: string): boolean {
  try {
    return localStorage.getItem(seenKey(uid)) === id
  } catch {
    return false
  }
}

export function markSeen(uid: string, id: string): void {
  try {
    localStorage.setItem(seenKey(uid), id)
  } catch {
    // almacenamiento bloqueado: el anuncio volverá a salir abierto
  }
}
