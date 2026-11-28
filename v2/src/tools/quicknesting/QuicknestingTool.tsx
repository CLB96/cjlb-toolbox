import type { ToolProps } from '../types'
import { GlassPanel } from '../../ui/GlassPanel'
import { StepPill } from '../../ui/StepPill'
import { QnStoreProvider, useQn } from './QnStoreProvider'
import { useQnT } from './i18n'
import { FilePanel } from './components/FilePanel'
import { LayoutPanel } from './components/LayoutPanel'
import { QuantityPanel } from './components/QuantityPanel'
import { SpreadPanel } from './components/SpreadPanel'
import './quicknesting.css'

/**
 * Paso actual: 1 configurar; 2 cargar el DXF (aquí se elige cómo interpretar las unidades); 3 revisar contornos, en cuanto se
 * cambian las unidades o se elige un contorno; 4 acomodar, al confirmar las dimensiones. Se apoya en `fileName`, que no se
 * vacía mientras se vuelve a leer el archivo, para que el paso no salte atrás al cambiar las unidades.
 */
function Steps() {
  const t = useQnT()
  const hasFile = useQn((s) => s.fileName !== null)
  const reviewing = useQn((s) => s.units !== 'declared' || s.selected.length > 0)
  const confirmed = useQn((s) => s.confirmed)
  const result = useQn((s) => Boolean(s.result))
  const labels = [t('configure'), t('load'), t('review'), t('nest')]
  const step = result || confirmed ? 4 : reviewing ? 3 : hasFile ? 2 : 1
  return (
    <StepPill labels={labels} step={step} done={result}
      counter={(n, total) => t('stepOf', { n, total })} groupLabel={t('stepsLabel')} />
  )
}

function Screen() {
  const t = useQnT()
  const busy = useQn((s) => s.busy)
  return (
    <div className="qn-root" aria-busy={busy}>
      <GlassPanel as="header" className="qn-head">
        <h2 className="qn-title">{t('title')}</h2>
        <Steps />
      </GlassPanel>
      <div className="qn-cols">
        <div className="qn-col">
          <SpreadPanel />
          <QuantityPanel />
        </div>
        <div className="qn-col">
          <FilePanel />
          <LayoutPanel />
          <p className="qn-note">{t('stacked')}</p>
        </div>
      </div>
      <p className="qn-note">{t('reviewOnly')}</p>
    </div>
  )
}

export default function QuicknestingTool(_props: ToolProps) {
  return (
    <QnStoreProvider>
      <Screen />
    </QnStoreProvider>
  )
}
