/* Las exportaciones PNG están dibujadas con los colores literales de Nebulosa. Con otro paquete elegido,
   el contexto del canvas traduce solo los colores de marca (fondos, textos y acentos); los colores de
   estado y de datos quedan igual. Con Nebulosa no se toca nada. */
import { lightenColor, NEBULA_LIGHT } from './exportLight'
import type { PaletteId } from './palettes'

type PackId = Exclude<PaletteId, 'nebulosa'>
type Colors = { bg0: string; bg1: string; bg2: string; fg: string; mu: string; a1: string; a2: string }

const c = (s: string): Colors => {
  const [bg0, bg1, bg2, fg, mu, a1, a2] = s.split(' ').map((h) => `#${h}`) as [string, string, string, string, string, string, string]
  return { bg0, bg1, bg2, fg, mu, a1, a2 }
}

export const EXPORT_PACKS: Record<PackId, { dark: Colors; light: Colors }> = {
  lima: { dark: c('26272a 18191b 0e0e10 ecede8 a3a59a c6f432 8fd619'), light: c('f6f7f4 ebece8 f1f2ef 1c1d1a 5c5e55 4d7c0f 3f6a0a') },
  galactico: { dark: c('12306b 0a1840 030818 e8f0ff 9fb4e0 4fc3ff 5e70ff'), light: c('eaf2ff d6e4ff e4ecff 0c1f4a 4a5f8f 1a62c4 3a4fd8') },
  aurora: { dark: c('0f4a43 082a2c 030f12 e6fff8 9fd1c4 4be0b8 3fb0ff'), light: c('e6fbf4 d2f1ea dff4f8 0b2e29 3f6b63 0f766e 0e7490') },
  marte: { dark: c('5a2414 2a120c 0e0605 fdeee4 d1a995 ff8a4c e0533d'), light: c('fff1e6 f6dccb f3e3d3 3a170c 7a4a38 c2410c 9a2f1a') },
  dorado: { dark: c('26272a 18191b 0e0e10 eceae4 a19e94 d4af37 b8892b'), light: c('f7f6f3 ecebe7 f2f1ee 1c1c1e 5e5c55 8a6a12 6f530c') },
}

/** Color de Nebulosa → [tema del paquete, color base, color con el que se mezcla, proporción]. */
type Rule = ['dark' | 'light', keyof Colors, (keyof Colors | 'white')?, number?]

const RULES: Record<string, Rule> = {
  // exportaciones oscuras
  '3b1a5e': ['dark', 'bg0'], '2a1445': ['dark', 'bg0'], '160c2e': ['dark', 'bg1'], '07061a': ['dark', 'bg2'],
  '1a1038': ['dark', 'bg1', 'bg2', 0.5], '1d1240': ['dark', 'bg1', 'fg', 0.05], '24183d': ['dark', 'bg1', 'fg', 0.07],
  '2a1a52': ['dark', 'bg1', 'fg', 0.1], 'efe9ff': ['dark', 'fg'], 'b3a6d9': ['dark', 'mu'], 'b4aadc': ['dark', 'mu'],
  '9a8fc0': ['dark', 'mu', 'bg1', 0.18], 'd16bff': ['dark', 'a1'], 'c13cff': ['dark', 'a1'],
  'e2b4ff': ['dark', 'a1', 'white', 0.35], '6a7bff': ['dark', 'a2'],
  // exportaciones claras
  'efe0ff': ['light', 'bg1'], 'fbf7ff': ['light', 'bg0', 'white', 0.5], 'f1ebfc': ['light', 'bg2'],
  'f3ecff': ['light', 'bg2'], 'e9e2ff': ['light', 'bg1'], '251a40': ['light', 'fg'], '6d6290': ['light', 'mu'],
  '8a7fae': ['light', 'mu', 'bg0', 0.2], '8b3fd9': ['light', 'a1'],
}

const rgbOf = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hexOf = (rgb: number[]) => rgb.map((v) => v.toString(16).padStart(2, '0')).join('')

