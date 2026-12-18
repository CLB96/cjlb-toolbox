import { describe, expect, it } from 'vitest'
import { applyH } from './perspective'
import { planFromRulers, scaleAfter, type Ruler } from './rulerRectify'

const W = 4160
const H = 2340
const F = 0.8 * W // el foco típico que supone la app
const CX = W / 2
const CY = H / 2

/** Foto de una mesa plana desde una cámara inclinada `deg` grados (positivo: lo de abajo queda más lejos). */
function camera(deg: number, height = 900, focal = F) {
  const th = (deg * Math.PI) / 180
  const s = Math.sin(th)
  const c = Math.cos(th)
  return (X: number, Y: number) => {
    const vd = Y * s + height * c
    return { x: CX + (focal * X) / vd, y: CY + (focal * (Y * c - height * s)) / vd }
  }
}

const ruler = (photo: ReturnType<typeof camera>, Y: number, X0 = -75): Ruler => ({ a: photo(X0, Y), b: photo(X0 + 150, Y), mm: 150 })

/** Distancia en mm, medida en la foto enderezada con la escala de las reglas. */
function measure(photo: ReturnType<typeof camera>, rulers: [Ruler, Ruler], p: [number, number], q: [number, number]) {
  const plan = planFromRulers(rulers[0], rulers[1], W, H)!
  const { factor } = scaleAfter(plan, rulers[0], rulers[1])
  const a = applyH(plan.h, photo(...p).x, photo(...p).y)!
  const b = applyH(plan.h, photo(...q).x, photo(...q).y)!
  return Math.hypot(b.x - a.x, b.y - a.y) * factor
}

describe('planFromRulers', () => {
  it.each([4, 8, -6])('con la cámara a %i° el ancho y el alto salen exactos en toda la foto', (deg) => {
    const photo = camera(deg)
    const rulers: [Ruler, Ruler] = [ruler(photo, -400, -300), ruler(photo, 400, 150)]
    for (const [p, q, truth] of [
      [[-300, -420], [300, -420], 600],
      [[-300, 0], [300, 0], 600],
      [[-300, 420], [300, 420], 600],
      [[0, -420], [0, 420], 840],
      [[300, -420], [300, 420], 840],
    ] as [[number, number], [number, number], number][]) {
      expect(Math.abs(measure(photo, rulers, p, q) / truth - 1)).toBeLessThan(0.0015)
    }
  })

  it('sin la corrección, con la misma foto, una sola regla falla más de 5 % en el ancho de arriba', () => {
    const photo = camera(8)
    const mid = ruler(photo, 0)
    const mmPerPx = 150 / Math.hypot(mid.b.x - mid.a.x, mid.b.y - mid.a.y)
    const a = photo(-300, -420)
    const b = photo(300, -420)
    expect(Math.abs((Math.hypot(b.x - a.x, b.y - a.y) * mmPerPx) / 600 - 1)).toBeGreaterThan(0.05)
  })

  it('si el foco supuesto se equivoca un 20 %, el error sigue por debajo de 0.7 %', () => {
    const photo = camera(8, 900, F * 1.2)
    const rulers: [Ruler, Ruler] = [ruler(photo, -400), ruler(photo, 400)]
    for (const [p, q, truth] of [
      [[-300, -420], [300, -420], 600],
      [[-300, 420], [300, 420], 600],
      [[0, -420], [0, 420], 840],
    ] as [[number, number], [number, number], number][]) {
      expect(Math.abs(measure(photo, rulers, p, q) / truth - 1)).toBeLessThan(0.007)
    }
  })

  it('con la cámara de frente (sin inclinación) la foto casi no cambia', () => {
    const photo = camera(0)
    const plan = planFromRulers(ruler(photo, -400), ruler(photo, 400), W, H)!
    expect(plan.tiltDeg).toBeCloseTo(0, 3)
    const p = photo(300, 200)
    const q = applyH(plan.h, p.x, p.y)!
    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(2 * Math.max(1, plan.width / W) * 600)
  })

  it('devuelve la inclinación estimada en grados, con signo', () => {
    expect(planFromRulers(ruler(camera(6), -400), ruler(camera(6), 400), W, H)!.tiltDeg).toBeCloseTo(6, 0)
    expect(planFromRulers(ruler(camera(-6), -400), ruler(camera(-6), 400), W, H)!.tiltDeg).toBeCloseTo(-6, 0)
  })

  it('las dos reglas en la misma fila no permiten calcular nada', () => {
    const photo = camera(6)
    expect(planFromRulers(ruler(photo, 0, -300), ruler(photo, 0, 150), W, H)).toBeNull()
  })

  it('una regla de largo cero o con medida cero da null', () => {
    const photo = camera(6)
    const ok = ruler(photo, -400)
    expect(planFromRulers({ ...ok, b: ok.a }, ruler(photo, 400), W, H)).toBeNull()
    expect(planFromRulers({ ...ok, mm: 0 }, ruler(photo, 400), W, H)).toBeNull()
  })
})

describe('scaleAfter', () => {
  it('las dos reglas miden lo mismo después de enderezar, y la escala es mm por píxel', () => {
    const photo = camera(8)
    const r1 = ruler(photo, -400)
    const r2 = ruler(photo, 400)
    const plan = planFromRulers(r1, r2, W, H)!
    const out = scaleAfter(plan, r1, r2)
    expect(out.mismatchPercent).toBeLessThan(0.05)
    const len = Math.hypot(out.p2.x - out.p1.x, out.p2.y - out.p1.y)
    expect(len * out.factor).toBeCloseTo(150, 0)
  })
})
