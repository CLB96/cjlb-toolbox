import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Circle, Group, Image as KImage, Layer, Line, Path, Stage, Text } from 'react-konva'
import { useVectorizr, useVectorizrApi } from '../../VectorizrStoreProvider'
import { useVzT } from '../../i18n'
import { buildPath } from '../../logic/contourPath'
import { toggleInGroup } from '../../logic/groupMove'
import { pxToMm } from '../../logic/scale'
import { stageToImageCoords } from '../../logic/stageCoords'
import type { ImagePoint } from '../../types'
import { fitZoom } from '../fit'
import { canvasCursor, grabCursor, holdCursor, preloadCursors, releaseCursor, setCursor } from './cursors'
import { DrillDialog } from './DrillDialog'
import { DrillLayer } from './DrillLayer'
import { HandleLayer } from './HandleLayer'
import { HoverRing } from './HoverRing'
import { NotchDepthDialog } from './NotchDepthDialog'
import { NotchLayer } from './NotchLayer'
import { MoveOverlay } from './MoveOverlay'
import { NotchMenu } from './NotchMenu'
import { useGroupDrag } from './useGroupDrag'
import { useNotchMenu } from './useNotchMenu'

interface Props {
  selectedId: string | null
  onSelect: (id: string | null) => void
  selectedNotchId: string | null
  onSelectNotch: (id: string | null) => void
  selectedDrillId: string | null
  onSelectDrill: (id: string | null) => void
  /** Puntos del grupo que se mueven juntos (se arma con Ctrl + clic). */
  groupIds: string[]
  onGroupChange: (ids: string[]) => void
  onPointMove: (id: string, x: number, y: number) => void
  onAddPoint: (x: number, y: number) => void
  onDeletePoint: (id: string) => void
  onToggleSegmentType: (id: string) => void
  /** Al incrementarse ajusta y centra la imagen */
  centerTrigger: number
}

const ZOOM_MIN = 0.1
const ZOOM_MAX = 10
const FIT_PADDING = 40
/** Al pasar el ratón el punto crece un 15% */
const HOVER_GROW = 1.15

export { stageToImageCoords }

