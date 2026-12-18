// Última versión de DXF elegida, guardada en el navegador.
import { DEFAULT_DXF_VERSION, isDxfVersion, type DxfVersion } from './dxfDocument'

const KEY = 'vz.dxfVersion'

export function loadDxfVersion(): DxfVersion {
  try {
    const stored = localStorage.getItem(KEY)
    return isDxfVersion(stored) ? stored : DEFAULT_DXF_VERSION
  } catch {
    return DEFAULT_DXF_VERSION
  }
}

export function saveDxfVersion(version: DxfVersion): void {
  try {
    localStorage.setItem(KEY, version)
  } catch {
    // sin almacenamiento disponible: la elección vale solo para esta sesión
  }
}
