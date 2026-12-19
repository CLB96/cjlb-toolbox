import { useRef, useState } from 'react'
import { useVectorizrApi } from '../../VectorizrStoreProvider'
import { imageDeltaToScreen, lockAxis, moveGroup, screenDeltaToImage, type Axis, type Delta } from '../../logic/groupMove'
import type { ContourPoint, ImagePoint } from '../../types'

/** Lo que el lienzo dibuja mientras se arrastra: dónde empezó el punto, cuánto se movió en pantalla y cuántos puntos van. */
export interface DragInfo {
  origin: ImagePoint
  screen: Delta
  count: number
  axis: Axis | null
}

interface Start {
  points: ContourPoint[]
  ids: string[]
  origin: ImagePoint
  image: Delta
}

/**
 * Arrastre de un punto, o de todo el grupo si el punto es parte de él. El contorno sigue al puntero en vivo; con Shift el
 * movimiento se bloquea a un eje (el que más se use, en ejes de pantalla). El paso del historial se guarda al soltar:
 * un grupo entero es un solo paso. Un punto suelto sigue usando `onPointMove` como siempre.
 */
export function useGroupDrag(group: string[], onPointMove: (id: string, x: number, y: number) => void) {
  const api = useVectorizrApi()
  const [info, setInfo] = useState<DragInfo | null>(null)
  const start = useRef<Start | null>(null)

  const begin = (pt: ContourPoint) => {
    const ids = group.length >= 2 && group.includes(pt.id) ? group : [pt.id]
    start.current = { points: api.getState().contourPoints, ids, origin: { x: pt.x, y: pt.y }, image: { dx: 0, dy: 0 } }
  }

  /** `node` es donde está el punto arrastrado (sigue al puntero); `locked` es si Shift está pulsado. */
  const move = (node: ImagePoint, locked: boolean) => {
    const s = start.current
    if (!s) return
    const rot = api.getState().imageRotation
    let screen = imageDeltaToScreen({ dx: node.x - s.origin.x, dy: node.y - s.origin.y }, rot)
    let axis: Axis | null = null
    if (locked) {
      const l = lockAxis(screen)
      screen = { dx: l.dx, dy: l.dy }
      axis = l.axis
    }
    s.image = screenDeltaToImage(screen, rot)
    api.getState().setContourPoints(moveGroup(s.points, s.ids, s.image.dx, s.image.dy))
    setInfo({ origin: s.origin, screen, count: s.ids.length, axis })
  }

  /** Al soltar guarda el paso del historial y devuelve dónde quedó el punto arrastrado (con Shift no es donde se soltó el ratón). */
  const end = (pt: ContourPoint): ImagePoint | null => {
    const s = start.current
    start.current = null
    setInfo(null)
    if (!s) return null
    const final = { x: s.origin.x + s.image.dx, y: s.origin.y + s.image.dy }
    if (s.ids.length === 1) {
      onPointMove(pt.id, final.x, final.y)
    } else if (s.image.dx !== 0 || s.image.dy !== 0) {
      api.getState().setContourPoints(moveGroup(s.points, s.ids, s.image.dx, s.image.dy))
      api.getState().pushHistory()
    }
    return final
  }

  return { info, begin, move, end }
}
