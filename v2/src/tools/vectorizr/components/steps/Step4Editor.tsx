import { useEffect, useState } from 'react'
import { Button } from '../../../../ui/Button'
import { Dialog } from '../../../../ui/Dialog'
import { useVectorizr, useVectorizrApi } from '../../VectorizrStoreProvider'
import { useVzT } from '../../i18n'
import { pruneGroup } from '../../logic/groupMove'
import { insertPointOnContour } from '../../logic/insertPoint'
import type { ContourPoint } from '../../types'
import { Icon } from '../icons'
import { EditorCanvas } from '../editor/EditorCanvas'
import { ExportDialog } from '../editor/ExportDialog'
import { PieceBar } from '../editor/PieceBar'
import { StatusBar } from '../editor/StatusBar'
import { Toolbar } from '../editor/Toolbar'
import { isTyping, useEditorShortcuts } from '../editor/useEditorShortcuts'
import { ExpandButton } from '../../../../ui/ExpandButton'

export function Step4Editor({ active }: { active: boolean }) {
  const { t } = useVzT()
  const api = useVectorizrApi()
  const contourPoints = useVectorizr((s) => s.contourPoints)
  const paths = useVectorizr((s) => s.paths)
  const zoom = useVectorizr((s) => s.zoom)
  const activePieceId = useVectorizr((s) => s.activePieceId)
  const imageRotation = useVectorizr((s) => s.imageRotation)
  const activeToolId = useVectorizr((s) => s.activeToolId)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedNotchId, setSelectedNotchId] = useState<string | null>(null)
  const [selectedDrillId, setSelectedDrillId] = useState<string | null>(null)
  /** Puntos que se mueven juntos (Ctrl + clic). */
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [showExport, setShowExport] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [confirmStart, setConfirmStart] = useState(false)
  const [exportedFormat, setExportedFormat] = useState('')
  const [centerTrigger, setCenterTrigger] = useState(0)

  useEditorShortcuts(active)

  // Esc suelta el grupo
  useEffect(() => {
    if (!active || groupIds.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isTyping(e.target)) return
      setGroupIds([])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, groupIds.length])
  // Si un punto del grupo desaparece (borrar, deshacer) o cambia la herramienta o la pieza, el grupo se ajusta o se suelta
  useEffect(() => setGroupIds((g) => (g.length === 0 ? g : pruneGroup(g, contourPoints))), [contourPoints])
  useEffect(() => {
    if (activeToolId !== 'select' && activeToolId !== 'edit-point') setGroupIds([])
  }, [activeToolId])

  // Supr o Retroceso borran el notch o el drill seleccionado (no dentro de campos ni de diálogos)
  useEffect(() => {
    if (!active || (!selectedNotchId && !selectedDrillId)) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      if (isTyping(e.target)) return
      if (e.target instanceof Element && e.target.closest('[role="dialog"]')) return
      e.preventDefault()
      if (selectedNotchId) api.getState().removeNotch(selectedNotchId)
      else if (selectedDrillId) api.getState().removeDrill(selectedDrillId)
      setSelectedNotchId(null)
      setSelectedDrillId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, api, selectedNotchId, selectedDrillId])
  useEffect(() => {
    setSelectedId(null)
    setSelectedNotchId(null)
    setSelectedDrillId(null)
    setGroupIds([])
  }, [activePieceId])
  // Un notch y un drill no se seleccionan a la vez
  const selectNotch = (id: string | null) => {
    setSelectedNotchId(id)
    if (id) setSelectedDrillId(null)
  }
  const selectDrill = (id: string | null) => {
    setSelectedDrillId(id)
    if (id) setSelectedNotchId(null)
  }

  const allPaths = [...paths, ...(contourPoints.length > 1 ? [contourPoints] : [])]
  const totalPts = allPaths.reduce((a, p) => a + p.length, 0)

  /** Cambia el trazo activo y guarda la instantánea para deshacer. */
  function edit(next: ContourPoint[]) {
    api.getState().setContourPoints(next)
    api.getState().pushHistory()
  }
  const current = () => api.getState().contourPoints

  const updatePoint = (id: string, x: number, y: number) => edit(current().map((p) => (p.id === id ? { ...p, x, y } : p)))
  /** «Nuevo punto» entra en el tramo más cercano; tras «Nuevo trazo» cada clic es un vértice nuevo al final. */
  const addPoint = (x: number, y: number) => {
    const id = Date.now().toString()
    if (api.getState().drawingPath) edit([...current(), { id, x, y, type: 'line' }])
    else edit(insertPointOnContour(current(), x, y, id))
  }
  const toggleSegmentType = (id: string) =>
    edit(current().map((p) => (p.id === id ? { ...p, type: p.type === 'line' ? 'bezier' : 'line' } : p)))
  function deletePoint(id: string) {
    edit(current().filter((p) => p.id !== id))
    if (selectedId === id) setSelectedId(null)
  }
  function handleAddNewPath() {
    if (current().length < 2) return
    api.getState().addNewPath()
    setSelectedId(null)
  }

  function onExported(label: string) {
    setExportedFormat(label)
    api.getState().setExported(true)
    setShowSuccess(true)
  }

  const setZoom = (z: number) => api.getState().setZoom(z)
  const rot = (r: number) => api.getState().setImageRotation(r)

  return (
    <div className="vz-step">
      <div className="vz-bar glass">
        <span className="vz-pill">{t('pathsCount', allPaths.length, totalPts)}</span>
        <ExpandButton
          className="btn btn--ghost"
          icon={<Icon name="path" inline />}
          label={t('newPath')}
          onClick={handleAddNewPath}
          disabled={contourPoints.length < 2}
          title={t('newPathTitle')}
        />
        <span className="vz-spacer" />
        <Button variant="ghost" onClick={() => setCenterTrigger((c) => c + 1)} title={t('fitTitle')}>
          <Icon name="fit" inline />
          {t('fit')}
        </Button>
        <span className="vz-sep" />
        <button type="button" className="vz-ib" title={t('zoomOut')} aria-label={t('zoomOut')} onClick={() => setZoom(Math.max(0.1, zoom * 0.8))}>
          <Icon name="zout" />
        </button>
        <span className="vz-pill">{Math.round(zoom * 100)}%</span>
        <button type="button" className="vz-ib" title={t('zoomIn')} aria-label={t('zoomIn')} onClick={() => setZoom(Math.min(10, zoom * 1.2))}>
          <Icon name="zin" />
        </button>
        <button type="button" className="vz-ib vz-ib--txt" title={t('oneToOne')} onClick={() => setZoom(1)}>
          1:1
        </button>
        <span className="vz-sep" />
        <button
          type="button"
          className="vz-ib"
          title={t('rotateLeft')}
          aria-label={t('rotateLeft')}
          onClick={() => rot((((imageRotation - 90) % 360) + 360) % 360)}
        >
          <Icon name="rotl" />
        </button>
        <button type="button" className="vz-ib" title={t('rotateRight')} aria-label={t('rotateRight')} onClick={() => rot((imageRotation + 90) % 360)}>
          <Icon name="rotr" />
        </button>
        {imageRotation !== 0 && <span className="vz-pill">{imageRotation}°</span>}
        <Button onClick={() => setShowExport(true)}>
          <Icon name="export" inline />
          {t('exportBtn')}
        </Button>
      </div>

      <PieceBar />

      <div className="vz-ed">
        <Toolbar />
        <EditorCanvas
          selectedId={selectedId}
          onSelect={setSelectedId}
          groupIds={groupIds}
          onGroupChange={setGroupIds}
          selectedNotchId={selectedNotchId}
          onSelectNotch={selectNotch}
          selectedDrillId={selectedDrillId}
          onSelectDrill={selectDrill}
          onPointMove={updatePoint}
          onAddPoint={addPoint}
          onDeletePoint={deletePoint}
          onToggleSegmentType={toggleSegmentType}
          centerTrigger={centerTrigger}
        />
      </div>

      <StatusBar />

      {paths.length > 0 && (
        <div className="vz-paths glass">
          <span className="vz-muted vz-small">{t('savedPaths')}</span>
          {paths.map((path, i) => (
            <span key={i} className="vz-path-chip">
              <span className="vz-accent">{t('pathN', i + 1)}</span>
              <span className="vz-muted">({path.length} pts)</span>
              <button type="button" title={t('deletePath')} aria-label={`${t('deletePath')} ${i + 1}`} onClick={() => api.getState().removePathAt(i)}>
                ✕
              </button>
            </span>
          ))}
          <span className="vz-muted vz-small">{t('activePath', contourPoints.length)}</span>
        </div>
      )}

      <ExportDialog open={showExport} onClose={() => setShowExport(false)} onDone={onExported} />

      <Dialog open={showSuccess} onClose={() => setShowSuccess(false)} title={t('successTitle')}>
        <div className="vz-success">
          <div className="vz-success__check" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="vz-muted">
            {t('successA')}
            <strong className="vz-accent">{exportedFormat}</strong>
            {t('successB')}
          </p>
          <div className="vz-dialog-row">
            <Button onClick={() => setShowSuccess(false)}>{t('keepEditing')}</Button>
            <Button
              variant="ghost"
              onClick={() => {
                setShowSuccess(false)
                setConfirmStart(true)
              }}
            >
              <Icon name="home" inline />
              {t('goStart')}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* M18: "Ir al inicio" pide confirmación */}
      <Dialog open={confirmStart} onClose={() => setConfirmStart(false)} title={t('goStart')}>
        <p className="vz-muted">{t('confirmNew')}</p>
        <div className="vz-dialog-row">
          <Button variant="ghost" onClick={() => setConfirmStart(false)}>
            {t('cancel')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmStart(false)
              api.getState().reset()
            }}
          >
            {t('accept')}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