export function EditorCanvas({ selectedId, onSelect, selectedNotchId, onSelectNotch, selectedDrillId, onSelectDrill, groupIds, onGroupChange, onPointMove, onAddPoint, onDeletePoint, onToggleSegmentType, centerTrigger }: Props) {
  const { t } = useVzT()
  const api = useVectorizrApi()
  const image = useVectorizr((s) => s.image)
  const imageWidth = useVectorizr((s) => s.imageWidth)
  const imageHeight = useVectorizr((s) => s.imageHeight)
  const contourPoints = useVectorizr((s) => s.contourPoints)
  const paths = useVectorizr((s) => s.paths)
  const activeToolId = useVectorizr((s) => s.activeToolId)
  const zoom = useVectorizr((s) => s.zoom)
  const stagePos = useVectorizr((s) => s.stagePos)
  const scaleFactor = useVectorizr((s) => s.scaleFactor)
  const imageRotation = useVectorizr((s) => s.imageRotation)

  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 })
  const [measurePts, setMeasurePts] = useState<ImagePoint[]>([])
  const [panning, setPanning] = useState(false)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const drag = useGroupDrag(groupIds, onPointMove)
  const onAddPointRef = useRef(onAddPoint)
  onAddPointRef.current = onAddPoint
  const blockClickRef = useRef(false)
  const fittedRef = useRef(false)
  const lastFitRef = useRef<{ zoom: number; x: number; y: number } | null>(null)

  /** Posición de un evento del ratón en coordenadas de imagen (con zoom, desplazamiento y rotación). */
  const toImage = useCallback(
    (ev: MouseEvent): ImagePoint => {
      const s = api.getState()
      const rect = containerRef.current!.getBoundingClientRect()
      const sx = (ev.clientX - rect.left - s.stagePos.x) / s.zoom
      const sy = (ev.clientY - rect.top - s.stagePos.y) / s.zoom
      return stageToImageCoords(sx, sy, s.imageWidth, s.imageHeight, s.imageRotation)
    },
    [api],
  )
  const { menu, closeMenu } = useNotchMenu(containerRef, toImage, onSelectNotch)
  const [depthFor, setDepthFor] = useState<string | null>(null)
  const [drillFor, setDrillFor] = useState<string | null>(null)

  // Medidas del contenedor (ResizeObserver si existe)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const measure = () => setStageSize({ width: el.clientWidth, height: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /** Ajusta y centra la imagen en el lienzo; recuerda la vista resultante para saber si el usuario la movió después. */
  const applyFit = () => {
    const { width, height } = stageSize
    const z = fitZoom(width, height, imageWidth, imageHeight, FIT_PADDING)
    if (!z) return
    fittedRef.current = true
    const newZoom = Math.min(ZOOM_MAX, Math.max(0.05, z))
    const pos = { x: (width - imageWidth * newZoom) / 2, y: (height - imageHeight * newZoom) / 2 }
    const s = api.getState()
    s.setZoom(newZoom)
    s.setStagePos(pos)
    lastFitRef.current = { zoom: newZoom, ...pos }
  }

  // Ajuste y centrado: al entrar al paso (M16, bug #25) y con "⊡ Fit"
  useEffect(() => {
    if (fittedRef.current && centerTrigger === 0) return
    applyFit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerTrigger, stageSize.width > 0 && stageSize.height > 0, imageWidth, imageHeight, api])

  // Si cambia el tamaño del lienzo (otra pantalla, zoom del navegador) y el usuario no movió la vista, se reajusta sola
  useEffect(() => {
    const last = lastFitRef.current
    if (!last) return
    const s = api.getState()
    const untouched = Math.abs(s.zoom - last.zoom) < 1e-6 && Math.abs(s.stagePos.x - last.x) < 0.5 && Math.abs(s.stagePos.y - last.y) < 0.5
    if (untouched) applyFit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageSize.width, stageSize.height])

  useEffect(() => {
    if (activeToolId !== 'measure') setMeasurePts([])
  }, [activeToolId])

  useEffect(() => preloadCursors(), [])

  // El punto se muestra de nuevo al soltar el botón, aunque se suelte fuera del lienzo
  useEffect(() => {
    if (!dragId) return
    const release = () => setDragId(null)
    window.addEventListener('mouseup', release)
    window.addEventListener('touchend', release)
    return () => {
      window.removeEventListener('mouseup', release)
      window.removeEventListener('touchend', release)
    }
  }, [dragId])

  // El puño cerrado dura lo que dura el botón pulsado, aunque se suelte fuera del lienzo
  useEffect(() => {
    if (!panning) return
    const release = () => setPanning(false)
    window.addEventListener('mouseup', release)
    window.addEventListener('touchend', release)
    return () => {
      window.removeEventListener('mouseup', release)
      window.removeEventListener('touchend', release)
    }
  }, [panning])

  // Rueda no pasiva: zoom hacia el cursor
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handler = (ev: WheelEvent) => {
      ev.preventDefault()
      const stage = stageRef.current
      if (!stage) return
      const pointer = stage.getPointerPosition()
      if (!pointer) return
      const oldScale = stage.scaleX()
      const newScale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, oldScale * (ev.deltaY < 0 ? 1.12 : 0.9)))
      const to = { x: (pointer.x - stage.x()) / oldScale, y: (pointer.y - stage.y()) / oldScale }
      api.getState().setZoom(newScale)
      api.getState().setStagePos({ x: pointer.x - to.x * newScale, y: pointer.y - to.y * newScale })
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [api])

  // Clic nativo: agregar punto y medir en cualquier zona del lienzo
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const handler = (ev: MouseEvent) => {
      if (blockClickRef.current) {
        blockClickRef.current = false
        return
      }
      const s = api.getState()
      const tool = s.activeToolId
      if (tool !== 'add-point' && tool !== 'measure') return
      const rect = container.getBoundingClientRect()
      const stageX = (ev.clientX - rect.left - s.stagePos.x) / s.zoom
      const stageY = (ev.clientY - rect.top - s.stagePos.y) / s.zoom
      const p = stageToImageCoords(stageX, stageY, s.imageWidth, s.imageHeight, s.imageRotation)
      if (tool === 'add-point') onAddPointRef.current(p.x, p.y)
      else setMeasurePts((prev) => (prev.length >= 2 ? [p] : [...prev, p]))
    }
    container.addEventListener('click', handler)
    return () => container.removeEventListener('click', handler)
  }, [api])

  function handleStageClick(e: KonvaEventObject<MouseEvent>) {
    if (e.target !== e.target.getStage()) return
    if (activeToolId === 'select' || activeToolId === 'edit-point') {
      onSelect(null)
      onGroupChange([])
      onSelectNotch(null)
      onSelectDrill(null)
    }
  }

  const m0 = measurePts[0]
  const m1 = measurePts[1]
  const distPx = m0 && m1 ? Math.hypot(m1.x - m0.x, m1.y - m0.y) : 0
  const distMm = pxToMm(distPx, scaleFactor)

  const groupProps =
    imageRotation !== 0
      ? { rotation: imageRotation, x: imageWidth / 2, y: imageHeight / 2, offsetX: imageWidth / 2, offsetY: imageHeight / 2 }
      : {}
  const draggablePoints = activeToolId === 'select' || activeToolId === 'edit-point'
  // aro y punto resaltados: morado al mover, rojo al eliminar
  const ringColor = activeToolId === 'delete-point' ? '#ff4d6d' : '#d16bff'
  // Con 0 px de ancho o alto Konva revienta al dibujar (drawImage de un canvas vacío); se monta solo con tamaño real.
  const hasSize = stageSize.width > 0 && stageSize.height > 0

  return (
    <div ref={containerRef} className="vz-canvas vz-editor-canvas" style={{ cursor: canvasCursor(activeToolId, panning) }}>
      {hasSize && (
      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={zoom}
        scaleY={zoom}
        draggable={activeToolId === 'select'}
        onMouseDown={(e) => setPanning(e.target === e.target.getStage())}
        onClick={handleStageClick}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) api.getState().setStagePos({ x: e.target.x(), y: e.target.y() })
        }}
      >
        <Layer>
          <Group {...groupProps}>
            {image && <KImage image={image.image} width={imageWidth} height={imageHeight} listening={false} />}
            {paths.map((path, pi) => (
              <Path
                key={`path-${pi}`}
                data={buildPath(path)}
                stroke="rgba(74,158,255,0.5)"
                strokeWidth={1.5 / zoom}
                fill="transparent"
                dash={[6 / zoom, 3 / zoom]}
                listening={false}
              />
            ))}
            {contourPoints.length >= 2 && (
              <Path data={buildPath(contourPoints)} stroke="#4a7eff" strokeWidth={2 / zoom} fill="transparent" listening={false} />
            )}
            {contourPoints.map((pt) => {
              const sel = selectedId === pt.id
              const bez = pt.type === 'bezier'
              // Al pasar el ratón: crece 15% y se pinta del color del aro; al sostenerlo desaparece (la cruz del cursor hace de punto)
              const hot = hoverId === pt.id && dragId === null
              const inGroup = groupIds.length >= 2 && groupIds.includes(pt.id)
              const dragging = dragId === pt.id
              return (
                <Circle
                  key={pt.id}
                  x={pt.x}
                  y={pt.y}
                  radius={(sel || inGroup ? 7 : 5) * (hot ? HOVER_GROW : 1) / zoom}
                  fill={hot ? ringColor : inGroup ? '#d16bff' : bez ? (sel ? '#a855f7' : 'rgba(168,85,247,0.7)') : sel ? '#ea580c' : 'white'}
                  stroke={hot || inGroup ? '#ffffff' : sel ? (bez ? '#a855f7' : '#ea580c') : '#4a7eff'}
                  strokeWidth={2 / zoom}
                  opacity={dragging ? 0 : 1}
                  draggable={draggablePoints}
                  // el punto queda exactamente bajo el puntero (donde está el centro de la cruz del cursor)
                  dragBoundFunc={(pos) => stageRef.current?.getPointerPosition() ?? pos}
                  onMouseEnter={(e) => {
                    setHoverId(pt.id)
                    if (draggablePoints) setCursor(e, grabCursor(false))
                  }}
                  onMouseLeave={(e) => {
                    setHoverId((cur) => (cur === pt.id ? null : cur))
                    setCursor(e, '')
                  }}
                  onMouseDown={(e) => {
                    if (activeToolId === 'add-point') blockClickRef.current = true
                    if (draggablePoints) holdCursor(e)
                  }}
                  onMouseUp={(e) => draggablePoints && releaseCursor(e, grabCursor(false))}
                  onClick={(e) => {
                    e.cancelBubble = true
                    if (activeToolId === 'delete-point') return onDeletePoint(pt.id)
                    if (activeToolId === 'segment-type') return onToggleSegmentType(pt.id)
                    // Ctrl (o Cmd) + clic suma o quita el punto del grupo; un clic normal lo deja como único seleccionado
                    if (draggablePoints && (e.evt.ctrlKey || e.evt.metaKey)) {
                      onGroupChange(toggleInGroup(groupIds.length > 0 ? groupIds : selectedId ? [selectedId] : [], pt.id))
                      return
                    }
                    onGroupChange([])
                    onSelect(pt.id)
                  }}
                  onDragStart={() => {
                    setDragId(pt.id)
                    drag.begin(pt)
                  }}
                  onDragMove={(e) => {
                    // el contorno (o el grupo entero) sigue al puntero en vivo; el paso del historial se guarda al soltar
                    drag.move({ x: e.target.x(), y: e.target.y() }, !!e.evt?.shiftKey)
                  }}
                  onDragEnd={(e) => {
                    e.cancelBubble = true
                    setDragId(null)
                    setHoverId(pt.id)
                    releaseCursor(e, grabCursor(false))
                    // el punto vuelve a donde dicen los datos (con Shift el ratón pudo soltarse fuera del eje bloqueado)
                    const final = drag.end(pt)
                    if (final) e.target.position(final)
                  }}
                />
              )
            })}
            {contourPoints.map((pt) =>
              hoverId === pt.id && dragId === null ? <HoverRing key={`ring-${pt.id}`} x={pt.x} y={pt.y} color={ringColor} zoom={zoom} /> : null,
            )}
            {groupIds.length >= 2 && groupIds.length <= 20 && dragId === null &&
              groupIds.map((id, i) => {
                const p = contourPoints.find((q) => q.id === id)
                return p ? <Text key={`gn-${id}`} x={p.x + 9 / zoom} y={p.y - 19 / zoom} text={String(i + 1)} fontSize={13 / zoom} fontStyle="bold" fill="#160c2e" stroke="#ffffff" strokeWidth={2.5 / zoom} fillAfterStrokeEnabled listening={false} /> : null
              })}
            <HandleLayer />
            <NotchLayer selectedNotchId={selectedNotchId} onSelect={onSelectNotch} />
            <DrillLayer onEdit={setDrillFor} selectedId={selectedDrillId} onSelect={onSelectDrill} />
            {m0 && <Circle x={m0.x} y={m0.y} radius={4 / zoom} fill="#fbbf24" listening={false} />}
            {m0 && m1 && (
              <>
                <Line points={[m0.x, m0.y, m1.x, m1.y]} stroke="#fbbf24" strokeWidth={1.5 / zoom} dash={[5 / zoom, 3 / zoom]} listening={false} />
                <Circle x={m1.x} y={m1.y} radius={4 / zoom} fill="#fbbf24" listening={false} />
                <Text
                  x={(m0.x + m1.x) / 2}
                  y={(m0.y + m1.y) / 2 - 14 / zoom}
                  text={`${distMm.toFixed(2)} mm`}
                  fontSize={11 / zoom}
                  fill="#fbbf24"
                  fontStyle="bold"
                  listening={false}
                />
              </>
            )}
          </Group>
          {drag.info && <MoveOverlay info={drag.info} />}
        </Layer>
      </Stage>
      )}

      {menu && <NotchMenu menu={menu} onClose={closeMenu} onSelectNotch={onSelectNotch} onSelectDrill={onSelectDrill} onEditDepth={setDepthFor} onEditDrill={setDrillFor} />}
      <NotchDepthDialog notchId={depthFor} onClose={() => setDepthFor(null)} />
      <DrillDialog drillId={drillFor} onClose={() => setDrillFor(null)} />
      {activeToolId === 'measure' && (
        <div className="vz-overlay vz-overlay--measure">
          {measurePts.length === 0 && t('measureStart')}
          {measurePts.length === 1 && t('measureEnd')}
          {measurePts.length === 2 && t('measureDist', distMm.toFixed(2))}
        </div>
      )}
      {groupIds.length >= 2 && <div className="vz-overlay vz-overlay--group">{t('groupHint', groupIds.length)}</div>}
      <div className="vz-overlay vz-overlay--keys">{t('keysHint')}</div>
    </div>
  )
}
