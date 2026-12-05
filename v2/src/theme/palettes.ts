/** Paquetes de color en el orden del selector. Los colores viven en tokens.css y palettes.css. */
export const PALETTES = [
  { id: 'nebulosa', swatch: ['#3b1a5e', '#d16bff'] },
  { id: 'lima', swatch: ['#18191b', '#c6f432'] },
  { id: 'galactico', swatch: ['#12306b', '#4fc3ff'] },
  { id: 'aurora', swatch: ['#0f4a43', '#4be0b8'] },
  { id: 'marte', swatch: ['#5a2414', '#ff8a4c'] },
  { id: 'dorado', swatch: ['#18191b', '#d4af37'] },
] as const

export type PaletteId = (typeof PALETTES)[number]['id']
