/* Bondline, GapCheck y GageFlow dibujan su PNG en oscuro. Con la app en claro, sus colores se traducen
   a la versión clara del paquete: fondos, textos, velos, fichas y colores de estado legibles sobre claro. */

export type LightBase = { bg0: string; bg1: string; bg2: string; fg: string; mu: string; a1: string; a2: string }

export const NEBULA_LIGHT: LightBase = {
  bg0: '#efe0ff', bg1: '#fbf7ff', bg2: '#f1ebfc', fg: '#251a40', mu: '#6d6290', a1: '#8b3fd9', a2: '#4a5fe8',
}

const BRAND: Record<string, keyof LightBase> = {
  '3b1a5e': 'bg0', '2a1445': 'bg0', '160c2e': 'bg1', '07061a': 'bg2', 'efe9ff': 'fg', 'b3a6d9': 'mu',
  '9a8fc0': 'mu', 'b4aadc': 'mu', 'd16bff': 'a1', 'c13cff': 'a1', 'e2b4ff': 'a1', '6a7bff': 'a2',
}

/** Fichas oscuras → su fondo claro; textos y trazos brillantes → un tono legible sobre claro. */
const FIXED: Record<string, string> = {
  '1a2437': '#eef1f6', '0c2d33': '#e2f7fb', '24183d': '#f0eafe', '10281a': '#e7f7ec', '322712': '#fdf2dc',
  'a9b6cd': '#4d586c', '22d3ee': '#0e7490', 'a78bfa': '#6d28d9', '59c97f': '#217a45', 'f8b84f': '#8a5a00',
  '9ae5b1': '#217543', 'ffd78f': '#8a5a00', 'a8cbff': '#235fd2', 'ffb0ba': '#b82c3f', '7cf0c4': '#0f7a56',
  'ffd166': '#8a5a00', 'ff8a9b': '#b3263e', '8fb4ff': '#2a4fc4',
}

/** A partir de esta opacidad un blanco es un detalle sobre un marcador de color: se conserva. */
const SOLID_WHITE = 0.4

const rgbText = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')

export function lightenColor(
  key: string, alpha: string | null, original: string, colors: LightBase, use: 'fill' | 'stroke',
): string {
  if (key === 'ffffff') {
    if (alpha === null || Number(alpha) >= SOLID_WHITE) return original
    return use === 'fill' && Number(alpha) < 0.1 ? 'rgba(255, 255, 255, 0.65)' : `rgba(${rgbText(colors.fg)}, ${alpha})`
  }
  const brand = BRAND[key]
  const hex = brand ? colors[brand] : FIXED[key]
  if (!hex) return original
  return alpha === null ? hex : `rgba(${rgbText(hex)}, ${alpha})`
}
