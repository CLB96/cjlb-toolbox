import { useEffect, useMemo, useState } from 'react'
import { useVectorizr, useVectorizrApi } from '../../VectorizrStoreProvider'
import { loadImageFromBlob } from '../../logic/imageNormalize'
import { defaultCorners, estimateRectangle, lengthDiffPercent } from '../../logic/perspective'
import { rectifyPhoto, rectifyPreview } from '../../logic/perspectiveImage'
import type { ImagePoint } from '../../types'

export interface PerspectivePreview {
  src: string
  width: number
  height: number
}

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

  // Foto nueva (subida, enderezada o restaurada): las esquinas vuelven a su sitio
  useEffect(() => {
    setCorners(defaultCorners(width, height))
    setShowAfter(false)
    setChecking(false)
    setCheckPts([])
  }, [image, width, height])

  useEffect(() => {
    if (!open) {
      setShowAfter(false)
      setChecking(false)
      setCheckPts([])
    }
  }, [open])

  const estimate = useMemo(() => (width > 0 && height > 0 ? estimateRectangle(corners, width, height) : null), [corners, width, height])

  useEffect(() => {
    if (!open || !showAfter || !image || !estimate) {
      setPreview(null)
      return
    }
    const id = setTimeout(() => {
      try {
        setPreview(rectifyPreview(image.image, width, height, corners, estimate.ratio, grid))
      } catch {
        setPreview(null)
      }
    }, 30)
    return () => clearTimeout(id)
  }, [open, showAfter, grid, corners, estimate, image, width, height])

  const moveCorner = (i: number, p: ImagePoint) => {
    setApplied(false)
    setCorners((c) => c.map((q, k) => (k === i ? { x: Math.min(width, Math.max(0, p.x)), y: Math.min(height, Math.max(0, p.y)) } : q)))
  }

  async function apply() {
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
  }
}
