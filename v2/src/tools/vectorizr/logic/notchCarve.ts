// Corte del notch V en el contorno: en vez de dibujar un triángulo sobre la línea, la línea pasa por la punta.
import type { ContourPoint, ImagePoint, Notch } from '../types'
import { flattenContour } from './contourPath'
import { notchGeometry } from './notches'

const EPS = 1e-9

/** Punto sobre el polígono y su posición (longitud de arco desde el primer vértice). */
interface OnPolygon {
  s: number
  pt: ImagePoint
}

interface Span {
  from: OnPolygon
  to: OnPolygon
  tip: ImagePoint
  /** Longitud de arco que se reemplaza. */
  length: number
}

interface Outline {
  flat: ImagePoint[]
  /** Posición de cada vértice; `cum[n]` es el perímetro. */
  cum: number[]
}

function outlineOf(flat: ImagePoint[]): Outline {
  const cum = [0]
  for (let i = 0; i < flat.length; i++) {
    const a = flat[i]!
    const b = flat[(i + 1) % flat.length]!
    cum.push(cum[i]! + Math.hypot(b.x - a.x, b.y - a.y))
  }
  return { flat, cum }
}

/** Punto del polígono más cercano a `p`. */
function project(o: Outline, p: ImagePoint): OnPolygon {
  const perimeter = o.cum[o.flat.length]!
  let best = { dist: Infinity, s: 0, pt: o.flat[0]! }
  for (let i = 0; i < o.flat.length; i++) {
    const a = o.flat[i]!
    const b = o.flat[(i + 1) % o.flat.length]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    if (len2 === 0) continue
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
    const q = { x: a.x + t * dx, y: a.y + t * dy }
    const dist = Math.hypot(p.x - q.x, p.y - q.y)
    if (dist < best.dist) best = { dist, s: (o.cum[i]! + t * Math.sqrt(len2)) % perimeter, pt: q }
  }
  return { s: best.s, pt: best.pt }
}

/** Distancia hacia adelante de `a` a `b` sobre un perímetro cerrado. */
const forward = (a: number, b: number, perimeter: number): number => (((b - a) % perimeter) + perimeter) % perimeter

/** Cada V como tramo a reemplazar: el recorrido más corto entre los extremos de su base. */
function spansOf(o: Outline, contour: ContourPoint[], notches: Notch[], scaleFactor: number): Span[] {
  const perimeter = o.cum[o.flat.length]!
  const spans: Span[] = []
  for (const notch of notches) {
    if (notch.type !== 'V') continue
    const g = notchGeometry(notch, contour, scaleFactor)
    if (!g || !g.a || !g.b) continue
    const pa = project(o, g.a)
    const pb = project(o, g.b)
    const ab = forward(pa.s, pb.s, perimeter)
    const ba = forward(pb.s, pa.s, perimeter)
    if (ab <= EPS && ba <= EPS) continue
    spans.push(ab <= ba ? { from: pa, to: pb, tip: g.tip, length: ab } : { from: pb, to: pa, tip: g.tip, length: ba })
  }
  return spans.sort((x, y) => x.from.s - y.from.s)
}

/** Descarta los tramos que se encimen con otro ya aceptado (se queda el primero en orden de recorrido). */
function withoutOverlaps(spans: Span[], perimeter: number): Span[] {
  const kept: Span[] = []
  for (const span of spans) {
    const overlaps = kept.some(
      (k) => forward(k.from.s, span.from.s, perimeter) <= k.length + EPS || forward(span.from.s, k.from.s, perimeter) <= span.length + EPS,
    )
    if (!overlaps) kept.push(span)
  }
  return kept
}

/**
 * Contorno aplanado y cerrado, en píxeles, con cada V cortado: el tramo entre los extremos de la base se sustituye
 * por extremo → punta → extremo. Ignora los notches que no son V. Si dos V se enciman, solo se corta el primero.
 */
export function carveVNotches(contour: ContourPoint[], notches: Notch[], scaleFactor: number): ImagePoint[] {
  const flat = flattenContour(contour)
  if (flat.length < 3 || !notches.some((n) => n.type === 'V')) return flat
  const o = outlineOf(flat)
  const perimeter = o.cum[flat.length]!
  const spans = withoutOverlaps(spansOf(o, contour, notches, scaleFactor), perimeter)
  if (spans.length === 0) return flat

  const out: ImagePoint[] = []
  spans.forEach((span, k) => {
    out.push(span.from.pt, span.tip, span.to.pt)
    const next = spans[(k + 1) % spans.length]!
    const gap = forward(span.to.s, next.from.s, perimeter)
    // vértices estrictamente entre el final de este tramo y el inicio del siguiente, en orden de recorrido
    const between = flat
      .map((vertex, j) => ({ vertex, d: forward(span.to.s, o.cum[j]!, perimeter) }))
      .filter(({ d }) => d > EPS && d < gap - EPS)
      .sort((x, y) => x.d - y.d)
    for (const { vertex } of between) out.push(vertex)
  })
  return startAtFirstVertex(out, flat[0]!)
}

/** Gira la lista para que empiece en el primer vértice original, si sigue ahí; así el DXF arranca donde siempre. */
function startAtFirstVertex(points: ImagePoint[], first: ImagePoint): ImagePoint[] {
  const i = points.findIndex((p) => Math.abs(p.x - first.x) < EPS && Math.abs(p.y - first.y) < EPS)
  return i <= 0 ? points : [...points.slice(i), ...points.slice(0, i)]
}
