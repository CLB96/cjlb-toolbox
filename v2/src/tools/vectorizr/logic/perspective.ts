// Corregir perspectiva: endereza una foto tomada en ángulo a partir de las 4 esquinas de un rectángulo cualquiera
// (hoja, tapete, mesa). No hace falta saber su medida: la proporción se estima con la geometría de la propia cámara
// (Zhang y He, «Whiteboard scanning», con el punto principal en el centro de la foto). La escala del trabajo sigue
// saliendo de los dos puntos de referencia del paso 2.
import type { ImagePoint } from '../types'

/** Matriz 3×3 por filas: [h0 h1 h2, h3 h4 h5, h6 h7 h8]. */
export type Mat3 = number[]

export const MAX_SIDE = 4096
const MAX_PIXELS = 16_000_000

/** Homografía que lleva 4 puntos `src` a 4 puntos `dst`; null si los puntos son degenerados (tres en línea). */
export function solveHomography(src: ImagePoint[], dst: ImagePoint[]): Mat3 | null {
  const a: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i]!
    const { x: u, y: v } = dst[i]!
    a.push([x, y, 1, 0, 0, 0, -x * u, -y * u])
    b.push(u)
    a.push([0, 0, 0, x, y, 1, -x * v, -y * v])
    b.push(v)
  }
  for (let c = 0; c < 8; c++) {
    let p = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(a[r]![c]!) > Math.abs(a[p]![c]!)) p = r
    if (Math.abs(a[p]![c]!) < 1e-12) return null
    ;[a[c], a[p]] = [a[p]!, a[c]!]
    ;[b[c], b[p]] = [b[p]!, b[c]!]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = a[r]![c]! / a[c]![c]!
      for (let k = c; k < 8; k++) a[r]![k]! -= f * a[c]![k]!
      b[r]! -= f * b[c]!
    }
  }
  return [...b.map((v, i) => v / a[i]![i]!), 1]
}

/** Aplica la homografía a un punto; devuelve null si cae en el infinito (detrás de la cámara). */
export function applyH(h: Mat3, x: number, y: number): ImagePoint | null {
  const w = h[6]! * x + h[7]! * y + h[8]!
  if (Math.abs(w) < 1e-9) return null
  return { x: (h[0]! * x + h[1]! * y + h[2]!) / w, y: (h[3]! * x + h[4]! * y + h[5]!) / w }
}

export function invertH(h: Mat3): Mat3 | null {
  const [a, b, c, d, e, f, g, i, j] = h as [number, number, number, number, number, number, number, number, number]
  const det = a * (e * j - f * i) - b * (d * j - f * g) + c * (d * i - e * g)
  if (Math.abs(det) < 1e-18) return null
  return [
    (e * j - f * i) / det, (c * i - b * j) / det, (b * f - c * e) / det,
    (f * g - d * j) / det, (a * j - c * g) / det, (c * d - a * f) / det,
    (d * i - e * g) / det, (b * g - a * i) / det, (a * e - b * d) / det,
  ]
}

type V3 = [number, number, number]
const cross = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
const dotv = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
const dist = (p: ImagePoint, q: ImagePoint) => Math.hypot(p.x - q.x, p.y - q.y)

/** Proporción ancho/alto del lado «TL→TR» entre «TL→BL» de las esquinas dibujadas (sin perspectiva). */
function flatRatio(q: ImagePoint[]): number {
  const [tl, tr, br, bl] = q as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  return (dist(tl, tr) + dist(bl, br)) / (dist(tl, bl) + dist(tr, br))
}

/** Foco «típico» de un celular (≈ 26 mm equivalentes) en píxeles, por lado mayor de la foto: se usa si la geometría no lo permite estimar. */
export const TYPICAL_FOCAL = 0.8

function ratioWithFocal(m1: V3, m2: V3, m3: V3, f2: number, n2: V3, n3: V3): number {
  const len = (n: V3) => (n[0] * n[0] + n[1] * n[1]) / f2 + n[2] * n[2]
  void m1, m2, m3
  return Math.sqrt(len(n2) / len(n3))
}

/**
 * Proporción ancho/alto del rectángulo cuyas esquinas, en orden arriba-izquierda, arriba-derecha, abajo-derecha
 * y abajo-izquierda, se ven en la foto de `width`×`height` px. Con `focal` (en píxeles) se usa esa distancia focal;
 * sin ella se estima con la propia geometría, y si no se puede se usa la proporción de los lados dibujados.
 */
