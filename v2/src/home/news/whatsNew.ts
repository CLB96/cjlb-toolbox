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
  id: '2026-12-paquetes-de-color',
  publishedAt: '2026-12-05',
  days: 14,
  tag: 'DICIEMBRE',
  title: { es: 'Esto es lo nuevo', en: 'Here is what is new' },
  items: {
    es: [
      '**Elige tus colores:** Grafito lima, Azul galáctico, Aurora, Marte y Grafito dorado, junto al botón de tema.',
      '**Tus PNG combinan contigo:** salen con tus colores, en claro u oscuro.',
      '**GapCheck:** los porcentajes del PNG ya no se aprietan.',
      '**Detalles pulidos:** menú circular y fondos de Gantt corregidos.',
    ],
    en: [
      '**Pick your colors:** Lime graphite, Galactic blue, Aurora, Mars and Golden graphite, next to the theme button.',
      '**Your PNGs match you:** they come out in your colors, light or dark.',
      '**GapCheck:** the percentages in the PNG are no longer squeezed.',
      '**Polished details:** circular menu and Gantt backgrounds fixed.',
    ],
  },
}
