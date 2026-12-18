// Documento neutro de la exportación DXF: polilíneas en mm con su capa, y las versiones del formato.
import type { ImagePoint } from '../types'

export type DxfVersion = 'R12' | '2000' | '2004' | '2007' | '2010' | '2013' | '2018'

export const DXF_VERSIONS: readonly DxfVersion[] = ['R12', '2000', '2004', '2007', '2010', '2013', '2018']

export const DEFAULT_DXF_VERSION: DxfVersion = 'R12'

/** Valor de `$ACADVER` de cada versión. */
export const ACADVER: Record<DxfVersion, string> = {
  R12: 'AC1009',
  '2000': 'AC1015',
  '2004': 'AC1018',
  '2007': 'AC1021',
  '2010': 'AC1024',
  '2013': 'AC1027',
  '2018': 'AC1032',
}

export const isDxfVersion = (v: unknown): v is DxfVersion => DXF_VERSIONS.includes(v as DxfVersion)

export interface DxfPolyline {
  layer: string
  /** Ya en mm. */
  points: ImagePoint[]
  closed: boolean
}

export interface DxfDocument {
  polylines: DxfPolyline[]
}
