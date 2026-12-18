// Exportar piezas: todo en un archivo (como antes) o un archivo por pieza con su nombre.
import type { ContourPoint, Piece } from '../types'
import { DEFAULT_DXF_VERSION, type DxfVersion } from './dxfDocument'
import { buildDxfDocument } from './dxfPlan'
import { downloadDxfDocument } from './exportDxf'
import { downloadPdf } from './exportPdf'
import { downloadSvg } from './exportSvg'
import { notchPolylines } from './notchExport'
import { pieceLabel, uniqueFileNames } from './pieces'

export type ExportFormat = 'DXF' | 'SVG' | 'PDF'

export interface ExportOptions {
  /** Notches y drills: capa NOTCHES en el DXF (con el V cortado en el contorno) y grupo notches en el SVG. */
  withNotches: boolean
  dxfVersion: DxfVersion
  /** Tolerancia de corte ± en mm (solo DXF); null = sin tolerancia. */
  tolerance: number | null
}

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = { withNotches: false, dxfVersion: DEFAULT_DXF_VERSION, tolerance: null }

export const EXPORT_FILENAMES: Record<ExportFormat, string> = {
  DXF: 'vectorizr.dxf',
  SVG: 'vectorizr.svg',
  PDF: 'vectorizr.pdf',
}

/** Argumentos de los exportadores para todo en un archivo. Con una pieza son los de siempre. */
export function allInOneArgs(pieces: Piece[]): { active: ContourPoint[]; extra: ContourPoint[][] } {
  const [first, ...rest] = pieces
  if (!first) return { active: [], extra: [] }
  const extra = [...first.paths, ...rest.flatMap((p) => [...p.paths, ...(p.contourPoints.length > 1 ? [p.contourPoints] : [])])]
  return { active: first.contourPoints, extra }
}

/** El PDF no tiene capas: la opción de notches solo cuenta para DXF y SVG. */
export async function exportAllInOne(format: ExportFormat, pieces: Piece[], scaleFactor: number, opts: ExportOptions = DEFAULT_EXPORT_OPTIONS): Promise<void> {
  const { active, extra } = allInOneArgs(pieces)
  const filename = EXPORT_FILENAMES[format]
  const marks = opts.withNotches ? pieces.flatMap((p) => notchPolylines(p, scaleFactor)) : []
  if (format === 'DXF') downloadDxfDocument(buildDxfDocument(pieces, scaleFactor, opts), opts.dxfVersion, filename)
  else if (format === 'SVG') downloadSvg(active, scaleFactor, extra, filename, marks)
  else await downloadPdf(active, scaleFactor, extra, filename)
}

/** Un archivo por pieza, con el nombre de la pieza. Se detiene en el primer fallo. */
export async function exportIndividual(format: ExportFormat, pieces: Piece[], scaleFactor: number, opts: ExportOptions = DEFAULT_EXPORT_OPTIONS): Promise<void> {
  const ext = format.toLowerCase() as 'dxf' | 'svg' | 'pdf'
  const names = uniqueFileNames(pieces.map((p, i) => pieceLabel(p, i)), ext)
  for (const [i, piece] of pieces.entries()) {
    const marks = opts.withNotches ? notchPolylines(piece, scaleFactor) : []
    if (format === 'DXF') downloadDxfDocument(buildDxfDocument([piece], scaleFactor, opts), opts.dxfVersion, names[i])
    else if (format === 'SVG') downloadSvg(piece.contourPoints, scaleFactor, piece.paths, names[i], marks)
    else await downloadPdf(piece.contourPoints, scaleFactor, piece.paths, names[i])
  }
}
