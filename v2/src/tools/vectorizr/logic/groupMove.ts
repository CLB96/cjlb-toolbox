// Mover varios puntos del contorno a la vez: el grupo se arma con Ctrl + clic y se arrastra completo.
// Aquí solo hay lógica pura; el arrastre y el dibujo de los ejes están en components/editor.
import type { ContourPoint, ImagePoint } from '../types'

export interface Delta {
  dx: number
  dy: number
}

export type Axis = 'x' | 'y'

/** Suma el punto al grupo, o lo quita si ya estaba (Ctrl + clic). */
export function toggleInGroup(group: readonly string[], id: string): string[] {
  return group.includes(id) ? group.filter((g) => g !== id) : [...group, id]
}

/** Quita del grupo los puntos que ya no están en el contorno; si no hay nada que quitar devuelve el mismo arreglo. */
export function pruneGroup(group: string[], contour: readonly ContourPoint[]): string[] {
  const alive = new Set(contour.map((p) => p.id))
  return group.every((id) => alive.has(id)) ? group : group.filter((id) => alive.has(id))
}

/**
 * Contorno con los puntos del grupo desplazados (en píxeles de la imagen). Las asas de las curvas son desplazamientos
 * relativos al punto, así que se mueven con él sin tocarlas. Los demás puntos conservan su referencia.
 */
export function moveGroup(points: ContourPoint[], ids: readonly string[], dx: number, dy: number): ContourPoint[] {
  if (ids.length === 0) return points
  const group = new Set(ids)
  return points.map((p) => (group.has(p.id) ? { ...p, x: p.x + dx, y: p.y + dy } : p))
}

/** Shift: el movimiento se queda solo con el eje que más se usó (en empate, el horizontal). Delta en ejes de pantalla. */
export function lockAxis(d: Delta): Delta & { axis: Axis } {
  return Math.abs(d.dx) >= Math.abs(d.dy) ? { dx: d.dx, dy: 0, axis: 'x' } : { dx: 0, dy: d.dy, axis: 'y' }
}

const turns = (rotDeg: number): number => (((Math.round(rotDeg / 90) % 4) + 4) % 4)

/** Movimiento visto en pantalla → movimiento en píxeles de la imagen (la imagen puede estar girada 0, 90, 180 o 270°). */
export function screenDeltaToImage(d: Delta, rotDeg: number): Delta {
  switch (turns(rotDeg)) {
    case 1:
      return { dx: d.dy, dy: -d.dx }
    case 2:
      return { dx: -d.dx, dy: -d.dy }
    case 3:
      return { dx: -d.dy, dy: d.dx }
    default:
      return { dx: d.dx, dy: d.dy }
  }
}

/** Lo contrario de `screenDeltaToImage`. */
export function imageDeltaToScreen(d: Delta, rotDeg: number): Delta {
  switch (turns(rotDeg)) {
    case 1:
      return { dx: -d.dy, dy: d.dx }
    case 2:
      return { dx: -d.dx, dy: -d.dy }
    case 3:
      return { dx: d.dy, dy: -d.dx }
    default:
      return { dx: d.dx, dy: d.dy }
  }
}

/** Posición de un punto de la imagen en el lienzo, con la rotación de la imagen alrededor de su centro (inversa de stageToImageCoords). */
export function imageToStage(p: ImagePoint, imgW: number, imgH: number, rotDeg: number): ImagePoint {
  const cx = imgW / 2
  const cy = imgH / 2
  switch (turns(rotDeg)) {
    case 1:
      return { x: cx - (p.y - cy), y: cy + (p.x - cx) }
    case 2:
      return { x: 2 * cx - p.x, y: 2 * cy - p.y }
    case 3:
      return { x: cx + (p.y - cy), y: cy - (p.x - cx) }
    default:
      return { x: p.x, y: p.y }
  }
}

export interface MoveInfo {
  /** Positivo hacia la derecha. */
  xMm: number
  /** Positivo hacia arriba (así sale también en el DXF). */
  yMm: number
  totalMm: number
}

/** Lo que se muestra mientras se arrastra: el desplazamiento en pantalla (px) pasado a mm con la escala de la foto. */
export function describeMove(screen: Delta, scaleFactor: number): MoveInfo {
  const xMm = screen.dx * scaleFactor + 0
  const yMm = -screen.dy * scaleFactor + 0
  return { xMm, yMm, totalMm: Math.hypot(xMm, yMm) }
}

/** «−6.0», «+1.0» o «0.0»: con signo (menos de verdad, no guion) y un decimal. */
export function formatSignedMm(v: number): string {
  const r = Math.round(Math.abs(v) * 10) / 10
  if (r === 0) return '0.0'
  return `${v < 0 ? '\u2212' : '+'}${r.toFixed(1)}`
}
