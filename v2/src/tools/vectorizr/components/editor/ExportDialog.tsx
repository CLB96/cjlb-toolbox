import { useState } from 'react'
import { Button } from '../../../../ui/Button'
import { Dialog } from '../../../../ui/Dialog'
import { FloatField } from '../../../../ui/FloatField'
import { toast } from '../../../../ui/toastStore'
import { useActionStatus } from '../../../../ui/useActionStatus'
import { useVectorizrApi } from '../../VectorizrStoreProvider'
import { useVzT } from '../../i18n'
import { ACADVER, DXF_VERSIONS, type DxfVersion } from '../../logic/dxfDocument'
import { loadDxfVersion, saveDxfVersion } from '../../logic/dxfPrefs'
import { exportAllInOne, exportIndividual, type ExportFormat } from '../../logic/exportPieces'
import { DEFAULT_TOLERANCE, clampTolerance } from '../../logic/offset'
import { pieceLabel } from '../../logic/pieces'
import { piecesNow } from '../../store'
import { Icon } from '../icons'

interface Props {
  open: boolean
  onClose: () => void
  /** Se llama tras exportar bien, con el nombre del formato (el DXF lleva su versión: «DXF R12»). */
  onDone: (label: string) => void
}

type View = 'all' | 'individual' | 'dxf'

const FORMATS: ExportFormat[] = ['DXF', 'SVG', 'PDF']
/** La palomita se ve este rato antes de cerrar el diálogo. */
const DONE_VISIBLE_MS = 600

const versionLabel = (v: DxfVersion): string => (v === 'R12' ? `R12 (${ACADVER.R12})` : v)

/**
 * Diálogo de exportar: todo en un archivo (como siempre) o descarga individual por pieza. El DXF abre antes
 * una ventana con su versión y la tolerancia de corte; SVG y PDF exportan directo.
 */
