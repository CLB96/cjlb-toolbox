// Offset de polígonos cerrados para la tolerancia de corte (Clipper, esquinas en punta).
import ClipperLib from 'clipper-lib'
import type { ImagePoint } from '../types'

export const DEFAULT_TOLERANCE = 2
export const MAX_TOLERANCE = 20
/** Clipper trabaja con enteros: se multiplica por este factor (1 unidad = 0.001). */
const SCALE = 1000
/** Con un límite alto la punta del V se queda afilada en vez de recortarse. */
const MITER_LIMIT = 10

/** Tolerancia en mm: vacío, cero, negativo o no numérico da la de por defecto; máximo 20. */
export function clampTolerance(v: unknown): number {
  const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_TOLERANCE
  return Math.min(MAX_TOLERANCE, n)
}

/**
 * Offset de un polígono cerrado: `delta` positivo lo agranda, negativo lo encoge, sea cual sea su sentido de giro.
 * Puede devolver varios polígonos (una pieza delgada se parte) o ninguno (la figura desaparece).
 */
export function offsetClosed(points: ImagePoint[], delta: number): ImagePoint[][] {
  if (points.length < 3) return []
  let path = points.map((p) => ({ X: Math.round(p.x * SCALE), Y: Math.round(p.y * SCALE) }))
  // Clipper agranda hacia afuera con delta > 0 solo si el polígono tiene su orientación positiva
  if (!ClipperLib.Clipper.Orientation(path)) path = path.reverse()
  const offsetter = new ClipperLib.ClipperOffset(MITER_LIMIT)
  offsetter.AddPath(path, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon)
  const solution: { X: number; Y: number }[][] = []
  offsetter.Execute(solution, delta * SCALE)
  return solution
    .filter((poly) => poly.length >= 3)
    .map((poly) => poly.map((p) => ({ x: p.X / SCALE, y: p.Y / SCALE })))
}
