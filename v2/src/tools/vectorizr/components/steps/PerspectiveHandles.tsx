import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { ImagePoint } from '../../types'

interface Props {
  corners: ImagePoint[]
  /** Posición en % sobre la foto mostrada (cuenta el giro de la vista). */
  toPercent: (p: ImagePoint) => { left: string; top: string }
  /** Punto de la foto bajo el puntero, o null si no hay foto. */
  pointAt: (clientX: number, clientY: number) => ImagePoint | null
  onMove: (index: number, p: ImagePoint) => void
  labels: string[]
}

/** Las 4 puntas de «Corregir perspectiva» sobre la foto, con el contorno que forman; se arrastran con el puntero. */
export function PerspectiveHandles({ corners, toPercent, pointAt, onMove, labels }: Props) {
  const dragging = useRef<number | null>(null)
  const pos = corners.map(toPercent)
  const polygon = pos.map((p) => `${parseFloat(p.left)},${parseFloat(p.top)}`).join(' ')

  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (dragging.current === null) return
    const p = pointAt(e.clientX, e.clientY)
    if (p) onMove(dragging.current, p)
  }

  return (
    <div className="vz-scale-overlay vz-persp-layer">
      <svg className="vz-persp-poly" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={polygon} vectorEffect="non-scaling-stroke" />
      </svg>
      {pos.map((p, i) => (
        <button
          key={labels[i]}
          type="button"
          className="vz-persp-handle"
          style={{ left: p.left, top: p.top }}
          aria-label={labels[i]}
          onPointerDown={(e) => {
            dragging.current = i
            e.currentTarget.setPointerCapture(e.pointerId)
            e.stopPropagation()
          }}
          onPointerMove={move}
          onPointerUp={() => (dragging.current = null)}
          onPointerCancel={() => (dragging.current = null)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 10 : 2
            const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
            const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
            if (!dx && !dy) return
            e.preventDefault()
            onMove(i, { x: corners[i]!.x + dx, y: corners[i]!.y + dy })
          }}
        />
      ))}
    </div>
  )
}
