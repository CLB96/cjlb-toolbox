import { beforeEach, describe, expect, it } from 'vitest'
import { tintCanvas } from './exportTint'

class FakeCtx {
  fillStyle = ''
  strokeStyle = ''
  shadowColor = ''
}
const fake = (follow: boolean) => tintCanvas(new FakeCtx() as unknown as CanvasRenderingContext2D, [], follow)

describe('exportaciones dibujadas en oscuro con la app en claro', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.palette
    document.documentElement.dataset.theme = 'light'
  })

  it('con Nebulosa clara cambia fondo, texto, velos y colores de estado', () => {
    const ctx = fake(true)
    ctx.fillStyle = '#160c2e'
    expect(ctx.fillStyle).toBe('#fbf7ff')
    ctx.fillStyle = '#efe9ff'
    expect(ctx.fillStyle).toBe('#251a40')
    ctx.fillStyle = 'rgba(255,255,255,.07)'
    expect(ctx.fillStyle).toBe('rgba(255, 255, 255, 0.65)')
    ctx.strokeStyle = 'rgba(255,255,255,.16)'
    expect(ctx.strokeStyle).toBe('rgba(37, 26, 64, .16)')
    ctx.fillStyle = '#59c97f'
    expect(ctx.fillStyle).toBe('#217a45')
    ctx.strokeStyle = 'rgba(255,255,255,.7)'
    expect(ctx.strokeStyle).toBe('rgba(255,255,255,.7)')
  })

  it('usa los tonos claros del paquete elegido', () => {
    document.documentElement.dataset.palette = 'lima'
    const ctx = fake(true)
    ctx.fillStyle = '#efe9ff'
    expect(ctx.fillStyle).toBe('#1c1d1a')
  })

  it('no afecta a las exportaciones que ya eligen su modo, ni a la app en oscuro', () => {
    const own = fake(false)
    own.fillStyle = '#160c2e'
    expect(own.fillStyle).toBe('#160c2e')
    document.documentElement.dataset.theme = 'dark'
    const dark = fake(true)
    dark.fillStyle = '#160c2e'
    expect(dark.fillStyle).toBe('#160c2e')
  })
})
