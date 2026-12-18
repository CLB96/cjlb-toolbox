import { describe, expect, it } from 'vitest'
import type { ContourPoint, ImagePoint, Notch } from '../types'
import { flattenContour } from './contourPath'
import { carveVNotches } from './notchCarve'

const pt = (x: number, y: number, type: 'line' | 'bezier' = 'line'): ContourPoint => ({ id: `${x}-${y}`, x, y, type })
const square: ContourPoint[] = [pt(0, 0), pt(100, 0), pt(100, 100), pt(0, 100)]
const squareCw: ContourPoint[] = [pt(0, 0), pt(0, 100), pt(100, 100), pt(100, 0)]
const circle: ContourPoint[] = [pt(50, 0, 'bezier'), pt(100, 50, 'bezier'), pt(50, 100, 'bezier'), pt(0, 50, 'bezier')]

const notch = (x: number, y: number, type: Notch['type'] = 'V', depth = 10): Notch => ({
  id: `n-${type}-${x}`, x, y, type, depth, flipped: false,
})

const area = (poly: ImagePoint[]) =>
  Math.abs(poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]!; return s + a.x * b.y - b.x * a.y }, 0)) / 2

function crosses(p1: ImagePoint, p2: ImagePoint, p3: ImagePoint, p4: ImagePoint): boolean {
  const d = (a: ImagePoint, b: ImagePoint, c: ImagePoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0
}

function selfIntersects(poly: ImagePoint[]): boolean {
  const n = poly.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      if (crosses(poly[i]!, poly[(i + 1) % n]!, poly[j]!, poly[(j + 1) % n]!)) return true
    }
  }
  return false
}

function distToPolygon(p: ImagePoint, poly: ImagePoint[]): number {
  let best = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!
    const b = poly[(i + 1) % poly.length]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
    best = Math.min(best, Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)))
  }
  return best
}

const expectPoints = (out: ImagePoint[], expected: number[][]) => {
  expect(out).toHaveLength(expected.length)
  out.forEach((p, i) => {
    expect(p.x).toBeCloseTo(expected[i]![0]!, 6)
    expect(p.y).toBeCloseTo(expected[i]![1]!, 6)
  })
}

const noRepeats = (poly: ImagePoint[]) =>
  poly.every((p, i) => { const q = poly[(i + 1) % poly.length]!; return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6 })

describe('carveVNotches', () => {
  it('corta el V en el lado superior del cuadrado: 7 puntos, sin la base', () => {
    const out = carveVNotches(square, [notch(50, 0)], 1)
    expectPoints(out, [[0, 0], [45, 0], [50, 10], [55, 0], [100, 0], [100, 100], [0, 100]])
  })

  it('quita del cuadrado exactamente el área del triángulo (base 10, alto 10)', () => {
    expect(area(carveVNotches(square, [notch(50, 0)], 1))).toBeCloseTo(10000 - 50, 6)
  })

  it('sin notches V devuelve el contorno aplanado tal cual (I y T no lo cambian)', () => {
    const flat = flattenContour(square)
    expect(carveVNotches(square, [], 1)).toEqual(flat)
    expect(carveVNotches(square, [notch(50, 0, 'I'), notch(20, 0, 'T')], 1)).toEqual(flat)
  })

  it('corta dos V separados', () => {
    expect(carveVNotches(square, [notch(20, 0), notch(80, 0)], 1)).toHaveLength(10)
  })

  it('con dos V encimados corta solo el primero', () => {
    const out = carveVNotches(square, [notch(52, 0), notch(50, 0)], 1)
    expect(out).toHaveLength(7)
    expect(out.some((p) => Math.abs(p.x - 50) < 1e-9 && Math.abs(p.y - 10) < 1e-9)).toBe(true)
  })

  it('con el contorno en sentido horario el vértice sigue hacia el interior', () => {
    const out = carveVNotches(squareCw, [notch(50, 0)], 1)
    expect(out.some((p) => Math.abs(p.x - 50) < 1e-9 && Math.abs(p.y - 10) < 1e-9)).toBe(true)
    expect(area(out)).toBeCloseTo(10000 - 50, 6)
  })

  it('usa la escala: profundidad 5 mm con 0.5 mm/px son 10 px', () => {
    const out = carveVNotches(square, [notch(50, 0, 'V', 5)], 0.5)
    expect(out.some((p) => Math.abs(p.x - 50) < 1e-9 && Math.abs(p.y - 10) < 1e-9)).toBe(true)
  })

  it('V pegado a una esquina: no se cruza ni repite puntos', () => {
    const out = carveVNotches(square, [notch(3, 0)], 1)
    expectPoints(out, [[0, 0], [3, 10], [8, 0], [100, 0], [100, 100], [0, 100]])
    expect(noRepeats(out)).toBe(true)
    expect(selfIntersects(out)).toBe(false)
  })

  it('V sobre un tramo Bezier: los extremos quedan sobre el contorno y no se cruza', () => {
    const flat = flattenContour(circle)
    const out = carveVNotches(circle, [notch(50, 0)], 1)
    expect(out.length).toBeGreaterThan(flat.length - 40)
    expect(selfIntersects(out)).toBe(false)
    const tip = out.reduce((best, p) => (distToPolygon(p, flat) > distToPolygon(best, flat) ? p : best))
    expect(distToPolygon(tip, flat)).toBeGreaterThan(5)
    const others = out.filter((p) => p !== tip)
    expect(others.every((p) => distToPolygon(p, flat) < 0.01)).toBe(true)
  })
})
