// Calibrar con una hoja: las 4 esquinas de una hoja de medida conocida (Carta, A4 u otra) enderezan la foto con su
// proporción exacta y fijan la escala, sin regla. La orientación (vertical u horizontal) se elige comparando la
// proporción estimada de la foto con las dos posibles de la hoja; «Girar 90°» invierte la elección.
import type { ImagePoint } from '../types'
import { applyH, estimateRectangle, planRectify, type RectifyPlan } from './perspective'

export interface PaperSize {
  /** mm */
  w: number
  h: number
}

export const PAPER_SIZES = {
  letter: { w: 215.9, h: 279.4 },
  a4: { w: 210, h: 297 },
} as const satisfies Record<string, PaperSize>

export type SheetOrientation = 'portrait' | 'landscape'

export interface SheetPlan {
  plan: RectifyPlan
  orientation: SheetOrientation
  /** mm por píxel de la foto enderezada. */
  factor: number
  /** Ancho de la hoja (lado de arriba en la foto) en mm: la medida real entre p1 y p2. */
  realMm: number
  /** Extremos del lado de arriba de la hoja en la foto enderezada. */
  p1: ImagePoint
  p2: ImagePoint
  /** Cuánto difiere (en %) la proporción que se ve en la foto de la de la hoja elegida: cerca de 0 si coinciden. */
  mismatchPercent: number
}

/**
 * Plan para enderezar la foto con las esquinas de una hoja de `paperW`×`paperH` mm (en el orden arriba-izquierda,
 * arriba-derecha, abajo-derecha, abajo-izquierda) y calcular la escala. null si la medida no es válida o las esquinas no forman un cuadrilátero.
 */
export function planFromSheet(
  corners: ImagePoint[],
  paperW: number,
  paperH: number,
  srcW: number,
  srcH: number,
  rotate90 = false,
): SheetPlan | null {
  if (!(paperW > 0) || !(paperH > 0) || corners.length !== 4) return null
  const seen = estimateRectangle(corners, srcW, srcH).ratio
  const asIs = paperW / paperH
  const turned = paperH / paperW
  const closerToAsIs = Math.abs(Math.log(seen / asIs)) <= Math.abs(Math.log(seen / turned))
  const portraitFirst = paperW <= paperH
  // «as is»: el lado de arriba mide paperW; si no, paperH
  const useAsIs = closerToAsIs !== rotate90
  const topMm = useAsIs ? paperW : paperH
  const sideMm = useAsIs ? paperH : paperW
  const ratio = topMm / sideMm
  const plan = planRectify(corners, ratio, srcW, srcH)
  if (!plan) return null
  const p1 = applyH(plan.h, corners[0]!.x, corners[0]!.y)
  const p2 = applyH(plan.h, corners[1]!.x, corners[1]!.y)
  if (!p1 || !p2) return null
  const factor = topMm / Math.hypot(p2.x - p1.x, p2.y - p1.y)
  const portrait = useAsIs === portraitFirst
  return {
    plan,
    orientation: portrait ? 'portrait' : 'landscape',
    factor,
    realMm: topMm,
    p1,
    p2,
    mismatchPercent: (Math.abs(seen - ratio) / ratio) * 100,
  }
}
