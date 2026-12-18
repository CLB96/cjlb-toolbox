// Parte con canvas de «Corregir perspectiva»: endereza la foto y genera la vista previa. La matemática está en perspective.ts.
import { loadImageFromBlob } from './imageNormalize'
import { planRectify, warpRgba, type RectifyPlan } from './perspective'
import type { ImagePoint } from '../types'

const JPEG_QUALITY = 0.92
const PREVIEW_SOURCE_SIDE = 1100

function pixelsOf(img: HTMLImageElement, width: number, height: number): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  ctx.drawImage(img, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

function canvasOf(plan: RectifyPlan, src: ImageData): HTMLCanvasElement {
  const out = warpRgba(src.data, src.width, src.height, plan)
  if (!out) throw new Error('No se pudo enderezar la foto')
  const canvas = document.createElement('canvas')
  canvas.width = plan.width
  canvas.height = plan.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  const data = new ImageData(new Uint8ClampedArray(out), plan.width, plan.height)
  ctx.putImageData(data, 0, 0)
  return canvas
}

/** La foto enderezada con un plan ya calculado, como imagen nueva (JPEG, fondo blanco donde no hay foto). */
export async function rectifyWithPlan(
  img: HTMLImageElement,
  width: number,
  height: number,
  plan: RectifyPlan,
): Promise<{ blob: Blob; image: HTMLImageElement; width: number; height: number }> {
  const canvas = canvasOf(plan, pixelsOf(img, width, height))
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo codificar la imagen'))), 'image/jpeg', JPEG_QUALITY)
  })
  return { blob, image: await loadImageFromBlob(blob), width: plan.width, height: plan.height }
}

/** La foto enderezada con las 4 esquinas de un rectángulo de proporción `ratio`. */
export async function rectifyPhoto(
  img: HTMLImageElement,
  width: number,
  height: number,
  corners: ImagePoint[],
  ratio: number,
): Promise<{ blob: Blob; image: HTMLImageElement; width: number; height: number }> {
  const plan = planRectify(corners, ratio, width, height)
  if (!plan) throw new Error('Las esquinas no forman un rectángulo')
  return rectifyWithPlan(img, width, height, plan)
}

/** Vista previa liviana del resultado (parte de una copia reducida); con `grid` dibuja cuadros iguales sobre el rectángulo. */
export function rectifyPreview(
  img: HTMLImageElement,
  width: number,
  height: number,
  corners: ImagePoint[],
  ratio: number,
  grid: boolean,
): { src: string; width: number; height: number } | null {
  const k = Math.min(1, PREVIEW_SOURCE_SIDE / Math.max(width, height))
  const sw = Math.max(1, Math.round(width * k))
  const sh = Math.max(1, Math.round(height * k))
  const plan = planRectify(corners.map((p) => ({ x: p.x * k, y: p.y * k })), ratio, sw, sh)
  if (!plan) return null
  const canvas = canvasOf(plan, pixelsOf(img, sw, sh))
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const { x, y, w, h } = plan.rect
    ctx.lineWidth = Math.max(1.5, canvas.width / 600)
    ctx.strokeStyle = 'rgba(194,107,255,0.95)'
    ctx.setLineDash([8, 6])
    ctx.strokeRect(x, y, w, h)
    ctx.setLineDash([])
    if (grid) {
      ctx.lineWidth = Math.max(1, canvas.width / 1200)
      ctx.strokeStyle = 'rgba(194,107,255,0.45)'
      const cell = h / 10
      ctx.beginPath()
      for (let gx = x; gx <= x + w + 0.5; gx += cell) {
        ctx.moveTo(gx, y)
        ctx.lineTo(gx, y + h)
      }
      for (let gy = y; gy <= y + h + 0.5; gy += cell) {
        ctx.moveTo(x, gy)
        ctx.lineTo(x + w, gy)
      }
      ctx.stroke()
    }
  }
  return { src: canvas.toDataURL('image/jpeg', 0.8), width: canvas.width, height: canvas.height }
}
