import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { EXPORT_PACKS, tintColor, tintCanvas } from './exportTint'
import { PALETTES } from './palettes'

class FakeGradient {
  stops: string[] = []
  addColorStop(_: number, color: string) { this.stops.push(color) }
}
class FakeCtx {
  #fill = ''
  get fillStyle() { return this.#fill }
  set fillStyle(v: string) { this.#fill = v }
  strokeStyle = ''
  shadowColor = ''
  createLinearGradient() { return new FakeGradient() }
  createRadialGradient() { return new FakeGradient() }
}
const fake = () => tintCanvas(new FakeCtx() as unknown as CanvasRenderingContext2D)

describe('colores de exportación por paquete', () => {
  beforeEach(() => { delete document.documentElement.dataset.palette })

  it('con Nebulosa no cambia nada', () => {
    const ctx = fake()
    ctx.fillStyle = '#160c2e'
    expect(ctx.fillStyle).toBe('#160c2e')
  })

  it('cambia fondo, texto y acento conservando la transparencia', () => {
    document.documentElement.dataset.palette = 'lima'
    const ctx = fake()
    ctx.fillStyle = '#160c2e'
    expect(ctx.fillStyle).toBe('#18191b')
    ctx.strokeStyle = 'rgba(209,107,255,.55)'
    expect(ctx.strokeStyle).toBe('rgba(198, 244, 50, .55)')
    const g = ctx.createLinearGradient(0, 0, 1, 1) as unknown as FakeGradient & CanvasGradient
    g.addColorStop(0, '#3b1a5e')
    expect(g.stops).toEqual(['#26272a'])
    expect(tintColor('#251a40', 'lima')).toBe('#1c1d1a')
  })

  it('respeta colores de datos y los que se piden conservar', () => {
    document.documentElement.dataset.palette = 'marte'
    expect(tintColor('#59c97f', 'marte')).toBe('#59c97f')
    expect(tintColor('rgba(114,168,255,0.85)', 'marte')).toBe('rgba(114,168,255,0.85)')
    const ctx = tintCanvas(new FakeCtx() as unknown as CanvasRenderingContext2D, ['#d16bff'])
    ctx.fillStyle = '#d16bff'
    expect(ctx.fillStyle).toBe('#d16bff')
  })

  it('usa los mismos hex que palettes.css', () => {
    const css = readFileSync('src/theme/palettes.css', 'utf8')
    for (const { id } of PALETTES) {
      if (id === 'nebulosa') continue
      for (const theme of ['dark', 'light'] as const) {
        const start = css.indexOf(`:root[data-palette='${id}'][data-theme='${theme}']`)
        const block = css.slice(start, css.indexOf('}', start))
        const c = EXPORT_PACKS[id][theme]
        expect(block).toContain(`--fg: ${c.fg};`)
        expect(block).toContain(`--accent-1: ${c.a1};`)
        expect(block).toContain(`--accent-2: ${c.a2};`)
        for (const bg of [c.bg0, c.bg1, c.bg2]) expect(block).toContain(bg)
      }
    }
  })
})
