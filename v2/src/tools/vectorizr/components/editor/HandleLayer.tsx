import { Fragment, useState } from 'react'
import { Circle, Line } from 'react-konva'
import { useVectorizr, useVectorizrApi } from '../../VectorizrStoreProvider'
import { contourSegments, withHandle } from '../../logic/contourPath'
import { grabCursor, holdCursor, releaseCursor, setCursor } from './cursors'

// Un color por asa: la del punto donde empieza el tramo (verde) y la del punto donde termina (rosa)
const COLORS = ['#22c55e', '#ec4899']

/**
 * Asas de los tramos curvos (Bézier): dos puntos por tramo que se arrastran para que la curva quede más o menos
 * marcada. Se ven con las herramientas Seleccionar y Editar punto. Un arrastre es un solo paso del historial.
 */
export function HandleLayer() {
  const api = useVectorizrApi()
  const contour = useVectorizr((s) => s.contourPoints)
  const zoom = useVectorizr((s) => s.zoom)
  const tool = useVectorizr((s) => s.activeToolId)
  const [dragKey, setDragKey] = useState<string | null>(null)
  if (tool !== 'select' && tool !== 'edit-point') return null

  return (
    <>
      {contourSegments(contour).map((seg) => {
        if (!seg.controls) return null
        const anchors = [seg.from, seg.to]
        return (
          <Fragment key={`h-${seg.index}`}>
            {seg.controls.map((c, i) => (
              <Line key={`l-${i}`} points={[anchors[i]!.x, anchors[i]!.y, c.x, c.y]} stroke={COLORS[i]} strokeWidth={1.5 / zoom} dash={[4 / zoom, 3 / zoom]} listening={false} />
            ))}
            {seg.controls.map((c, i) => (
              <Circle
                key={`c-${i}`}
                opacity={dragKey === `${seg.index}-${i}` ? 0 : 1}
                // la asa queda exactamente bajo el puntero (donde está el centro de la cruz del cursor)
                dragBoundFunc={function (pos) {
                  return this.getStage()?.getPointerPosition() ?? pos
                }}
                x={c.x}
                y={c.y}
                radius={5 / zoom}
                fill={COLORS[i]}
                stroke="white"
                strokeWidth={1.5 / zoom}
                draggable
                onMouseEnter={(e) => setCursor(e, grabCursor(false))}
                onMouseLeave={(e) => setCursor(e, '')}
                onMouseDown={(e) => holdCursor(e)}
                onMouseUp={(e) => releaseCursor(e, grabCursor(false))}
                onDragStart={(e) => {
                  e.cancelBubble = true
                  setDragKey(`${seg.index}-${i}`)
                }}
                onDragMove={(e) => {
                  e.cancelBubble = true
                  api.getState().setContourPoints(withHandle(api.getState().contourPoints, seg.index, i === 0 ? 'cp1' : 'cp2', e.target.x(), e.target.y()))
                }}
                onDragEnd={(e) => {
                  e.cancelBubble = true
                  setDragKey(null)
                  releaseCursor(e, grabCursor(false))
                  api.getState().pushHistory()
                }}
              />
            ))}
          </Fragment>
        )
      })}
    </>
  )
}
