import { describe, expect, it } from 'vitest'
import type { ImagePoint } from '../types'
import { applyH } from './perspective'
import { PAPER_SIZES, planFromSheet } from './sheetRectify'

/** Proyecta una hoja de w×h mm inclinada con una cámara de foco f: devuelve sus 4 esquinas (arriba-izq, arriba-der, abajo-der, abajo-izq). */
function shoot(w: number, h: number, tiltDeg: number, photoW = 1600, photoH = 1200, f = 1400): ImagePoint[] {
  const a = (tiltDeg * Math.PI) / 180
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => {
    const y1 = y! * Math.cos(a)
    const z1 = y! * Math.sin(a)
    const tz = 1.8 * Math.max(w, h) * (f / 900)
    return { x: photoW / 2 + (f * x!) / (z1 + tz), y: photoH / 2 + (f * y1) / (z1 + tz) }
  })
}

const LETTER = PAPER_SIZES.letter
const A4 = PAPER_SIZES.a4

describe('calibrar con una hoja', () => {
  it('Carta mide 215.9 × 279.4 mm y A4 210 × 297 mm', () => {
    expect(LETTER).toEqual({ w: 215.9, h: 279.4 })
    expect(A4).toEqual({ w: 210, h: 297 })
  })

  it('hoja Carta vertical: detecta vertical y la escala hace que la hoja mida 215.9 mm de ancho', () => {
    const r = planFromSheet(shoot(215.9, 279.4, 14), LETTER.w, LETTER.h, 1600, 1200)!
    expect(r.orientation).toBe('portrait')
    expect(r.factor * r.plan.rect.w).toBeCloseTo(215.9, 1)
    expect(r.factor * r.plan.rect.h).toBeCloseTo(279.4, 1)
    expect(r.mismatchPercent).toBeLessThan(1)
  })

  it('hoja A4 acostada: detecta horizontal y sale la escala correcta', () => {
    const r = planFromSheet(shoot(297, 210, 12), A4.w, A4.h, 1600, 1200)!
    expect(r.orientation).toBe('landscape')
    expect(r.factor * r.plan.rect.w).toBeCloseTo(297, 1)
    expect(r.factor * r.plan.rect.h).toBeCloseTo(210, 1)
  })

  it('«Girar 90°» cambia la orientación y la escala', () => {
    const corners = shoot(215.9, 279.4, 10)
    const auto = planFromSheet(corners, LETTER.w, LETTER.h, 1600, 1200)!
    const flipped = planFromSheet(corners, LETTER.w, LETTER.h, 1600, 1200, true)!
    expect(flipped.orientation).toBe('landscape')
    expect(flipped.factor * flipped.plan.rect.w).toBeCloseTo(279.4, 1)
    expect(flipped.factor).not.toBeCloseTo(auto.factor, 3)
  })

  it('los puntos de referencia quedan en el borde de arriba de la hoja enderezada, separados por su medida real', () => {
    const corners = shoot(215.9, 279.4, 14)
    const r = planFromSheet(corners, LETTER.w, LETTER.h, 1600, 1200)!
    const d = Math.hypot(r.p2.x - r.p1.x, r.p2.y - r.p1.y)
    expect(d * r.factor).toBeCloseTo(r.realMm, 1)
    const tl = applyH(r.plan.h, corners[0]!.x, corners[0]!.y)!
    expect(r.p1.x).toBeCloseTo(tl.x, 3)
  })

  it('con otro tamaño de hoja marcado (A4 en vez de Carta) avisa con una diferencia grande', () => {
    const r = planFromSheet(shoot(210, 297, 8), LETTER.w, LETTER.h, 1600, 1200)!
    expect(r.mismatchPercent).toBeGreaterThan(5)
  })

  it('medidas no válidas o esquinas degeneradas dan null', () => {
    const corners = shoot(215.9, 279.4, 10)
    expect(planFromSheet(corners, 0, 279.4, 1600, 1200)).toBeNull()
    expect(planFromSheet(corners, 215.9, -3, 1600, 1200)).toBeNull()
    const line = [0, 1, 2, 3].map((i) => ({ x: 100 + i * 10, y: 100 })) as ImagePoint[]
    expect(planFromSheet(line, LETTER.w, LETTER.h, 1600, 1200)).toBeNull()
  })
})
