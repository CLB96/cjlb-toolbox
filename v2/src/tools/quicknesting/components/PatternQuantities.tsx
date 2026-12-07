// Manual con varios contornos: una cantidad por patrón, con su silueta y el total.
import { useQn } from '../QnStoreProvider'
import { useQnT } from '../i18n'
import { parseField } from '../logic/plans'
import { useQnFormat } from './common'

/** Silueta del contorno ajustada a su caja; el eje Y del DXF crece hacia arriba. */
function Silhouette({ points }: { points: number[][] }) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const left = Math.min(...xs)
  const top = Math.max(...ys)
  const size = Math.max(Math.max(...xs) - left, top - Math.min(...ys)) || 1
  return (
    <svg className="qn-silhouette" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <polygon points={points.map(([x, y]) => `${x - left},${top - y}`).join(' ')} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function PatternQuantities() {
  const t = useQnT()
  const format = useQnFormat()
  const form = useQn((s) => s.form)
  const imported = useQn((s) => s.imported)
  const selected = useQn((s) => s.selected)
  const busy = useQn((s) => s.busy)
  const setField = useQn((s) => s.setField)
  const contours = (imported?.contours ?? []).filter((c) => selected.includes(c.id))
  const valueOf = (id: string) => form.quantities[id] ?? form.quantity
  const total = contours.reduce((s, c) => s + (parseField(valueOf(c.id)) || 0), 0)

  return (
    <div>
      {contours.map((c) => (
        <div key={c.id} className="qn-quantity">
          <Silhouette points={c.points} />
          <span>{c.id}<small>{`${format(c.bounds[0])} × ${format(c.bounds[1])} mm`}</small></span>
          <input type="number" inputMode="numeric" min="0" step="1" aria-label={t('quantityOf', { id: c.id })}
            value={valueOf(c.id)} disabled={busy}
            onChange={(e) => setField('quantities', { ...form.quantities, [c.id]: e.target.value })} />
        </div>
      ))}
      <p className="qn-total"><span>{t('totalPieces')}</span><b>{format(total, 0)}</b></p>
    </div>
  )
}
