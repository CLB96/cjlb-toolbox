// Coordenadas del lienzo (Stage) a coordenadas de la imagen, con la rotación de la imagen.
import type { ImagePoint } from '../types'

/** Deshace la rotación del Group alrededor del centro de la imagen (:46-60). */
export function stageToImageCoords(sx: number, sy: number, imgW: number, imgH: number, rotDeg: number): ImagePoint {
  const cx = imgW / 2
  const cy = imgH / 2
  const dx = sx - cx
  const dy = sy - cy
  switch (((rotDeg % 360) + 360) % 360) {
    case 90:
      return { x: cx + dy, y: cy - dx }
    case 180:
      return { x: cx - dx, y: cy - dy }
    case 270:
      return { x: cx - dy, y: cy + dx }
    default:
      return { x: sx, y: sy }
  }
}
