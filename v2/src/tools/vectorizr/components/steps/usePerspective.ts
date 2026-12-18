import { useEffect, useMemo, useState } from 'react'
import { useVectorizr, useVectorizrApi } from '../../VectorizrStoreProvider'
import { loadImageFromBlob } from '../../logic/imageNormalize'
import { defaultCorners, estimateRectangle, lengthDiffPercent } from '../../logic/perspective'
import { rectifyPhoto, rectifyPreview, rectifyWithPlan } from '../../logic/perspectiveImage'
import { planFromRulers, scaleAfter, type Ruler } from '../../logic/rulerRectify'
import { PAPER_SIZES, planFromSheet } from '../../logic/sheetRectify'
import { unitToMm } from '../../logic/scale'
import type { ImagePoint, ScaleUnit } from '../../types'

export interface PerspectivePreview {
  src: string
  width: number
  height: number
}

export type PerspMode = 'rect' | 'rulers' | 'sheet'
export type SheetSize = 'letter' | 'a4' | 'other'

/** Estado de «Corregir perspectiva» en el paso 2: esquinas, estimación, vista previa, aplicar/quitar y comprobación. */
export function usePerspective(open: boolean) {
  const api = useVectorizrApi()
  const image = useVectorizr((s) => s.image)
  const width = useVectorizr((s) => s.imageWidth)
  const height = useVectorizr((s) => s.imageHeight)
  const original = useVectorizr((s) => s.original)
  const hasWork = useVectorizr(
    (s) => s.scaleRef !== null || s.contourPoints.length > 0 || s.paths.length > 0 || s.pieces.some((p) => p.contourPoints.length > 0 || p.paths.length > 0),
  )

  const [corners, setCorners] = useState<ImagePoint[]>(() => defaultCorners(width, height))
  const [showAfter, setShowAfter] = useState(false)
  const [grid, setGrid] = useState(true)
  const [preview, setPreview] = useState<PerspectivePreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [applied, setApplied] = useState(false)
  const [checking, setChecking] = useState(false)
  const [checkPts, setCheckPts] = useState<ImagePoint[]>([])
  const [mode, setModeState] = useState<PerspMode>('rect')
  const [rulerPts, setRulerPts] = useState<ImagePoint[]>([])
  const [rulerValue, setRulerValue] = useState('15')
  const [rulerUnit, setRulerUnit] = useState<ScaleUnit>('cm')
  const [sheetSize, setSheetSize] = useState<SheetSize>('letter')
  const [sheetW, setSheetW] = useState('200')
  const [sheetH, setSheetH] = useState('300')
  const [sheetTurned, setSheetTurned] = useState(false)

  // Foto nueva (subida, enderezada o restaurada): las esquinas vuelven a su sitio
  useEffect(() => {
    setCorners(defaultCorners(width, height))
    setShowAfter(false)
    setChecking(false)
    setCheckPts([])
    setRulerPts([])
  }, [image, width, height])

  useEffect(() => {
    if (!open) {
      setShowAfter(false)
      setChecking(false)
      setCheckPts([])
      setRulerPts([])
    }
  }, [open])

  const estimate = useMemo(() => (width > 0 && height > 0 ? estimateRectangle(corners, width, height) : null), [corners, width, height])

  const sheet = useMemo(() => {
    if (mode !== 'sheet' || width <= 0 || height <= 0) return null
    const paper = sheetSize === 'other' ? { w: parseFloat(sheetW), h: parseFloat(sheetH) } : PAPER_SIZES[sheetSize]
    return planFromSheet(corners, paper.w, paper.h, width, height, sheetTurned)
  }, [mode, corners, sheetSize, sheetW, sheetH, sheetTurned, width, height])
  const previewRatio = sheet ? sheet.plan.rect.w / sheet.plan.rect.h : (estimate?.ratio ?? null)

  useEffect(() => {
    if (!open || !showAfter || !image || previewRatio === null) {
      setPreview(null)
      return
    }
    const id = setTimeout(() => {
      try {
        setPreview(rectifyPreview(image.image, width, height, corners, previewRatio, grid))
      } catch {
        setPreview(null)
      }
    }, 30)
    return () => clearTimeout(id)
  }, [open, showAfter, grid, corners, previewRatio, image, width, height])

  const moveCorner = (i: number, p: ImagePoint) => {
    setApplied(false)
    setCorners((c) => c.map((q, k) => (k === i ? { x: Math.min(width, Math.max(0, p.x)), y: Math.min(height, Math.max(0, p.y)) } : q)))
  }

  const rulers = useMemo((): [Ruler, Ruler] | null => {
    const value = parseFloat(rulerValue)
    if (rulerPts.length < 4 || !(value > 0)) return null
    const mm = unitToMm(value, rulerUnit)
    return [{ a: rulerPts[0]!, b: rulerPts[1]!, mm }, { a: rulerPts[2]!, b: rulerPts[3]!, mm }]
  }, [rulerPts, rulerValue, rulerUnit])
  const rulerPlan = useMemo(() => (rulers && width > 0 && height > 0 ? planFromRulers(rulers[0], rulers[1], width, height) : null), [rulers, width, height])

  /** Endereza con las dos reglas, deja la escala ya calibrada y pasa al paso 3. */
  async function applyRulers() {
    if (!image || !rulers || !rulerPlan || busy) return
    setBusy(true)
    setFailed(false)
    try {
      await new Promise((r) => setTimeout(r, 30))
      const out = await rectifyWithPlan(image.image, width, height, rulerPlan)
      const scale = scaleAfter(rulerPlan, rulers[0], rulers[1])
      const state = api.getState()
      state.applyPerspective({ blob: out.blob, image: out.image }, out.width, out.height, original ?? { blob: image.blob, width, height })
      state.setScaleRef({ p1: scale.p1, p2: scale.p2, realValue: parseFloat(rulerValue), unit: rulerUnit }, scale.factor)
      state.setStep(3)
      setApplied(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  /** Endereza con la hoja, deja la escala ya calibrada y pasa al paso 3. */
  async function applySheet() {
    if (!image || !sheet || busy) return
    setBusy(true)
    setFailed(false)
    try {
      await new Promise((r) => setTimeout(r, 30))
      const out = await rectifyWithPlan(image.image, width, height, sheet.plan)
      const state = api.getState()
      state.applyPerspective({ blob: out.blob, image: out.image }, out.width, out.height, original ?? { blob: image.blob, width, height })
      state.setScaleRef({ p1: sheet.p1, p2: sheet.p2, realValue: sheet.realMm, unit: 'mm' }, sheet.factor)
      state.setStep(3)
      setApplied(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  async function apply() {
    if (mode === 'rulers') return applyRulers()
    if (mode === 'sheet') return applySheet()
    if (!image || !estimate || busy) return
    setBusy(true)
    setFailed(false)
    try {
      await new Promise((r) => setTimeout(r, 30)) // deja pintar «Corrigiendo…» antes del cálculo
      const out = await rectifyPhoto(image.image, width, height, corners, estimate.ratio)
      api.getState().applyPerspective({ blob: out.blob, image: out.image }, out.width, out.height, original ?? { blob: image.blob, width, height })
      setApplied(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!original || busy) return
    setBusy(true)
    setFailed(false)
    try {
      const img = await loadImageFromBlob(original.blob)
      api.getState().removePerspective({ blob: original.blob, image: img }, original.width, original.height)
      setApplied(false)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const setMode = (m: PerspMode) => {
    setModeState(m)
    setShowAfter(false)
    setChecking(false)
    setCheckPts([])
    setRulerPts([])
  }
  const addRulerPoint = (p: ImagePoint) => setRulerPts((pts) => (pts.length >= 4 ? [p] : [...pts, p]))
  const addCheckPoint = (p: ImagePoint) => setCheckPts((pts) => (pts.length >= 4 ? [p] : [...pts, p]))
  const checkDiff = checkPts.length === 4 ? lengthDiffPercent([checkPts[0]!, checkPts[1]!], [checkPts[2]!, checkPts[3]!]) : null

  return {
    corners,
    moveCorner,
    estimate,
    showAfter,
    setShowAfter,
    grid,
    setGrid,
    preview,
    busy,
    failed,
    applied,
    canRemove: original !== null,
    hasWork,
    apply,
    remove,
    checking,
    startCheck: () => {
      setCheckPts([])
      setChecking((v) => !v)
      setShowAfter(false)
    },
    checkPts,
    addCheckPoint,
    checkDiff,
    mode,
    setMode,
    rulerPts,
    addRulerPoint,
    clearRulerPts: () => setRulerPts([]),
    rulerValue,
    setRulerValue,
    rulerUnit,
    setRulerUnit,
    rulerPlan,
    sheet,
    sheetSize,
    setSheetSize,
    sheetW,
    setSheetW,
    sheetH,
    setSheetH,
    turnSheet: () => setSheetTurned((v) => !v),
    /** Ya están las dos reglas marcadas y con largo, pero no se puede calcular (casi a la misma altura). */
    rulerRowsClose: rulers !== null && rulerPlan === null,
  }
}