export function ExportDialog({ open, onClose, onDone }: Props) {
  const { t } = useVzT()
  const api = useVectorizrApi()
  const [view, setView] = useState<View>('all')
  const [dxfFrom, setDxfFrom] = useState<'all' | 'individual'>('all')
  const [unchecked, setUnchecked] = useState<ReadonlySet<string>>(new Set())
  const [withNotches, setWithNotches] = useState(false)
  const [version, setVersion] = useState<DxfVersion>(loadDxfVersion)
  const [withTolerance, setWithTolerance] = useState(false)
  const [toleranceText, setToleranceText] = useState(String(DEFAULT_TOLERANCE))
  const action = useActionStatus()

  const pieces = open ? piecesNow(api.getState()) : []
  const totalPaths = pieces.reduce((n, p) => n + p.paths.length + (p.contourPoints.length > 1 ? 1 : 0), 0)
  const selected = pieces.filter((p) => !unchecked.has(p.id))
  const hasNotches = pieces.some((p) => p.notches.length > 0 || (p.drills?.length ?? 0) > 0)

  function close() {
    action.reset()
    setView('all')
    setUnchecked(new Set())
    setWithNotches(false)
    setWithTolerance(false)
    setToleranceText(String(DEFAULT_TOLERANCE))
    onClose()
  }

  async function run(format: ExportFormat, individual: boolean) {
    const { scaleFactor } = api.getState()
    const opts = { withNotches, dxfVersion: version, tolerance: withTolerance ? clampTolerance(toleranceText) : null }
    try {
      const ok = await action.run(`${individual ? 'ind' : 'all'}:${format}`, async () => {
        if (individual) await exportIndividual(format, selected, scaleFactor, opts)
        else await exportAllInOne(format, pieces, scaleFactor, opts)
        return true
      })
      if (!ok) return
    } catch {
      toast('error', t('errExport'))
      return
    }
    if (format === 'DXF') saveDxfVersion(version)
    await new Promise((resolve) => setTimeout(resolve, DONE_VISIBLE_MS))
    close()
    onDone(format === 'DXF' ? `DXF ${version}` : format)
  }

  /** SVG y PDF exportan directo; el DXF pasa antes por sus opciones. */
  function choose(format: ExportFormat, individual: boolean) {
    if (format !== 'DXF') return void run(format, individual)
    setDxfFrom(individual ? 'individual' : 'all')
    setView('dxf')
  }

  const toggle = (id: string) => setUnchecked((u) => new Set(u.has(id) ? [...u].filter((x) => x !== id) : [...u, id]))
  const allOn = selected.length === pieces.length

  const notchOption = hasNotches && (
    <div className="vz-features">
      <label className="vz-opt vz-opt--chip" title={t('notchLayerHint')}>
        <input type="checkbox" checked={withNotches} onChange={(e) => setWithNotches(e.target.checked)} />
        {t('notchLayer')}
      </label>
      {withNotches && <p className="vz-muted vz-small">{t('notchLayerHint')}</p>}
    </div>
  )

  if (view === 'dxf') {
    return (
      <Dialog open={open} onClose={close} title={t('dxfOptionsTitle')}>
        <div className="vz-dialog-col">
          <FloatField label={t('dxfVersion')} select className="vz-dxf-version">
            <select value={version} onChange={(e) => setVersion(e.target.value as DxfVersion)}>
              {DXF_VERSIONS.map((v) => (
                <option key={v} value={v}>
                  {versionLabel(v)}
                </option>
              ))}
            </select>
          </FloatField>
          {/* la tarjeta reserva el lugar de los mm: al encender el interruptor la ventana no cambia de alto */}
          <div className="vz-tolcard">
            <label className="vz-tolcard__switch">
              <span className="vz-sw">
                <input type="checkbox" role="switch" checked={withTolerance} onChange={(e) => setWithTolerance(e.target.checked)} />
                <i aria-hidden="true" />
              </span>
              {t('dxfTolerance')}
            </label>
            <div className="vz-tolcard__slot">
              {withTolerance && (
                <FloatField label={t('dxfToleranceValue')} unit="mm">
                  <input type="number" min="0" step="0.1" value={toleranceText} onChange={(e) => setToleranceText(e.target.value)} />
                </FloatField>
              )}
            </div>
          </div>
          <div className="vz-dialog-row vz-dialog-row--center">
            <Button variant="ghost" onClick={() => setView(dxfFrom)}>
              <Icon name="back" inline />
              {t('back')}
            </Button>
            <Button status={action.statusOf(`${dxfFrom === 'individual' ? 'ind' : 'all'}:DXF`)} onClick={() => void run('DXF', dxfFrom === 'individual')}>
              {t('exportDxfNow')}
            </Button>
          </div>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onClose={close} title={t('exportTitle', totalPaths)}>
      {view === 'all' ? (
        <div className="vz-dialog-col">
          <p className="vz-muted vz-small">{t('exportDesc', totalPaths)}</p>
          {notchOption}
          <Button onClick={() => choose('DXF', false)}>{t('exportDxf')}</Button>
          <Button variant="ghost" status={action.statusOf('all:SVG')} onClick={() => choose('SVG', false)}>
            {t('exportSvg')}
          </Button>
          <Button variant="ghost" status={action.statusOf('all:PDF')} onClick={() => choose('PDF', false)}>
            {t('exportPdf')}
          </Button>
          {pieces.length > 1 && (
            <Button variant="ghost" onClick={() => setView('individual')}>
              {t('exportIndividual')}
            </Button>
          )}
        </div>
      ) : (
        <div className="vz-dialog-col">
          <p className="vz-muted vz-small">{t('individualDesc')}</p>
          {notchOption}
          <label className="vz-opt">
            <input type="checkbox" checked={allOn} onChange={() => setUnchecked(allOn ? new Set(pieces.map((p) => p.id)) : new Set())} />
            {t('selectAll')}
          </label>
          {pieces.map((p, i) => (
            <label className="vz-opt" key={p.id}>
              <input type="checkbox" checked={!unchecked.has(p.id)} onChange={() => toggle(p.id)} />
              {pieceLabel(p, i)}
            </label>
          ))}
          <div className="vz-dialog-row">
            {FORMATS.map((f, i) => (
              <Button
                key={f}
                variant={i === 0 ? 'primary' : 'ghost'}
                status={action.statusOf(`ind:${f}`)}
                disabled={selected.length === 0}
                onClick={() => choose(f, true)}
              >
                {t('formatCount', f, selected.length)}
              </Button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => setView('all')}>
            <Icon name="back" inline />
            {t('back')}
          </Button>
        </div>
      )}
    </Dialog>
  )
}
