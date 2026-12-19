import { Arrow, Label, Line, Tag, Text } from 'react-konva'
import { useVectorizr } from '../../VectorizrStoreProvider'
import { useVzT } from '../../i18n'
import { describeMove, formatSignedMm, imageToStage } from '../../logic/groupMove'
import type { DragInfo } from './useGroupDrag'

const X_COLOR = '#ff8a8a'
const Y_COLOR = '#7be0a8'
const TOTAL_COLOR = '#ffc46b'

interface PillProps {
  x: number
  y: number
  text: string
  color: string
  zoom: number
}

function Pill({ x, y, text, color, zoom }: PillProps) {
  return (
    <Label x={x} y={y} listening={false}>
      <Tag fill="rgba(22, 12, 46, 0.88)" stroke="rgba(255,255,255,0.25)" strokeWidth={1 / zoom} cornerRadius={7 / zoom} />
      <Text text={text} fontSize={12 / zoom} fontStyle="bold" fill={color} padding={5 / zoom} />
    </Label>
  )
}

/**
 * Ejes del movimiento mientras se arrastra: una flecha horizontal (X) y una vertical (Y) desde donde estaba el punto, el
 * trayecto total y los milímetros de cada uno. Se dibuja en ejes de pantalla (fuera del Group que gira la imagen).
 */
export function MoveOverlay({ info }: { info: DragInfo }) {
  const { t } = useVzT()
  const zoom = useVectorizr((s) => s.zoom)
  const scaleFactor = useVectorizr((s) => s.scaleFactor)
  const imageWidth = useVectorizr((s) => s.imageWidth)
  const imageHeight = useVectorizr((s) => s.imageHeight)
  const rotation = useVectorizr((s) => s.imageRotation)

  const o = imageToStage(info.origin, imageWidth, imageHeight, rotation)
  const c = { x: o.x + info.screen.dx, y: o.y + info.screen.dy }
  const move = describeMove(info.screen, scaleFactor)
  const w = 1.8 / zoom
  const head = 8 / zoom
  const dashed = [4 / zoom, 3 / zoom]
  const hasX = Math.abs(info.screen.dx) > 0
  const hasY = Math.abs(info.screen.dy) > 0
  // con Shift el eje que se descarta no se rotula (siempre sería 0.0)
  const showX = hasX && info.axis !== 'y'
  const showY = hasY && info.axis !== 'x'
  // las etiquetas van apiladas junto al puntero, así nunca se tapan entre sí
  const readout = [
    ...(showX ? [{ key: 'x', text: `X  ${formatSignedMm(move.xMm)} mm`, color: X_COLOR }] : []),
    ...(showY ? [{ key: 'y', text: `Y  ${formatSignedMm(move.yMm)} mm`, color: Y_COLOR }] : []),
    { key: 't', text: t('moveTotal', info.count, move.totalMm.toFixed(1)), color: TOTAL_COLOR },
  ]

  return (
    <>
      <Line points={[o.x - 4000, o.y, o.x + 4000, o.y]} stroke={X_COLOR} strokeWidth={0.8 / zoom} dash={[2 / zoom, 6 / zoom]} opacity={0.6} listening={false} />
      <Line points={[c.x, c.y - 4000, c.x, c.y + 4000]} stroke={Y_COLOR} strokeWidth={0.8 / zoom} dash={[2 / zoom, 6 / zoom]} opacity={0.6} listening={false} />
      <Line points={[o.x, o.y, c.x, c.y]} stroke={TOTAL_COLOR} strokeWidth={1.4 / zoom} dash={dashed} listening={false} />
      {hasX && <Arrow points={[o.x, o.y, c.x, o.y]} stroke={X_COLOR} fill={X_COLOR} strokeWidth={w} pointerLength={head} pointerWidth={head} listening={false} />}
      {hasY && <Arrow points={[c.x, o.y, c.x, c.y]} stroke={Y_COLOR} fill={Y_COLOR} strokeWidth={w} pointerLength={head} pointerWidth={head} listening={false} />}
      {readout.map((r, i) => (
        <Pill key={r.key} x={c.x + 14 / zoom} y={c.y + (12 + i * 26) / zoom} text={r.text} color={r.color} zoom={zoom} />
      ))}
    </>
  )
}
