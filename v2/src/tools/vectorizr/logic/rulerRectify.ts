// Corregir la foto con dos reglas de largo conocido, puestas en filas distintas de la foto (sin hoja ni medidas de la mesa).
// En un plano visto con la cámara inclinada de arriba a abajo, la escala (px por mm) cambia en línea recta con la altura de la
// foto: dos reglas dan esa recta, de ahí sale la inclinación (con el foco típico de un celular) y la foto se endereza como si
// la cámara mirara de frente. Después de enderezar, la escala es una sola para ancho y alto.
import type { ImagePoint } from '../types'
import { applyH, fitPlan, TYPICAL_FOCAL, type Mat3, type RectifyPlan } from './perspective'

export interface Ruler {
  a: ImagePoint
  b: ImagePoint
  /** Largo real entre a y b, en mm. */
  mm: number
}

export interface RulerPlan extends RectifyPlan {
  /** Inclinación estimada de la cámara, en grados; positivo: lo de abajo de la foto queda más lejos. */
  tiltDeg: number
}

/** Las reglas deben estar al menos a esta fracción del alto de la foto una de otra. */
export const MIN_ROW_GAP = 0.05
const MAX_TILT = (60 * Math.PI) / 180

const length = (r: Ruler): number => Math.hypot(r.b.x - r.a.x, r.b.y - r.a.y)
const rowOf = (r: Ruler): number => (r.a.y + r.b.y) / 2

const mul = (p: number[][], q: number[][]): number[][] => p.map((row) => q[0]!.map((_, j) => row.reduce((s, v, k) => s + v * q[k]![j]!, 0)))

/**
 * Plan para enderezar la foto con dos reglas; null si no se puede (medida o largo en cero, reglas casi a la misma altura,
 * escala que no cambia de forma razonable o inclinación absurda). `focal` en píxeles; por defecto el típico de un celular.
 */
export function planFromRulers(
  r1: Ruler,
  r2: Ruler,
  srcW: number,
  srcH: number,
  focal = TYPICAL_FOCAL * Math.max(srcW, srcH),
): RulerPlan | null {
  if (!(r1.mm > 0) || !(r2.mm > 0) || !(length(r1) > 1) || !(length(r2) > 1)) return null
  const y1 = rowOf(r1)
  const y2 = rowOf(r2)
  if (Math.abs(y2 - y1) < MIN_ROW_GAP * srcH) return null
  const s1 = length(r1) / r1.mm
  const s2 = length(r2) / r2.mm
  const slope = (s2 - s1) / (y2 - y1)
  const cx = srcW / 2
  const cy = srcH / 2
  const scaleAtCentre = s1 + slope * (cy - y1)
  if (!(scaleAtCentre > 0)) return null
  const tilt = Math.atan((-slope * focal) / scaleAtCentre)
  if (!Number.isFinite(tilt) || Math.abs(tilt) > MAX_TILT) return null
  const c = Math.cos(tilt)
  const s = Math.sin(tilt)
  // pasa la foto a como la vería una cámara que mira de frente: H = K · R · K⁻¹ (R: giro sobre el eje horizontal)
  const k = [[focal, 0, cx], [0, focal, cy], [0, 0, 1]]
  const kInv = [[1 / focal, 0, -cx / focal], [0, 1 / focal, -cy / focal], [0, 0, 1]]
  const m = mul(mul(k, [[1, 0, 0], [0, c, s], [0, -s, c]]), kInv).flat()
  const last = m[8]!
  if (!(Math.abs(last) > 1e-9)) return null
  const h0 = m.map((v) => v / last) as Mat3
  return { ...fitPlan(h0, srcW, srcH, srcW, srcH), tiltDeg: (tilt * 180) / Math.PI }
}

export interface ScaleAfter {
  /** mm por píxel de la foto enderezada: el promedio de las dos reglas. */
  factor: number
  /** Cuánto difieren las dos reglas después de enderezar, en %: cerca de 0 si la corrección es coherente. */
  mismatchPercent: number
  /** Extremos de la primera regla en la foto enderezada (para guardarlos como referencia de escala). */
  p1: ImagePoint
  p2: ImagePoint
}

/** Escala de la foto enderezada con las dos reglas. Los puntos de las reglas deben ser los de la foto original. */
export function scaleAfter(plan: RectifyPlan, r1: Ruler, r2: Ruler): ScaleAfter {
  const map = (p: ImagePoint): ImagePoint => applyH(plan.h, p.x, p.y) ?? p
  const [a1, b1, a2, b2] = [map(r1.a), map(r1.b), map(r2.a), map(r2.b)] as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  const f1 = r1.mm / Math.hypot(b1.x - a1.x, b1.y - a1.y)
  const f2 = r2.mm / Math.hypot(b2.x - a2.x, b2.y - a2.y)
  const factor = (f1 + f2) / 2
  return { factor, mismatchPercent: (Math.abs(f1 - f2) / factor) * 100, p1: a1, p2: b1 }
}
