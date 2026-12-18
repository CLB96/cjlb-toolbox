import { describe, expect, it } from 'vitest'
import { clampTolerance, offsetClosed } from './offset'

const square = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
]

const width = (poly: { x: number }[]) => Math.max(...poly.map((p) => p.x)) - Math.min(...poly.map((p) => p.x))

describe('offsetClosed', () => {
  it('crece un cuadrado de 100 con +2 a 104 con las esquinas en punta', () => {
    const out = offsetClosed(square, 2)
    expect(out).toHaveLength(1)
    expect(out[0]).toHaveLength(4)
    expect(width(out[0]!)).toBeCloseTo(104, 3)
  })

  it('encoge el cuadrado con -2 a 96, en cualquier sentido de giro', () => {
    const cw = [...square].reverse()
    for (const poly of [square, cw]) {
      const out = offsetClosed(poly, -2)
      expect(out).toHaveLength(1)
      expect(width(out[0]!)).toBeCloseTo(96, 3)
    }
  })

  it('con +2 crece también si el cuadrado gira en sentido horario', () => {
    expect(width(offsetClosed([...square].reverse(), 2)[0]!)).toBeCloseTo(104, 3)
  })

  it('devuelve lista vacía si el offset interior se come la figura', () => {
    expect(offsetClosed(square, -60)).toEqual([])
  })

  it('con 0 devuelve el mismo polígono', () => {
    const out = offsetClosed(square, 0)
    expect(out).toHaveLength(1)
    expect(width(out[0]!)).toBeCloseTo(100, 3)
  })

  it('con menos de 3 puntos no hace nada', () => {
    expect(offsetClosed([{ x: 0, y: 0 }, { x: 1, y: 1 }], 2)).toEqual([])
  })
})

describe('clampTolerance', () => {
  it('vacío, cero, negativo o no numérico dan 2', () => {
    for (const v of ['', 0, -3, 'abc', undefined]) expect(clampTolerance(v)).toBe(2)
  })

  it('respeta valores válidos y limita a 20', () => {
    expect(clampTolerance(2.5)).toBe(2.5)
    expect(clampTolerance('1.5')).toBe(1.5)
    expect(clampTolerance(99)).toBe(20)
  })
})
