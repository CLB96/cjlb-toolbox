import { useEffect, useRef, useState } from 'react'
import type { ToolProps } from '../types'
import { useI18n } from '../../i18n/useI18n'
import { HistoryPanel } from '../../persistence/HistoryPanel'
import { SavedIndicator } from '../../persistence/SavedIndicator'
import { Button } from '../../ui/Button'
import { GlassPanel } from '../../ui/GlassPanel'
import { StepPill } from '../../ui/StepPill'
import { GageflowStoreProvider, useGageflow, useGageflowApi } from './GageflowStoreProvider'
import { useGageflowPersistence } from './useGageflowPersistence'
import { useGageflowT } from './i18n'
import { SetupForm } from './components/SetupForm'
import { Dropzone } from './components/Dropzone'
import { Review } from './components/Review'
import { Results } from './components/Results'
import { AiagDialog } from './components/AiagDialog'
import type { Cell } from './logic/parse'
import './gageflow.css'

function Cuerpo({ toolId }: { toolId: ToolProps['toolId'] }) {
  const api = useGageflowApi()
  const t = useGageflowT()
  const { t: tApp } = useI18n()
  const { restored, lastSavedAt, restoreVersion, markDirty } = useGageflowPersistence(toolId)
  const [historial, setHistorial] = useState(false)
  const gridRef = useRef<{ grid: Cell[][]; nombre: string; hoja: string } | null>(null)

  const archivo = useGageflow((s) => s.archivo)
  const resultado = useGageflow((s) => s.resultado)
  const anchoPendiente = useGageflow((s) => s.anchoPendiente)
  const estudio = useGageflow((s) => s.estudio)
  const lecturas = useGageflow((s) => s.lecturas)
  const diseno = useGageflow((s) => s.diseno)
  const issues = useGageflow((s) => s.issues)
  const formularioOk = useGageflow((s) => s.validacion.ok)

  // Cualquier cambio del usuario entra en el autosave.
  useEffect(() => {
    if (restored) markDirty()
  }, [restored, estudio, archivo, lecturas, diseno, issues, markDirty])

  const onArchivo = (grid: Cell[][], nombre: string, hoja: string) => {
    gridRef.current = { grid, nombre, hoja }
    api.getState().cargarArchivo(grid, nombre, hoja)
  }

  const convertir = () => {
    const pendiente = gridRef.current
    if (!pendiente) return
    api.getState().cargarArchivo(pendiente.grid, pendiente.nombre, pendiente.hoja, { confirmarAncho: true })
  }

  if (!restored) {
    return <GlassPanel className="gf-panel"><p className="gf-n">{tApp('shell.loading')}</p></GlassPanel>
  }

  const paso = resultado ? 3 : archivo ? 2 : 1
  // Archivo correcto y formulario incompleto: se completa aquí y el estudio se calcula solo.
  const faltaFormulario = !formularioOk && diseno !== null && issues.every((i) => i.severidad !== 'error')

  return (
    <div className="gf-root">
      <GlassPanel as="header" className="gf-header">
        <div>
          <h2 className="gf-title">{t('titulo')}</h2>
          <p className="gf-sub">{t('subtitulo')}</p>
        </div>
        <StepPill labels={[t('paso1'), t('paso2'), t('paso3')]} step={paso} counter={(n, total) => t('pasoDe', { n, total })} groupLabel={t('pasosEtiqueta')} />
        <div className="gf-header__acc">
          <SavedIndicator lastSavedAt={lastSavedAt} />
          <Button variant="ghost" onClick={() => setHistorial(true)}><span aria-hidden="true">🕘</span> {t('historial')}</Button>
        </div>
      </GlassPanel>

      {!archivo && (
        <div className="gf-cols">
          <SetupForm />
          <Dropzone onArchivo={onArchivo} deshabilitado={!restored} />
        </div>
      )}

      {archivo && !resultado && faltaFormulario && <SetupForm />}
      {archivo && !resultado && <Review onCambiar={() => api.getState().limpiarArchivo()} />}
      {archivo && resultado && <Results />}

      {anchoPendiente && (
        <AiagDialog
          operadores={anchoPendiente.operadores}
          ensayos={anchoPendiente.ensayos}
          onConvertir={convertir}
          onCerrar={() => api.getState().limpiarArchivo()}
        />
      )}

      {historial && (
        <HistoryPanel
          toolId={toolId}
          lastSavedAt={lastSavedAt}
          onRestore={async (id) => {
            await restoreVersion(id)
            setHistorial(false)
          }}
        />
      )}
    </div>
  )
}

export default function GageflowTool({ toolId }: ToolProps) {
  return (
    <GageflowStoreProvider>
      <Cuerpo toolId={toolId} />
    </GageflowStoreProvider>
  )
}
