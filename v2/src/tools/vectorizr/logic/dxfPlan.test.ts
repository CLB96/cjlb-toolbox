import { describe, expect, it } from 'vitest'
import type { ContourPoint, Drill, ImagePoint, Notch } from '../types'
import { buildDxfDocument, type PieceGeometry } from './dxfPlan'
import type { DxfPolyline } from './dxfDocument'
import { writeDxf } from './dxfWriter'
import { allInOneArgs, DEFAULT_EXPORT_OPTIONS, type ExportOptions } from './exportPieces'
import { pointsToDxf } from './exportDxf'
import { notchPolylines } from './notchExport'

const pt = (x: number, y: number): ContourPoint => ({ id: `${x}-${y}`, x, y, type: 'line' })
const rect = (x: number, y: number, w: number, h = w): ContourPoint[] => [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)]
const notch = (x: number, y: number, type: Notch['type'], extra: Partial<Notch> = {}): Notch => ({
  id: `n-${type}-${x}-${y}`, x, y, type, depth: 10, flipped: false, ...extra,
})
const drill = (x: number, y: number, diameter: number): Drill => ({ id: `d-${x}`, x, y, diameter })
const piece = (over: Partial<PieceGeometry> = {}): PieceGeometry => ({ contourPoints: rect(0, 0, 100), paths: [], notches: [], drills: [], ...over })
const opts = (over: Partial<ExportOptions> = {}): ExportOptions => ({ ...DEFAULT_EXPORT_OPTIONS, ...over })

const onLayer = (polys: DxfPolyline[], layer: string) => polys.filter((p) => p.layer === layer)
const layers = (polys: DxfPolyline[]) => [...new Set(polys.map((p) => p.layer))]
const width = (poly: { points: ImagePoint[] }) => Math.max(...poly.points.map((p) => p.x)) - Math.min(...poly.points.map((p) => p.x))

describe('buildDxfDocument sin tolerancia', () => {
  it('sin notches el DXF R12 es idéntico al de hoy, con las mismas capas y orden', () => {
    const a = piece({ paths: [rect(10, 10, 20)] })
    const b = piece({ contourPoints: rect(200, 0, 50), paths: [rect(210, 10, 10)] })
    const { active, extra } = allInOneArgs([a, b] as never)
    const doc = buildDxfDocument([a, b], 1, opts())
    expect(writeDxf(doc, 'R12')).toBe(pointsToDxf(active, 1, extra))
  })

  it('aplica la escala en mm por píxel', () => {
    const doc = buildDxfDocument([piece()], 0.5, opts())
    expect(width(doc.polylines[0]!)).toBe(50)
  })

  it('con notches el contorno trae el V cortado y la capa NOTCHES trae I, T y drills sin triángulo', () => {
    const p = piece({
      notches: [notch(50, 0, 'V'), notch(20, 0, 'I'), notch(80, 0, 'T')],
      drills: [drill(50, 50, 10)],
    })
    const doc = buildDxfDocument([p], 1, opts({ withNotches: true }))
    expect(onLayer(doc.polylines, '0')[0]!.points).toHaveLength(7)
    expect(onLayer(doc.polylines, 'NOTCHES').map((l) => l.points.length).sort((x, y) => x - y)).toEqual([2, 2, 2, 48])
    expect(notchPolylines(p, 1).some((l) => l.points.length === 3)).toBe(true)
  })

  it('sin la opción de notches el contorno no se corta aunque haya V', () => {
    const doc = buildDxfDocument([piece({ notches: [notch(50, 0, 'V')] })], 1, opts())
    expect(doc.polylines).toHaveLength(1)
    expect(doc.polylines[0]!.points).toHaveLength(4)
  })

  it('lista de piezas vacía o contorno de menos de 2 puntos: sin polilíneas', () => {
    expect(buildDxfDocument([], 1, opts()).polylines).toEqual([])
    expect(buildDxfDocument([piece({ contourPoints: [pt(0, 0)] })], 1, opts({ tolerance: 2 })).polylines).toEqual([])
  })

  it('un V de un trazo guardado se corta en ese trazo y no en el contorno', () => {
    const p = piece({ paths: [rect(30, 30, 30)], notches: [notch(45, 30, 'V', { depth: 5, pathIndex: 0 })] })
    const doc = buildDxfDocument([p], 1, opts({ withNotches: true }))
    expect(onLayer(doc.polylines, '1')[0]!.points).toHaveLength(7)
    expect(onLayer(doc.polylines, '0')[0]!.points).toHaveLength(4)
  })
})

