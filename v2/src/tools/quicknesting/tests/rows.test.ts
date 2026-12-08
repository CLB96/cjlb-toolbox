import { describe, expect, it } from 'vitest'
import { pack } from '../logic/engine'
import type { NestPayload, NestResult } from '../logic/types'

// Barra doblada con dientes: se encaja consigo misma, pero no por su caja envolvente.
const BENT = [[20, 0], [100, 0], [100, 400], [170, 490], [160, 530], [145, 530], [140, 515], [125, 510],
  [130, 495], [115, 485], [100, 475], [20, 410]].map(([x, y]) => [x, y])

const job = (extra: Partial<NestPayload> = {}): NestPayload => ({
  width: 1450, length: 2500, gap: 3, mode: 'auto', rotation: 'fixed', angle: 30,
  pieces: [{ id: 'bent', points: BENT }], ...extra,
})

/** Esquinas izquierdas por fila, de abajo arriba. */
function rows(result: NestResult): number[][] {
  const byY = new Map<number, number[]>()
  for (const p of result.placements) {
    const y = Math.round(Math.min(...p.points.map((q) => q[1])))
    byY.set(y, [...(byY.get(y) ?? []), Math.min(...p.points.map((q) => q[0]))])
  }
  return [...byY].sort((a, b) => a[0] - b[0]).map(([, xs]) => xs.sort((a, b) => a - b))
}

const steps = (values: number[]) => values.slice(1).map((v, i) => v - values[i])

describe('un solo patrón: todas las filas iguales', () => {
  it('repite la fila de abajo hasta llenar el largo', () => {
    const result = pack(job())
    const all = rows(result)
    expect(all.length).toBeGreaterThanOrEqual(4)
    for (const row of all) {
      expect(row.length).toBeGreaterThanOrEqual(all[0].length - 1)
      for (const step of steps(row)) expect(step).toBeCloseTo(all[0][1] - all[0][0], 1)
    }
    expect(result.count).toBeGreaterThanOrEqual(all.length * (all[0].length - 1))
  }, 30000)

  it('en manual coloca la cantidad pedida en filas ordenadas', () => {
    const result = pack(job({ mode: 'manual', quantity: 30 }))
    expect(result.count).toBe(30)
    const all = rows(result)
    for (const row of all) for (const step of steps(row)) expect(step).toBeCloseTo(all[0][1] - all[0][0], 1)
  }, 30000)
})

describe('en manual las filas no gastan más rollo', () => {
  it('cede ante un encaje claramente más corto', () => {
    const result = pack(job({ mode: 'manual', quantity: 40, angle: 0, pieces: [{ id: 't', points: [[0, 0], [250, 0], [100, 220]] }] }))
    expect(result.count).toBe(40)
    expect(result.length).toBeLessThan(1600)
  }, 30000)
})
