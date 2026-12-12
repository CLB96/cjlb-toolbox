import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import { Circle } from 'react-konva'

interface Props {
  x: number
  y: number
  color: string
  zoom: number
}

const BASE_PX = 13
const PERIOD_MS = 1100
const AMPLITUDE = 0.14

/**
 * Aro hueco que late alrededor de un punto sobre el que está el ratón (morado al mover, rojo al eliminar).
 * El tamaño se divide entre el zoom para medir lo mismo en pantalla. Con «reducir movimiento» queda quieto.
 */
export function HoverRing({ x, y, color, zoom }: Props) {
  const ref = useRef<Konva.Circle>(null)

  useEffect(() => {
    if (typeof requestAnimationFrame === 'undefined') return
    if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const node = ref.current
      if (node && typeof node.scale === 'function') {
        const k = 1 + AMPLITUDE * (0.5 - 0.5 * Math.cos((2 * Math.PI * ((now - start) % PERIOD_MS)) / PERIOD_MS))
        node.scale({ x: k, y: k })
        node.getLayer()?.batchDraw()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <Circle ref={ref} x={x} y={y} radius={BASE_PX / zoom} stroke={color} strokeWidth={1.6 / zoom} listening={false} />
}