export function estimateRatio(corners: ImagePoint[], width: number, height: number, focal?: number): number {
  const u0 = width / 2
  const v0 = height / 2
  const m = corners.map((p) => [p.x - u0, p.y - v0, 1] as V3)
  const [m1, m2, m4, m3] = m as [V3, V3, V3, V3]
  const k2 = dotv(cross(m1, m4), m3) / dotv(cross(m2, m4), m3)
  const k3 = dotv(cross(m1, m4), m2) / dotv(cross(m3, m4), m2)
  const n2: V3 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 * m2[2] - m1[2]]
  const n3: V3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 * m3[2] - m1[2]]
  const f2 = focal !== undefined ? focal * focal : -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2])
  if (!Number.isFinite(f2) || f2 < 1) return flatRatio(corners)
  const r = ratioWithFocal(m1, m2, m3, f2, n2, n3)
  return Number.isFinite(r) && r > 0.05 && r < 20 ? r : flatRatio(corners)
}

/** Cuánto cambia la proporción (en %) al mover cada esquina unos píxeles: pequeño = estimación estable. */
export function ratioSpread(corners: ImagePoint[], width: number, height: number, focal?: number): number {
  const base = estimateRatio(corners, width, height, focal)
  const d = Math.max(2, Math.max(width, height) / 400)
  const offsets: [number, number][] = [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d]]
  let worst = 0
  for (let i = 0; i < 4; i++) {
    for (const [dx, dy] of offsets) {
      const moved = corners.map((p, k) => (k === i ? { x: p.x + dx, y: p.y + dy } : p))
      worst = Math.max(worst, Math.abs(estimateRatio(moved, width, height, focal) - base) / base)
    }
  }
  return worst * 100
}

/** Más de este % de cambio al mover las esquinas 2 px: la estimación no es de fiar. */
export const STABLE_LIMIT = 4

export interface RatioEstimate {
  ratio: number
  /** Cambio máximo (%) de la proporción al mover las esquinas unos píxeles. */
  spread: number
  /** true: la geometría no alcanzó para estimar la cámara y se usó un foco típico de celular. */
  typicalFocal: boolean
}

/** Estima la proporción con la cámara de la propia foto; si es inestable, prueba con un foco típico. */
export function estimateRectangle(corners: ImagePoint[], width: number, height: number): RatioEstimate {
  const own = ratioSpread(corners, width, height)
  if (own <= STABLE_LIMIT) return { ratio: estimateRatio(corners, width, height), spread: own, typicalFocal: false }
  const focal = TYPICAL_FOCAL * Math.max(width, height)
  const typical = ratioSpread(corners, width, height, focal)
  if (typical < own) return { ratio: estimateRatio(corners, width, height, focal), spread: typical, typicalFocal: true }
  return { ratio: estimateRatio(corners, width, height), spread: own, typicalFocal: false }
}

export interface RectifyPlan {
  /** Homografía de la foto original al resultado. */
  h: Mat3
  width: number
  height: number
  /** Dónde queda el rectángulo de referencia dentro del resultado. */
  rect: { x: number; y: number; w: number; h: number }
}

/**
 * Plan para enderezar toda la foto (no solo el rectángulo: la pieza puede salirse de él). El rectángulo mide en el
 * resultado lo que su lado más largo en la foto; el tamaño total se limita a MAX_SIDE y a unos 16 millones de píxeles.
 */
export function planRectify(corners: ImagePoint[], ratio: number, srcW: number, srcH: number): RectifyPlan | null {
  const [tl, tr, br, bl] = corners as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  const rw = Math.max(dist(tl, tr), dist(bl, br))
  const rh = rw / ratio
  if (!(rw > 1) || !(rh > 1)) return null
  const h0 = solveHomography(corners, [{ x: 0, y: 0 }, { x: rw, y: 0 }, { x: rw, y: rh }, { x: 0, y: rh }])
  if (!h0) return null
  return fitPlan(h0, rw, rh, srcW, srcH)
}

/**
 * Plan completo a partir de una homografía `h0` (foto → resultado) con un rectángulo de referencia de rw×rh en el resultado:
 * decide la región de salida (la foto entera enderezada) y la limita a MAX_SIDE y a unos 16 millones de píxeles.
 */
