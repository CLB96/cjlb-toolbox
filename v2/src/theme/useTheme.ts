import { useSyncExternalStore } from 'react'
import { PALETTES, type PaletteId } from './palettes'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'
type Snapshot = { mode: ThemeMode; resolved: ResolvedTheme; palette: PaletteId }

const STORAGE_KEY = 'cjlb.theme'
const PALETTE_KEY = 'cjlb.palette'
const DARK_QUERY = '(prefers-color-scheme: dark)'

const listeners = new Set<() => void>()
let mode: ThemeMode | null = null
let palette: PaletteId | null = null
let snapshot: Snapshot | null = null
let systemBound = false

function isMode(v: unknown): v is ThemeMode {
  return v === 'light' || v === 'dark' || v === 'system'
}

function readStored(): ThemeMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (isMode(v)) return v
  } catch {
    // almacenamiento bloqueado: se usa el valor por defecto (sistema)
  }
  return 'system'
}

function isPalette(v: unknown): v is PaletteId {
  return PALETTES.some((p) => p.id === v)
}

function currentPalette(): PaletteId {
  if (palette !== null) return palette
  palette = 'nebulosa'
  try {
    const v = localStorage.getItem(PALETTE_KEY)
    if (isPalette(v)) palette = v
  } catch {
    // almacenamiento bloqueado: paquete por defecto
  }
  return palette
}

/** Nebulosa no lleva data-palette: así la app sin paquete elegido queda como siempre. */
function apply(s: Snapshot) {
  const root = document.documentElement
  root.dataset.theme = s.resolved
  if (s.palette === 'nebulosa') delete root.dataset.palette
  else root.dataset.palette = s.palette
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

function resolve(m: ThemeMode): ResolvedTheme {
  if (m === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return m
}

function currentMode(): ThemeMode {
  if (mode === null) mode = readStored()
  return mode
}

function emit() {
  snapshot = null
  getSnapshot()
  listeners.forEach((l) => l())
}

function bindSystem() {
  if (systemBound || typeof window.matchMedia !== 'function') return
  systemBound = true
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    if (currentMode() === 'system') emit()
  })
}

function getSnapshot(): Snapshot {
  const m = currentMode()
  const resolved = resolve(m)
  const p = currentPalette()
  if (!snapshot || snapshot.mode !== m || snapshot.resolved !== resolved || snapshot.palette !== p) {
    snapshot = { mode: m, resolved, palette: p }
  }
  apply(snapshot)
  return snapshot
}

function subscribe(cb: () => void) {
  bindSystem()
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function setMode(next: ThemeMode) {
  mode = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // sin persistencia: el tema sigue aplicándose en esta sesión
  }
  emit()
}

function setPalette(next: PaletteId) {
  palette = next
  try {
    localStorage.setItem(PALETTE_KEY, next)
  } catch {
    // sin persistencia: el paquete sigue aplicándose en esta sesión
  }
  emit()
}

type ThemeApi = Snapshot & { setMode: (m: ThemeMode) => void; setPalette: (p: PaletteId) => void }

export function useTheme(): ThemeApi {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return { ...snap, setMode, setPalette }
}

/** Solo para tests: reinicia el estado del módulo. */
export function __resetThemeForTests() {
  mode = null
  palette = null
  snapshot = null
}
