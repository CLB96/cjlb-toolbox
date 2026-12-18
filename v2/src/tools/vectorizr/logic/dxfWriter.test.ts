import DxfParser from 'dxf-parser'
import { describe, expect, it } from 'vitest'
import type { ContourPoint } from '../types'
import { ACADVER, DXF_VERSIONS, type DxfDocument, type DxfVersion } from './dxfDocument'
import { writeDxf } from './dxfWriter'
import { pointsToDxf } from './exportDxf'

const pt = (x: number, y: number): ContourPoint => ({ id: `${x}-${y}`, x, y, type: 'line' })
const squareCp: ContourPoint[] = [pt(0, 0), pt(100, 0), pt(100, 100), pt(0, 100)]
const squarePts = squareCp.map(({ x, y }) => ({ x, y }))

const doc: DxfDocument = {
  polylines: [
    { layer: 'NOMINAL', points: squarePts, closed: true },
    { layer: 'TOL +2', points: [{ x: -2, y: -2 }, { x: 102, y: -2 }, { x: 102, y: 102 }, { x: -2, y: 102 }], closed: true },
    { layer: 'NOTCHES', points: [{ x: 10, y: 0 }, { x: 10, y: 5.5 }], closed: false },
  ],
}

const parse = (text: string) => new DxfParser().parseSync(text)!

const pairs = (text: string): [string, string][] => {
  const lines = text.split('\n')
  const out: [string, string][] = []
  for (let i = 0; i + 1 < lines.length; i += 2) out.push([lines[i]!.trim(), lines[i + 1]!.trim()])
  return out
}

describe('writeDxf', () => {
  it.each(DXF_VERSIONS)('la cabecera de %s trae su $ACADVER', (v: DxfVersion) => {
    const p = pairs(writeDxf(doc, v))
    const i = p.findIndex(([c, val]) => c === '9' && val === '$ACADVER')
    expect(p[i + 1]).toEqual(['1', ACADVER[v]])
  })

  it('R12 es idéntico byte a byte al DXF de hoy', () => {
    const one: DxfDocument = { polylines: [{ layer: '0', points: squarePts, closed: true }] }
    expect(writeDxf(one, 'R12')).toBe(pointsToDxf(squareCp, 1, []))
  })

  it('R12 no trae tablas y se lee bien', () => {
    const text = writeDxf(doc, 'R12')
    expect(text).not.toContain('TABLES')
    expect(parse(text).entities).toHaveLength(3)
  })

  it.each(DXF_VERSIONS.filter((v) => v !== 'R12'))('%s se lee con sus capas y polilíneas en mm', (v: DxfVersion) => {
    const text = writeDxf(doc, v)
    const parsed = parse(text)
    expect(Object.keys(parsed.tables.layer!.layers)).toEqual(expect.arrayContaining(['0', 'NOMINAL', 'TOL +2', 'NOTCHES']))
    const ents = parsed.entities as unknown as { type: string; layer: string; shape: boolean; vertices: { x: number; y: number }[] }[]
    expect(ents.map((e) => e.type)).toEqual(['LWPOLYLINE', 'LWPOLYLINE', 'LWPOLYLINE'])
    expect(ents.map((e) => e.layer)).toEqual(['NOMINAL', 'TOL +2', 'NOTCHES'])
    expect(ents.map((e) => e.shape)).toEqual([true, true, false])
    expect(ents[2]!.vertices).toEqual([expect.objectContaining({ x: 10, y: 0 }), expect.objectContaining({ x: 10, y: 5.5 })])
    expect(text).toContain('10\n-2.000000\n20\n-2.000000')
    expect(text.trimEnd().endsWith('0\nEOF')).toBe(true)
  })

  it.each(DXF_VERSIONS.filter((v) => v !== 'R12'))('%s: handles únicos y subclases en cada entidad', (v: DxfVersion) => {
    const text = writeDxf(doc, v)
    const handles = pairs(text).filter(([c]) => c === '5' || c === '105').map(([, val]) => val)
    expect(new Set(handles).size).toBe(handles.length)
    expect(text.split('100\nAcDbPolyline').length - 1).toBe(3)
    const seed = pairs(text).find(([c, val], i, all) => c === '9' && val === '$HANDSEED' && all[i + 1])
    expect(seed).toBeDefined()
  })

  it.each(DXF_VERSIONS)('%s: un documento sin polilíneas es un archivo válido', (v: DxfVersion) => {
    const text = writeDxf({ polylines: [] }, v)
    expect(parse(text).entities).toHaveLength(0)
    expect(text.trimEnd().endsWith('0\nEOF')).toBe(true)
  })

  it('omite polilíneas de menos de 2 puntos', () => {
    const bad: DxfDocument = { polylines: [{ layer: '0', points: [{ x: 1, y: 1 }], closed: false }] }
    for (const v of DXF_VERSIONS) expect(parse(writeDxf(bad, v)).entities).toHaveLength(0)
  })
})