export function fitPlan(h0: Mat3, rw: number, rh: number, srcW: number, srcH: number): RectifyPlan {
  // Región de salida: la foto entera transformada, limitada a un entorno del rectángulo si se dispara
  let x0 = -2 * rw
  let y0 = -2 * rh
  let x1 = 3 * rw
  let y1 = 3 * rh
  const imgCorners = [[0, 0], [srcW, 0], [srcW, srcH], [0, srcH]].map(([x, y]) => applyH(h0, x!, y!))
  if (imgCorners.every((p) => p !== null && Math.abs(p.x) < 1e7 && Math.abs(p.y) < 1e7)) {
    const pts = imgCorners as ImagePoint[]
    x0 = Math.max(x0, Math.min(...pts.map((p) => p.x)))
    y0 = Math.max(y0, Math.min(...pts.map((p) => p.y)))
    x1 = Math.min(x1, Math.max(...pts.map((p) => p.x)))
    y1 = Math.min(y1, Math.max(...pts.map((p) => p.y)))
  }
  x0 = Math.min(x0, 0)
  y0 = Math.min(y0, 0)
  x1 = Math.max(x1, rw)
  y1 = Math.max(y1, rh)
  const fullW = x1 - x0
  const fullH = y1 - y0
  const k = Math.min(1, MAX_SIDE / Math.max(fullW, fullH), Math.sqrt(MAX_PIXELS / (fullW * fullH)))
  const h: Mat3 = [
    k * (h0[0]! - x0 * h0[6]!), k * (h0[1]! - x0 * h0[7]!), k * (h0[2]! - x0 * h0[8]!),
    k * (h0[3]! - y0 * h0[6]!), k * (h0[4]! - y0 * h0[7]!), k * (h0[5]! - y0 * h0[8]!),
    h0[6]!, h0[7]!, h0[8]!,
  ]
  return { h, width: Math.max(1, Math.round(fullW * k)), height: Math.max(1, Math.round(fullH * k)), rect: { x: -x0 * k, y: -y0 * k, w: rw * k, h: rh * k } }
}

/** Remuestrea la foto (RGBA) con el plan: para cada píxel del resultado busca el de origen (bilineal); fuera, blanco. */
export function warpRgba(src: Uint8ClampedArray, srcW: number, srcH: number, plan: RectifyPlan): Uint8ClampedArray | null {
  const inv = invertH(plan.h)
  if (!inv) return null
  const { width, height } = plan
  const out = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5
      const py = y + 0.5
      const w = inv[6]! * px + inv[7]! * py + inv[8]!
      const o = (y * width + x) * 4
      const sx = (inv[0]! * px + inv[1]! * py + inv[2]!) / w - 0.5
      const sy = (inv[3]! * px + inv[4]! * py + inv[5]!) / w - 0.5
      if (!(sx > -1 && sy > -1 && sx < srcW && sy < srcH) || !Number.isFinite(sx + sy)) {
        out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 255
        continue
      }
      const x0 = Math.max(0, Math.floor(sx))
      const y0 = Math.max(0, Math.floor(sy))
      const x1 = Math.min(srcW - 1, Math.floor(sx) + 1)
      const y1 = Math.min(srcH - 1, Math.floor(sy) + 1)
      const fx = Math.min(1, Math.max(0, sx - Math.floor(sx)))
      const fy = Math.min(1, Math.max(0, sy - Math.floor(sy)))
      const i00 = (y0 * srcW + x0) * 4
      const i10 = (y0 * srcW + x1) * 4
      const i01 = (y1 * srcW + x0) * 4
      const i11 = (y1 * srcW + x1) * 4
      for (let c = 0; c < 3; c++) {
        const top = src[i00 + c]! * (1 - fx) + src[i10 + c]! * fx
        const bot = src[i01 + c]! * (1 - fx) + src[i11 + c]! * fx
        out[o + c] = top * (1 - fy) + bot * fy
      }
      out[o + 3] = 255
    }
  }
  return out
}

/** Esquinas iniciales: un rectángulo centrado que ocupa el 60 % de la foto. */
export function defaultCorners(width: number, height: number): ImagePoint[] {
  const mx = width * 0.2
  const my = height * 0.2
  return [{ x: mx, y: my }, { x: width - mx, y: my }, { x: width - mx, y: height - my }, { x: mx, y: height - my }]
}

/** Diferencia en % entre dos longitudes que deberían ser iguales (la segunda respecto a la primera). */
export function lengthDiffPercent(a: [ImagePoint, ImagePoint], b: [ImagePoint, ImagePoint]): number | null {
  const la = dist(a[0], a[1])
  if (la < 1e-6) return null
  return ((dist(b[0], b[1]) - la) / la) * 100
}