describe('buildDxfDocument con tolerancia', () => {
  it('cuadrado de 100: capas NOMINAL, TOL +2 y TOL -2 con anchos 100, 104 y 96', () => {
    const doc = buildDxfDocument([piece()], 1, opts({ tolerance: 2 }))
    expect(layers(doc.polylines)).toEqual(['NOMINAL', 'TOL +2', 'TOL -2'])
    expect([onLayer(doc.polylines, 'NOMINAL')[0]!, onLayer(doc.polylines, 'TOL +2')[0]!, onLayer(doc.polylines, 'TOL -2')[0]!].map(width)).toEqual([100, 104, 96])
  })

  it('el nombre de la capa usa el valor elegido y la escala', () => {
    const doc = buildDxfDocument([piece()], 0.5, opts({ tolerance: 2.5 }))
    expect(layers(doc.polylines)).toEqual(['NOMINAL', 'TOL +2.5', 'TOL -2.5'])
    expect(width(onLayer(doc.polylines, 'TOL +2.5')[0]!)).toBeCloseTo(55, 3)
  })

  it('el V forma parte del offset del contorno; I y T no llevan offset', () => {
    const p = piece({ notches: [notch(50, 0, 'V'), notch(20, 0, 'I'), notch(80, 0, 'T')] })
    const doc = buildDxfDocument([p], 1, opts({ tolerance: 2, withNotches: true }))
    expect(onLayer(doc.polylines, 'NOMINAL')[0]!.points).toHaveLength(7)
    expect(onLayer(doc.polylines, 'TOL +2')[0]!.points).toHaveLength(7)
    expect(onLayer(doc.polylines, 'TOL -2')[0]!.points).toHaveLength(7)
    expect(onLayer(doc.polylines, 'NOTCHES').map((l) => l.points.length)).toEqual([2, 2, 2])
    expect([...onLayer(doc.polylines, 'TOL +2'), ...onLayer(doc.polylines, 'TOL -2')].every((l) => l.points.length > 2)).toBe(true)
  })

  it('drill de 3 mm: círculo de radio 3.5 en TOL +2 y ninguno en TOL -2', () => {
    const doc = buildDxfDocument([piece({ drills: [drill(50, 50, 3)] })], 1, opts({ tolerance: 2, withNotches: true }))
    const circles = (layer: string) => onLayer(doc.polylines, layer).filter((l) => l.points.length === 48)
    expect(circles('TOL +2').map(width)[0]).toBeCloseTo(7, 1)
    expect(circles('TOL -2')).toHaveLength(0)
    expect(circles('NOTCHES')).toHaveLength(1)
  })

  it('drill de 10 mm: radios 7 y 3', () => {
    const doc = buildDxfDocument([piece({ drills: [drill(50, 50, 10)] })], 1, opts({ tolerance: 2, withNotches: true }))
    const circle = (layer: string) => onLayer(doc.polylines, layer).find((l) => l.points.length === 48)!
    expect(width(circle('TOL +2'))).toBeCloseTo(14, 1)
    expect(width(circle('TOL -2'))).toBeCloseTo(6, 1)
  })

  it('cada trazo guardado se offsetea como figura propia', () => {
    const doc = buildDxfDocument([piece({ paths: [rect(30, 30, 20)] })], 1, opts({ tolerance: 2 }))
    expect(onLayer(doc.polylines, 'TOL +2').map(width).sort((a, b) => a - b)).toEqual([24, 104])
    expect(onLayer(doc.polylines, 'TOL -2').map(width).sort((a, b) => a - b)).toEqual([16, 96])
  })

  it('tolerancia mayor que la pieza: no hay TOL -60 y no falla', () => {
    const doc = buildDxfDocument([piece()], 1, opts({ tolerance: 60 }))
    expect(onLayer(doc.polylines, 'TOL -60')).toEqual([])
    expect(onLayer(doc.polylines, 'TOL +60')).toHaveLength(1)
  })

  it('con tolerancia y sin la opción de notches no salen drills ni NOTCHES', () => {
    const doc = buildDxfDocument([piece({ drills: [drill(50, 50, 10)], notches: [notch(20, 0, 'I')] })], 1, opts({ tolerance: 2 }))
    expect(layers(doc.polylines)).toEqual(['NOMINAL', 'TOL +2', 'TOL -2'])
  })
})