function parse(color: string): { key: string; alpha: string | null } | null {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)
  if (hex) return { key: hex[1]!.toLowerCase(), alpha: null }
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(color)
  return m ? { key: hexOf([m[1], m[2], m[3]].map(Number)), alpha: m[4] ?? null } : null
}

export function tintColor(color: string, pack: PackId): string {
  const p = parse(color)
  const rule = p && RULES[p.key]
  if (!p || !rule) return color
  const [theme, base, other, ratio = 0] = rule
  const colors = EXPORT_PACKS[pack][theme]
  let rgb = rgbOf(colors[base].slice(1))
  if (other) {
    const to = other === 'white' ? [255, 255, 255] : rgbOf(colors[other].slice(1))
    rgb = rgb.map((v, i) => Math.round(v + (to[i]! - v) * ratio))
  }
  return p.alpha === null ? `#${hexOf(rgb)}` : `rgba(${rgb.join(', ')}, ${p.alpha})`
}

function descriptorOf(target: object, name: string): PropertyDescriptor | undefined {
  for (let o: object | null = target; o; o = Object.getPrototypeOf(o) as object | null) {
    const d = Object.getOwnPropertyDescriptor(o, name)
    if (d) return d
  }
  return undefined
}

type Mapper = (color: string, use: 'fill' | 'stroke') => string

/** null si no hay nada que traducir. `followTheme`: exportación dibujada en oscuro que sigue el modo claro. */
function mapperFor(followTheme: boolean): Mapper | null {
  const { palette, theme } = document.documentElement.dataset
  const id = palette && palette in EXPORT_PACKS ? (palette as PackId) : null
  if (followTheme && theme === 'light') {
    const colors = id ? EXPORT_PACKS[id].light : NEBULA_LIGHT
    return (color, use) => {
      const p = parse(color)
      return p ? lightenColor(p.key, p.alpha, color, colors, use) : color
    }
  }
  return id ? (color) => tintColor(color, id) : null
}

/** Igual que tintCanvas, para canvas que dibuja Chart.js: solo pide el contexto si hay algo que traducir. */
export function tintElement(canvas: HTMLCanvasElement, followTheme = false): void {
  if (!mapperFor(followTheme)) return
  const ctx = canvas.getContext('2d')
  if (ctx) tintCanvas(ctx, [], followTheme)
}

/** Prepara el contexto de un canvas de exportación. `keep` lista colores que allí son datos. */
export function tintCanvas<T extends CanvasRenderingContext2D>(
  ctx: T, keep: readonly string[] = [], followTheme = false,
): T {
  const mapper = mapperFor(followTheme)
  if (!mapper) return ctx
  const map = (v: unknown, use: 'fill' | 'stroke' = 'fill') =>
    typeof v === 'string' && !keep.includes(v) ? mapper(v, use) : v

  for (const name of ['fillStyle', 'strokeStyle', 'shadowColor']) {
    const d = descriptorOf(ctx, name)
    let plain: unknown = d?.value
    Object.defineProperty(ctx, name, {
      configurable: true,
      get: () => (d?.get ? (d.get.call(ctx) as unknown) : plain),
      set: (v: unknown) => {
        const next = map(v, name === 'strokeStyle' ? 'stroke' : 'fill')
        if (d?.set) d.set.call(ctx, next)
        else plain = next
      },
    })
  }
  for (const name of ['createLinearGradient', 'createRadialGradient'] as const) {
    const original = ctx[name] as ((...args: number[]) => CanvasGradient) | undefined
    if (!original) continue
    Object.defineProperty(ctx, name, {
      configurable: true,
      value: (...args: number[]) => {
        const gradient = original.apply(ctx, args)
        const add = gradient.addColorStop.bind(gradient)
        gradient.addColorStop = (offset: number, color: string) => add(offset, map(color) as string)
        return gradient
      },
    })
  }
  return ctx
}
