// Planificador de la exportación DXF: de las piezas al documento (nominal, V cortado, tolerancia ±).
import type { ContourPoint, ImagePoint, Notch, Piece } from '../types'
import { flattenContour } from './contourPath'
import type { DxfDocument, DxfPolyline } from './dxfDocument'
import { circlePoints, clampDiameter, formatMm } from './drills'
import { NOTCH_LAYER } from './exportDxf'
import type { ExportOptions } from './exportPieces'
import { notchPolylines } from './notchExport'
import { carveVNotches } from './notchCarve'
import { offsetClosed } from './offset'

export type PieceGeometry = Pick<Piece, 'contourPoints' | 'paths' | 'notches' | 'drills'>

export const NOMINAL_LAYER = 'NOMINAL'
interface Trace {
  points: ContourPoint[]
  notches: Notch[]
  layer: string
}

/**
 * Trazos en el orden de siempre: los guardados de la primera pieza, luego los de las demás (cada una con su contorno)
 * y al final el contorno de la primera, que es el trazo activo (capa 0).
 */
function tracesOf(pieces: PieceGeometry[], nominalLayer: string | null): Trace[] {
  const [first, ...rest] = pieces
  if (!first) return []
  const owned = (p: PieceGeometry, index?: number) => p.notches.filter((n) => n.pathIndex === index)
  const traces: Trace[] = []
  const layerOf = (fallback: string) => nominalLayer ?? fallback
  const push = (points: ContourPoint[], notches: Notch[]) => traces.push({ points, notches, layer: layerOf(String(traces.length + 1)) })
  first.paths.forEach((path, i) => push(path, owned(first, i)))
  for (const p of rest) {
    p.paths.forEach((path, i) => push(path, owned(p, i)))
    if (p.contourPoints.length > 1) push(p.contourPoints, owned(p))
  }
  traces.push({ points: first.contourPoints, notches: owned(first), layer: layerOf('0') })
  return traces
}

const toMm = (points: ImagePoint[], scaleFactor: number): ImagePoint[] =>
  points.map((p) => ({ x: p.x * scaleFactor, y: p.y * scaleFactor }))

function tolerancePolylines(outline: ImagePoint[], tolerance: number, layers: { plus: string; minus: string }): DxfPolyline[] {
  return [
    ...offsetClosed(outline, tolerance).map((points) => ({ layer: layers.plus, points, closed: true })),
    ...offsetClosed(outline, -tolerance).map((points) => ({ layer: layers.minus, points, closed: true })),
  ]
}

/** Drills con tolerancia: círculo concéntrico de radio ± tolerancia (se omite si el radio queda en 0 o menos). */
function drillTolerance(pieces: PieceGeometry[], scaleFactor: number, tolerance: number, layers: { plus: string; minus: string }): DxfPolyline[] {
  const out: DxfPolyline[] = []
  for (const piece of pieces) {
    for (const d of piece.drills ?? []) {
      const r = clampDiameter(d.diameter) / 2
      const centre = { x: d.x * scaleFactor, y: d.y * scaleFactor }
      for (const [layer, radius] of [[layers.plus, r + tolerance], [layers.minus, r - tolerance]] as const) {
        if (radius > 0) out.push({ layer, points: circlePoints(centre.x, centre.y, radius), closed: true })
      }
    }
  }
  return out
}

/**
 * El DXF tiene la Y hacia arriba y la foto hacia abajo: sin este reflejo el dibujo saldría en espejo vertical respecto
 * a lo que se ve en pantalla. Se refleja sobre el centro de la caja de los contornos nominales, así el dibujo no se
 * mueve de sitio (las coordenadas siguen siendo positivas y la caja de Y es la misma).
 */
function mirrorY(nominal: DxfPolyline[], rest: DxfPolyline[]): DxfPolyline[] {
  const ys = nominal.flatMap((poly) => poly.points.map((p) => p.y))
  if (ys.length === 0) return [...nominal, ...rest]
  const axis = Math.min(...ys) + Math.max(...ys)
  return [...nominal, ...rest].map((poly) => ({ ...poly, points: poly.points.map((p) => ({ x: p.x, y: axis - p.y })) }))
}

/** Documento DXF de las piezas; el contorno de la primera es el trazo activo (así sirve para todo-en-uno y para una pieza sola). */
export function buildDxfDocument(pieces: PieceGeometry[], scaleFactor: number, opts: ExportOptions): DxfDocument {
  const { tolerance, withNotches } = opts
  const layers = tolerance === null ? null : { plus: `TOL +${formatMm(tolerance)}`, minus: `TOL -${formatMm(tolerance)}` }
  const nominal: DxfPolyline[] = []
  const offsets: DxfPolyline[] = []

  for (const trace of tracesOf(pieces, layers ? NOMINAL_LAYER : null)) {
    if (trace.points.length < 2) continue
    const px = withNotches ? carveVNotches(trace.points, trace.notches, scaleFactor) : flattenContour(trace.points)
    const outline = toMm(px, scaleFactor)
    nominal.push({ layer: trace.layer, points: outline, closed: true })
    if (layers && tolerance !== null) offsets.push(...tolerancePolylines(outline, tolerance, layers))
  }

  const marks: DxfPolyline[] = withNotches
    ? pieces.flatMap((p) => notchPolylines(p, scaleFactor, { skipV: true })).map((m) => ({ layer: NOTCH_LAYER, points: toMm(m.points, scaleFactor), closed: m.closed }))
    : []
  if (withNotches && layers && tolerance !== null) offsets.push(...drillTolerance(pieces, scaleFactor, tolerance, layers))

  return { polylines: mirrorY(nominal, [...marks, ...offsets]) }
}
