// Cantidades distintas por patrón y qué hacer con el resto que no completa las capas.
import { completionMessage, requestOptions, validateSettings } from '../logic/plans'
import { nest } from '../logic/roll'
import type { NestPayload, NestResult } from '../logic/types'
import { expectLayout, job, square } from './helpers'

const two = (extra: Partial<NestPayload>): NestPayload =>
  job({ mode: 'manual', quantity: 1, pieces: [square('a'), square('b', 10, 30)], ...extra })

const totals = (r: NestResult) => {
  const out: Record<string, number> = {}
  for (const g of r.plyPlan!.groups) {
    expectLayout(g, g.width!, g.length!, r.gap, g.margin ?? 0)
    for (const p of g.placements) out[p.id] = (out[p.id] ?? 0) + g.layers
  }
  return out
}

describe('cantidades por patrón', () => {
  it('por capa: coloca exactamente lo pedido de cada uno', () => {
    const result = nest(two({ quantities: { a: 3, b: 1 } }))
    expect(result.placements.map((p) => p.id).sort()).toEqual(['a', 'a', 'a', 'b'])
    expect([result.missing, result.status]).toEqual([0, 'request_fulfilled'])
  })

  it('varias capas: capas idénticas y el resto en una capa nueva', () => {
    const result = nest(two({ quantities: { a: 20, b: 6 }, plyMode: 'total', plyLength: 22 }))
    expect(result.plyPlan!.groups.map((g) => [g.layers, g.count, g.kind])).toEqual([[6, 4, 'full'], [1, 2, 'partial']])
    expect(totals(result)).toEqual({ a: 20, b: 6 })
    expect([result.plyPlan!.missing, result.plyPlan!.complete]).toEqual([0, true])
  })

  it('varias capas: el resto se puede dejar fuera y se informa', () => {
    const result = nest(two({ quantities: { a: 20, b: 6 }, plyMode: 'total', plyLength: 22, omitRemainder: true }))
    expect(result.plyPlan!.groups.map((g) => [g.layers, g.count])).toEqual([[6, 4]])
    expect(totals(result)).toEqual({ a: 18, b: 6 })
    expect([result.plyPlan!.missing, result.plyPlan!.leftOut]).toEqual([2, { a: 2 }])
    expect(completionMessage(result)).toEqual({ key: 'planOmitted', values: { missing: 2 } })
  })

  it('misma cantidad: dejar fuera quita la capa parcial, pero no la única capa', () => {
    const one = { ...job({ pieces: [square()] }), mode: 'manual' as const, plyMode: 'total' as const, plyLength: 22, omitRemainder: true }
    const five = nest({ ...one, quantity: 5 })
    expect([five.plyPlan!.groups.map((g) => g.count), five.plyPlan!.leftOut]).toEqual([[4], { s: 1 }])
    const three = nest({ ...one, quantity: 3 })
    expect([three.plyPlan!.groups.map((g) => g.count), three.plyPlan!.leftOut]).toEqual([[3], undefined])
  })

  it('la petición lleva cantidades solo en manual y valida cada una', () => {
    const base = { width: 100, length: 100, gap: 2, mode: 'manual' as const, quantity: 1, rotation: 'fixed' as const, angle: 0 }
    const extras = { marginEnabled: false, margin: 0, multiplePlies: false, quantities: { a: 2, b: 0 }, omitRemainder: true }
    const request = requestOptions(base, extras)
    expect([request.quantities, request.omitRemainder]).toEqual([{ a: 2, b: 0 }, undefined])
    expect(requestOptions(base, { ...extras, multiplePlies: true }).omitRemainder).toBe(true)
    expect(requestOptions({ ...base, mode: 'auto' }, extras).quantities).toBeUndefined()
    expect(validateSettings(request, 2, true)).toBeNull()
    expect(validateSettings({ ...request, quantities: { a: 0, b: 0 } }, 2, true)).toBe('invalid_quantities')
    expect(validateSettings({ ...request, quantities: { a: 1.5, b: 1 } }, 2, true)).toBe('invalid_quantities')
  })
})
