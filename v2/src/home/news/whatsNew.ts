import type { Lang } from '../../i18n/useI18n'

/** Novedad de la versión publicada. Cada publicación reemplaza este objeto con lo nuevo y un `id` distinto. */
export interface ReleaseNews {
  /** Cambia en cada publicación: quien ya pulsó «Entendido» vuelve a ver el anuncio. */
  id: string
  /** Fecha de publicación (YYYY-MM-DD). */
  publishedAt: string
  /** Días que se muestra; 0 = hasta que el admin lo oculte. */
  days: number
  tag: string
  title: Record<Lang, string>
  /** Una novedad por entrada; `**así**` pone negritas. */
  items: Record<Lang, readonly string[]>
}

export const RELEASE_NEWS: ReleaseNews = {
  id: '2026-12-quick-nesting-filas',
  publishedAt: '2026-12-07',
  days: 14,
  tag: 'DICIEMBRE',
  title: { es: 'Esto es lo nuevo', en: 'Here is what is new' },
  items: {
    es: [
      '**Filas ordenadas:** con un solo patrón, el acomodo se repite fila por fila.',
      '**Quick Nesting, varias piezas:** acomoda juntos varios contornos de un mismo DXF.',
      '**Menos desperdicio:** las piezas ahora se encajan por su silueta.',
      '**Cantidad por patrón:** pide un número distinto para cada contorno.',
      '**Varias capas:** elige si el resto se corta en una capa nueva o se deja fuera.',
    ],
    en: [
      '**Tidy rows:** with a single pattern, the layout repeats row by row.',
      '**Quick Nesting, several pieces:** lay out several outlines from one DXF together.',
      '**Less waste:** pieces now fit together by their shape.',
      '**Quantity per pattern:** ask for a different number of each outline.',
      '**Several plies:** choose whether the remainder gets a new ply or is left out.',
    ],
  },
}
