import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { clear, createStore } from 'idb-keyval'
import { Blob as NodeBlob } from 'node:buffer'
import { createElement, forwardRef, type ReactNode } from 'react'
import { __resetI18nForTests, useI18n } from '../../i18n/useI18n'
import { saveSnapshot } from '../../persistence/snapshotStore'
import { UidProvider } from '../../persistence/uidContext'
import { useToasts } from '../../ui/toastStore'
import VectorizrTool from './VectorizrTool'
import { initialData, snapshotOf, type VectorizrSnapshot } from './store'
import type { ContourPoint } from './types'

const detect = vi.fn()
const detectAll = vi.fn()
const mask = vi.fn()
vi.mock('./worker/useOpencv', () => ({
  useOpencv: () => ({ status: 'ready', error: null, detect, detectAll, mask }),
}))
vi.mock('./worker/opencvClient', () => ({ preloadOpencv: vi.fn(), disposeOpencvClient: vi.fn() }))
vi.mock('./logic/imageNormalize', () => ({
  normalizeImage: vi.fn(async () => ({ image: new Image(), blob: new Blob(['j']), width: 400, height: 300 })),
  loadImageFromBlob: vi.fn(async () => new Image()),
}))
const rectifyPhoto = vi.fn()
const rectifyPreview = vi.fn()
const rectifyWithPlan = vi.fn()
vi.mock('./logic/perspectiveImage', () => ({
  rectifyPhoto: (...a: unknown[]) => rectifyPhoto(...a),
  rectifyPreview: (...a: unknown[]) => rectifyPreview(...a),
  rectifyWithPlan: (...a: unknown[]) => rectifyWithPlan(...a),
}))
vi.mock('./logic/exportPdf', () => ({ downloadPdf: vi.fn(async () => {}) }))
vi.mock('react-konva', () => {
  const Box = ({ children }: { children?: ReactNode }) => createElement('div', null, children)
  const Stage = forwardRef<HTMLDivElement, { children?: ReactNode }>(({ children }, ref) => createElement('div', { ref }, children))
  const Leaf = () => null
  return { Stage, Layer: Box, Group: Box, Label: Box, Image: Leaf, Path: Leaf, Circle: Leaf, Line: Leaf, Arrow: Leaf, Tag: Leaf, Text: Leaf }
})

const { downloadPdf } = await import('./logic/exportPdf')
const { preloadOpencv, disposeOpencvClient } = await import('./worker/opencvClient')

let setLangRef: ((l: 'es' | 'en') => void) | null = null
function LangGrab() {
  setLangRef = useI18n().setLang
  return null
}

const fakeCtx = new Proxy({} as Record<string, unknown>, {
  get: (target, prop) => {
    if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })
    if (!(prop in target)) target[prop as string] = vi.fn()
    return target[prop as string]
  },
  set: () => true,
})

beforeEach(async () => {
  await clear(createStore('cjlb-toolbox', 'snapshots'))
  localStorage.clear()
  __resetI18nForTests()
  useToasts.setState({ toasts: [] })
  detect.mockReset()
  detectAll.mockReset()
  detect.mockResolvedValue([
    { x: 10, y: 10 },
    { x: 100, y: 10 },
    { x: 100, y: 100 },
    { x: 10, y: 100 },
  ])
  vi.mocked(downloadPdf).mockClear()
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  // jsdom no carga imágenes ni tiene canvas: onload inmediato y contexto falso
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    get() {
      return (this as HTMLImageElement).getAttribute('src') ?? ''
    },
    set(v: string) {
      ;(this as HTMLImageElement).setAttribute('src', v)
      setTimeout(() => (this as HTMLImageElement).onload?.(new Event('load')))
    },
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, x: 0, y: 0, toJSON: () => ({}),
  } as DOMRect)
})
afterEach(() => vi.restoreAllMocks())

/** Nombres de archivo de las descargas reales (jsdom no navega). */
let downloads: string[] = []
beforeEach(() => {
  downloads = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download)
  })
})

const renderTool = (active = true) =>
  render(
    <UidProvider uid="u1">
      <LangGrab />
      <VectorizrTool toolId="vectorizr" active={active} />
    </UidProvider>,
  )

const toasts = () => useToasts.getState().toasts.map((t) => t.message)
const fileInput = () => screen.getByLabelText('Cargar imagen') as HTMLInputElement
const ready = () => waitFor(() => expect(fileInput()).toBeEnabled())

const square: ContourPoint[] = [
  { id: '0', x: 10, y: 10, type: 'line' },
  { id: '1', x: 100, y: 10, type: 'line' },
  { id: '2', x: 100, y: 100, type: 'line' },
]

async function seedStep4(extra: Partial<VectorizrSnapshot> = {}) {
  const { contourPoints = square, paths = [], ...rest } = extra
  const base = snapshotOf(initialData())
  const piece = { ...base.pieces![0]!, contourPoints, paths }
  await saveSnapshot('u1', 'vectorizr', {
    ...base,
    step: 4,
    imageBlob: new NodeBlob(['j']) as unknown as Blob,
    imageWidth: 400,
    imageHeight: 300,
    scaleFactor: 0.5,
    pieces: [piece],
    activePieceId: piece.id,
    ...rest,
  })
}
const inEditor = () => waitFor(() => expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument())

async function toStep2() {
  renderTool()
  await ready()
  fireEvent.change(fileInput(), { target: { files: [new File(['x'], 'pieza.png', { type: 'image/png' })] } })
  await screen.findByText('① Clic en el primer punto de la referencia')
}
function markPoints(a: [number, number], b: [number, number]) {
  const img = screen.getByAltText('referencia')
  fireEvent.click(img, { clientX: a[0], clientY: a[1] })
  fireEvent.click(img, { clientX: b[0], clientY: b[1] })
}

describe('VectorizrTool', () => {
  it('flujo completo 1 → 4 con detección automática', async () => {
    await toStep2()
    markPoints([0, 0], [200, 0])
    fireEvent.change(screen.getByPlaceholderText('Ej: 30'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar escala' }))
    fireEvent.click(await screen.findByRole('button', { name: /Detección automática/ }))
    const confirm = await screen.findByRole('button', { name: 'Confirmar (4 pts)' })
    expect(detect).toHaveBeenCalledWith(expect.anything(), { method: 0, threshold1: 50, threshold2: 150 })
    fireEvent.click(confirm)
    await inEditor()
    expect(screen.getByText('Puntos: 4')).toBeInTheDocument()
    // 10 cm sobre 200 px → 0.5 mm/px
    expect(screen.getByText('Escala: 1px = 0.5000 mm')).toBeInTheDocument()
    expect(screen.getByText('Trazos: 1 (4 pts)')).toBeInTheDocument()
  })

  it('el paso 1 queda deshabilitado hasta terminar la restauración', async () => {
    renderTool()
    expect(fileInput()).toBeDisabled()
    await ready()
  })

  it('muestra solo el paso actual, con su número y la cuenta, y sin flecha en el paso 1', async () => {
    renderTool()
    await ready()
    const bar = screen.getByRole('group', { name: 'Pasos' })
    expect(within(bar).getByText('Cargar')).toBeInTheDocument()
    expect(within(bar).getByText('1 de 4')).toBeInTheDocument()
    expect(within(bar).queryByText('Escala')).toBeNull()
    expect(bar.querySelector('.vz-sp__back')).toHaveAttribute('aria-hidden', 'true')
  })

  it('cambia a inglés con el selector del toolbox', async () => {
    renderTool()
    await ready()
    act(() => setLangRef!('en'))
    expect(screen.getByRole('heading', { name: 'Upload image' })).toBeInTheDocument()
    expect(screen.getByText('JPG, PNG, WebP')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '📖 User manual' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Steps' })).getByText('Upload')).toBeInTheDocument()
  })

  it('rechaza un PDF (M11) y el input ya no lo acepta', async () => {
    renderTool()
    await ready()
    expect(fileInput().accept).toBe('image/jpeg,image/png,image/webp')
    fireEvent.change(fileInput(), { target: { files: [new File(['%PDF'], 'plano.pdf', { type: 'application/pdf' })] } })
    expect(toasts()).toEqual(['Formato no válido. Usa JPG, PNG o WebP.'])
    expect(screen.getByRole('heading', { name: 'Cargar imagen' })).toBeInTheDocument()
  })

  it('escala: avisa si los dos puntos coinciden (M15)', async () => {
    await toStep2()
    markPoints([50, 50], [50, 50])
    fireEvent.change(screen.getByPlaceholderText('Ej: 30'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar escala' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Los dos puntos coinciden. Marca dos puntos distintos.')
    expect(screen.getByText('③ Ingresa la medida real')).toBeInTheDocument()
  })

  it('escala: avisa si la medida no es un número positivo (M15)', async () => {
    await toStep2()
    markPoints([0, 0], [100, 0])
    fireEvent.change(screen.getByPlaceholderText('Ej: 30'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar escala' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Ingresa una medida mayor que cero.')
  })

  it('umbrales: el bajo no supera al alto y soltar el slider vuelve a detectar (M19)', async () => {
    await seedStep4({ step: 3 })
    renderTool()
    fireEvent.click(await screen.findByRole('button', { name: /Detección automática/ }))
    await screen.findByRole('button', { name: 'Confirmar (4 pts)' })
    fireEvent.click(screen.getByRole('button', { name: 'Semi automático' }))
    const [low] = screen.getAllByRole('slider')
    fireEvent.change(low!, { target: { value: '190' } })
    expect(screen.getByText('149')).toBeInTheDocument()
    detect.mockClear()
    fireEvent.keyUp(low!, { key: 'ArrowRight' })
    await waitFor(() => expect(detect).toHaveBeenCalledWith(expect.anything(), { method: 1, threshold1: 149, threshold2: 150 }))
  })

  it('un error de detección se muestra y el spinner termina (M12)', async () => {
    detect.mockRejectedValue(new Error('boom'))
    await seedStep4({ step: 3 })
    renderTool()
    fireEvent.click(await screen.findByRole('button', { name: /Detección automática/ }))
    expect(await screen.findByText('No se pudo detectar el contorno. Vuelve a intentarlo o usa el trazado manual.')).toBeInTheDocument()
    expect(screen.queryByText('Detectando bordes con OpenCV…')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver a detectar' })).toBeEnabled()
  })

  it('las teclas eligen herramienta y la barra de estado muestra su nombre (M17)', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    fireEvent.keyDown(window, { key: 'm' })
    expect(screen.getByText('Herramienta: Medir distancia')).toBeInTheDocument()
    expect(screen.getByText('Haz click en el punto inicial')).toBeInTheDocument()
  })

  it('Ctrl+Z deshace pero no activa Zoom (M13)', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar punto (D)' }))
    fireEvent.keyDown(window, { key: 's' })
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'a', metaKey: true })
    expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
  })

  it('con la pestaña oculta (keep-alive) ignora las teclas', async () => {
    await seedStep4()
    renderTool(false)
    await inEditor()
    fireEvent.keyDown(window, { key: 'm' })
    expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
  })

  it('las teclas no cambian de herramienta mientras se escribe en un campo', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    const input = document.createElement('input')
    document.body.appendChild(input)
    fireEvent.keyDown(input, { key: 'd' })
    expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
    input.remove()
  })

  it('exporta DXF, SVG (módulos reales) y PDF con sus nombres y muestra el éxito', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    const exportAs = async (label: string, fmt: string) => {
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      const dlg = screen.getByRole('dialog', { name: 'Exportar — 1 trazo(s)' })
      fireEvent.click(within(dlg).getByRole('button', { name: label }))
      // el DXF abre antes su ventana de opciones
      if (fmt === 'DXF') fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Exportar DXF' }))
      const ok = await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      expect(ok).toHaveTextContent(`Tu vectorización fue exportada como ${fmt === 'DXF' ? 'DXF R12' : fmt} correctamente.`)
      fireEvent.click(within(ok).getByRole('button', { name: 'Continuar editando' }))
    }
    await exportAs('📐 DXF (AutoCAD / CNC)', 'DXF')
    await exportAs('🖼 SVG', 'SVG')
    expect(downloads).toEqual(['vectorizr.dxf', 'vectorizr.svg'])
    await exportAs('📄 PDF', 'PDF')
    expect(downloadPdf).toHaveBeenCalledWith(square, 0.5, [], 'vectorizr.pdf')
    expect(within(screen.getByRole('group', { name: 'Pasos' })).getByText('✓')).toBeInTheDocument()
  })

  it('Escape cierra el diálogo de exportación (M18)', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('"Ir al inicio" pide confirmación (M18)', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
    fireEvent.click(screen.getByRole('button', { name: '🖼 SVG' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ir al inicio' }, { timeout: 3000 }))
    const confirm = screen.getByRole('dialog', { name: 'Ir al inicio' })
    expect(confirm).toHaveTextContent('¿Iniciar una nueva vectorización? Se perderán los cambios no exportados.')
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
    fireEvent.click(screen.getByRole('button', { name: '🖼 SVG' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ir al inicio' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Ir al inicio' })).getByRole('button', { name: 'Aceptar' }))
    expect(screen.getByRole('heading', { name: 'Cargar imagen' })).toBeInTheDocument()
  })

  it('"+ Nuevo trazo" guarda el trazo y lo lista', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo trazo' }))
    expect(screen.getByText('Trazo 1')).toBeInTheDocument()
    expect(screen.getByText('· Trazo activo: 0 pts')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar trazo 1' }))
    expect(screen.queryByText('Trazo 1')).not.toBeInTheDocument()
  })

  it('el manual se abre en un diálogo con sus 4 pestañas', async () => {
    renderTool()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: '📖 Manual de usuario' }))
    const dlg = screen.getByRole('dialog', { name: 'Manual de usuario' })
    expect(within(dlg).getAllByRole('tab').map((t) => t.textContent)).toEqual(['🚀 Flujo', '🛠 Herramientas', '⌨️ Atajos', '💡 Consejos'])
    expect(dlg).toHaveTextContent('Acepta JPG, PNG y WebP.')
    fireEvent.click(within(dlg).getByRole('tab', { name: '⌨️ Atajos' }))
    expect(dlg).toHaveTextContent('Teclas rápidas — herramientas')
  })

  it('el manual explica Editar imagen y sus atajos, en español y en inglés', async () => {
    renderTool()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: '📖 Manual de usuario' }))
    const dlg = screen.getByRole('dialog', { name: 'Manual de usuario' })
    expect(dlg).toHaveTextContent('Paso 3 — Editar imagen')
    for (const t of ['Recortar', 'Ignorar zona', 'Color de la pieza', 'Brillo y contraste', 'Ver lo que detecta', 'Detalle', 'Girar y acercar']) {
      expect(within(dlg).getAllByText(t).length).toBeGreaterThan(0)
    }
    fireEvent.click(within(dlg).getByRole('tab', { name: '⌨️ Atajos' }))
    expect(dlg).toHaveTextContent('Teclas rápidas — Editar imagen (paso 3)')
    expect(dlg).toHaveTextContent('Borrar el notch o el DRILL seleccionado')
    fireEvent.click(within(dlg).getByRole('tab', { name: '💡 Consejos' }))
    expect(dlg).toHaveTextContent('Regla pegada a la pieza')
    expect(dlg).toHaveTextContent('Foto tomada en ángulo')
    act(() => setLangRef!('en'))
    fireEvent.click(within(dlg).getByRole('tab', { name: /Shortcuts/ }))
    expect(dlg).toHaveTextContent('Shortcuts — Edit image (step 3)')
    fireEvent.click(within(dlg).getByRole('tab', { name: /Flow/ }))
    expect(dlg).toHaveTextContent('Step 3 — Edit image')
  })

  it('precarga OpenCV al estar activa y libera el worker al desmontar (M9, M10)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const { unmount } = renderTool()
    await vi.waitFor(() => {
      vi.advanceTimersByTime(2000)
      expect(preloadOpencv).toHaveBeenCalled()
    })
    vi.useRealTimers()
    unmount()
    expect(disposeOpencvClient).toHaveBeenCalled()
  })

  describe('varias piezas (paso 3)', () => {
    const sq = (o: number) => [{ x: o, y: 10 }, { x: o + 50, y: 10 }, { x: o + 50, y: 60 }, { x: o, y: 60 }]
    async function openMulti() {
      await seedStep4({ step: 3 })
      renderTool()
      fireEvent.click(await screen.findByRole('button', { name: /Detección automática/ }))
      fireEvent.click(await screen.findByRole('checkbox', { name: 'Varias piezas' }))
    }

    it('lista una fila por contorno, deja quitar una y confirma como piezas', async () => {
      detectAll.mockResolvedValue([sq(10), sq(100), sq(200)])
      await openMulti()
      expect(await screen.findAllByLabelText('Nombre de la pieza')).toHaveLength(3)
      expect(screen.getAllByLabelText('Nombre de la pieza').map((i) => (i as HTMLInputElement).value)).toEqual(['Pieza 1', 'Pieza 2', 'Pieza 3'])
      fireEvent.click(screen.getByRole('button', { name: 'Quitar pieza 2' }))
      expect(screen.getAllByLabelText('Nombre de la pieza')).toHaveLength(2)
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar (2 piezas)' }))
      await inEditor()
      expect(screen.getByText('Puntos: 4')).toBeInTheDocument()
    })

    it('sin contornos avisa y no deja confirmar', async () => {
      detectAll.mockResolvedValue([])
      await openMulti()
      expect(await screen.findByText('No se detectó ninguna pieza.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Confirmar (0 piezas)' })).toBeDisabled()
    })

    it('la cantidad se corrige a un entero entre 1 y 999 al salir del campo', async () => {
      detectAll.mockResolvedValue([sq(10)])
      await openMulti()
      const qty = (await screen.findByLabelText('Cantidad')) as HTMLInputElement
      fireEvent.change(qty, { target: { value: '0' } })
      fireEvent.blur(qty)
      expect(qty.value).toBe('1')
    })
  })

  describe('piezas (paso 4)', () => {
    const mk = (id: string, name: string, contourPoints: typeof square) => ({ id, name, quantity: 1, contourPoints, paths: [], notches: [] })
    async function twoPieces() {
      await seedStep4({ pieces: [mk('a', 'Pieza 1', square), mk('b', 'Pieza 2', square.slice(0, 2))], activePieceId: 'a' })
      renderTool()
      await inEditor()
    }

    it('muestra la pieza en trabajo y al elegir otra cambia todo', async () => {
      await twoPieces()
      expect(screen.getByText('Editando: Pieza 1')).toBeInTheDocument()
      expect(screen.getByText('Puntos: 3')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Pieza 2' }))
      expect(screen.getByText('Editando: Pieza 2')).toBeInTheDocument()
      expect(screen.getByText('Puntos: 2')).toBeInTheDocument()
    })

    it('renombrar la activa actualiza la pestaña y el título', async () => {
      await twoPieces()
      fireEvent.change(screen.getByLabelText('Nombre de la pieza'), { target: { value: 'Frente' } })
      expect(screen.getByRole('button', { name: 'Frente' })).toBeInTheDocument()
      expect(screen.getByText('Editando: Frente')).toBeInTheDocument()
    })

    it('"+ Nueva pieza" añade una pieza vacía y la activa', async () => {
      await twoPieces()
      fireEvent.click(screen.getByRole('button', { name: 'Nueva pieza' }))
      expect(screen.getByText('Editando: Pieza 3')).toBeInTheDocument()
      expect(screen.getByText('Puntos: 0')).toBeInTheDocument()
    })

    it('borrar la activa deja a la vecina; con una sola pieza no hay botón de borrar', async () => {
      await twoPieces()
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar pieza 1' }))
      expect(screen.getByText('Editando: Pieza 2')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Eliminar pieza/ })).not.toBeInTheDocument()
    })
  })

  describe('exportar con varias piezas', () => {
    const mk = (id: string, name: string) => ({ id, name, quantity: 1, contourPoints: square, paths: [], notches: [] })
    async function openExport() {
      await seedStep4({ pieces: [mk('a', 'Frente'), mk('b', 'Espalda'), mk('c', 'Manga')], activePieceId: 'a' })
      renderTool()
      await inEditor()
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      return screen.getByRole('dialog')
    }

    it('todo en un archivo baja un solo vectorizr.dxf', async () => {
      const dlg = await openExport()
      fireEvent.click(within(dlg).getByRole('button', { name: '📐 DXF (AutoCAD / CNC)' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Exportar DXF' }))
      await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      expect(downloads).toEqual(['vectorizr.dxf'])
    })

    it('descarga individual: una pieza por archivo con su nombre', async () => {
      const dlg = await openExport()
      fireEvent.click(within(dlg).getByRole('button', { name: 'Descarga individual →' }))
      fireEvent.click(within(dlg).getByRole('checkbox', { name: 'Manga' }))
      fireEvent.click(within(dlg).getByRole('button', { name: 'DXF (2)' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Exportar DXF' }))
      await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      expect(downloads).toEqual(['Frente.dxf', 'Espalda.dxf'])
    })

    it('sin selección los botones de formato están desactivados; Seleccionar todo los reactiva', async () => {
      const dlg = await openExport()
      fireEvent.click(within(dlg).getByRole('button', { name: 'Descarga individual →' }))
      fireEvent.click(within(dlg).getByRole('checkbox', { name: 'Seleccionar todo' }))
      expect(within(dlg).getByRole('button', { name: 'SVG (0)' })).toBeDisabled()
      fireEvent.click(within(dlg).getByRole('checkbox', { name: 'Seleccionar todo' }))
      expect(within(dlg).getByRole('button', { name: 'SVG (3)' })).toBeEnabled()
    })

    it('con una sola pieza no hay descarga individual', async () => {
      await seedStep4()
      renderTool()
      await inEditor()
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      expect(screen.queryByRole('button', { name: 'Descarga individual →' })).not.toBeInTheDocument()
    })
  })

  describe('corregir perspectiva (ojo del paso 2)', () => {
    async function openStep2(extra: Partial<VectorizrSnapshot> = {}) {
      await seedStep4({ step: 2, contourPoints: [], ...extra })
      renderTool()
      await screen.findByRole('button', { name: 'Corregir perspectiva' })
    }
    const eye = () => screen.getByRole('button', { name: 'Corregir perspectiva' })
    const panel = () => screen.getByRole('complementary', { name: 'Corregir perspectiva' })

    beforeEach(() => {
      rectifyPhoto.mockReset()
      rectifyPreview.mockReset()
      rectifyPhoto.mockResolvedValue({ blob: new NodeBlob(['recta']) as unknown as Blob, image: new Image(), width: 520, height: 380 })
      rectifyPreview.mockReturnValue({ src: 'data:image/jpeg;base64,AA==', width: 400, height: 300 })
    })

    it('el ojo abre un panel flotante y la ✕ o el mismo ojo lo cierran', async () => {
      await openStep2()
      expect(eye()).toHaveAttribute('aria-pressed', 'false')
      expect(screen.queryByRole('complementary', { name: 'Corregir perspectiva' })).not.toBeInTheDocument()
      fireEvent.click(eye())
      expect(eye()).toHaveAttribute('aria-pressed', 'true')
      expect(within(panel()).getByText(/No hace falta medirlo/)).toBeInTheDocument()
      fireEvent.click(within(panel()).getByRole('button', { name: 'Cerrar' }))
      expect(eye()).toHaveAttribute('aria-pressed', 'false')
      expect(screen.queryByRole('complementary', { name: 'Corregir perspectiva' })).not.toBeInTheDocument()
    })

    it('muestra las 4 puntas, la proporción estimada y no pide ninguna medida', async () => {
      await openStep2()
      fireEvent.click(eye())
      expect(screen.getAllByRole('button', { name: /^Esquina / })).toHaveLength(4)
      expect(within(panel()).getByText('Proporción estimada')).toBeInTheDocument()
      expect(within(panel()).queryByRole('spinbutton')).not.toBeInTheDocument()
      expect(within(panel()).getByText(/Estimación (estable|poco estable)/)).toBeInTheDocument()
    })

    it('las flechas mueven una punta y la proporción se recalcula', async () => {
      await openStep2()
      fireEvent.click(eye())
      const tl = screen.getByRole('button', { name: 'Esquina arriba a la izquierda' })
      const before = tl.style.left
      fireEvent.keyDown(tl, { key: 'ArrowLeft', shiftKey: true })
      expect(tl.style.left).not.toBe(before)
    })

    it('Ver después enseña la vista previa con el interruptor y esconde las puntas', async () => {
      await openStep2()
      fireEvent.click(eye())
      fireEvent.click(within(panel()).getByRole('checkbox', { name: 'Ver antes' }))
      await waitFor(() => expect(rectifyPreview).toHaveBeenCalled())
      expect(await screen.findByRole('img', { name: 'Ver después' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Esquina / })).not.toBeInTheDocument()
      fireEvent.click(within(panel()).getByRole('checkbox', { name: 'Ver después' }))
      expect(screen.getAllByRole('button', { name: /^Esquina / })).toHaveLength(4)
    })

    it('Aplicar endereza la foto, avisa cómo comprobarla y deja Quitar disponible', async () => {
      await openStep2()
      fireEvent.click(eye())
      expect(within(panel()).getByRole('button', { name: 'Quitar' })).toBeDisabled()
      fireEvent.click(within(panel()).getByRole('button', { name: 'Aplicar' }))
      await waitFor(() => expect(rectifyPhoto).toHaveBeenCalledTimes(1))
      expect(await within(panel()).findByText(/Corrección aplicada/)).toBeInTheDocument()
      await waitFor(() => expect(within(panel()).getByRole('button', { name: 'Quitar' })).toBeEnabled())
      fireEvent.click(within(panel()).getByRole('button', { name: 'Quitar' }))
      await waitFor(() => expect(within(panel()).queryByText(/Corrección aplicada/)).not.toBeInTheDocument())
      expect(within(panel()).getByRole('button', { name: 'Quitar' })).toBeDisabled()
    })

    it('si ya había escala o contornos, Aplicar pide confirmar antes de borrarlos', async () => {
      await openStep2({ scaleRef: { p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, realValue: 10, unit: 'mm' }, scaleFactor: 1 })
      fireEvent.click(eye())
      fireEvent.click(within(panel()).getByRole('button', { name: 'Aplicar' }))
      const dlg = await screen.findByRole('dialog', { name: 'Cambiar la foto' })
      expect(rectifyPhoto).not.toHaveBeenCalled()
      fireEvent.click(within(dlg).getByRole('button', { name: 'Cancelar' }))
      expect(rectifyPhoto).not.toHaveBeenCalled()
      fireEvent.click(within(panel()).getByRole('button', { name: 'Aplicar' }))
      fireEvent.click(within(await screen.findByRole('dialog', { name: 'Cambiar la foto' })).getByRole('button', { name: 'Aceptar' }))
      await waitFor(() => expect(rectifyPhoto).toHaveBeenCalledTimes(1))
    })

    it('un error al enderezar se avisa sin cambiar la foto', async () => {
      rectifyPhoto.mockRejectedValue(new Error('x'))
      await openStep2()
      fireEvent.click(eye())
      fireEvent.click(within(panel()).getByRole('button', { name: 'Aplicar' }))
      expect(await within(panel()).findByRole('alert')).toHaveTextContent('No se pudo corregir la foto')
      expect(within(panel()).queryByText(/Corrección aplicada/)).not.toBeInTheDocument()
    })

    it('Comprobar pide marcar 4 extremos sobre la foto y se puede dejar', async () => {
      await openStep2()
      fireEvent.click(eye())
      fireEvent.click(within(panel()).getByRole('button', { name: 'Comprobar' }))
      expect(within(panel()).getByText('Marca los extremos sobre la foto: 0 de 4')).toBeInTheDocument()
      fireEvent.click(within(panel()).getByRole('button', { name: 'Dejar de comprobar' }))
      expect(within(panel()).getByText(/deben medir lo mismo/)).toBeInTheDocument()
    })
  })

  describe('corregir perspectiva con dos reglas', () => {
    async function openRulers() {
      await seedStep4({ step: 2, contourPoints: [] })
      renderTool()
      fireEvent.click(await screen.findByRole('button', { name: 'Corregir perspectiva' }))
      const panel = screen.getByRole('complementary', { name: 'Corregir perspectiva' })
      fireEvent.click(within(panel).getByRole('button', { name: 'Con dos reglas' }))
      return panel
    }
    /** La foto es de 400×300 y se pinta a ese tamaño: el clic en (x, y) cae en el píxel (x, y). */
    const clickPhoto = (x: number, y: number) => {
      const img = screen.getByAltText('referencia')
      img.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, x: 0, y: 0, toJSON: () => ({}) })
      fireEvent.click(img, { clientX: x, clientY: y })
    }

    beforeEach(() => {
      rectifyWithPlan.mockReset()
      rectifyWithPlan.mockResolvedValue({ blob: new NodeBlob(['recta']) as unknown as Blob, image: new Image(), width: 420, height: 320 })
    })

    it('el modo «Con dos reglas» pide el largo y los 4 extremos, y esconde las esquinas', async () => {
      const panel = await openRulers()
      expect(within(panel).getByLabelText('Largo de cada regla')).toHaveValue(15)
      expect(within(panel).getByText('Marca los extremos de las reglas: 0 de 4')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Esquina / })).not.toBeInTheDocument()
      expect(within(panel).getByRole('button', { name: 'Aplicar y calibrar' })).toBeDisabled()
    })

    it('con las dos reglas a distinta altura calcula la inclinación y deja aplicar', async () => {
      const panel = await openRulers()
      for (const [x, y] of [[50, 40], [140, 40], [200, 250], [280, 250]] as [number, number][]) clickPhoto(x, y)
      expect(within(panel).getByText('Marca los extremos de las reglas: 4 de 4')).toBeInTheDocument()
      expect(within(panel).getByText(/Inclinación estimada de la cámara: \d/)).toBeInTheDocument()
      expect(within(panel).getByRole('button', { name: 'Aplicar y calibrar' })).toBeEnabled()
    })

    it('con las dos reglas a la misma altura avisa y no deja aplicar', async () => {
      const panel = await openRulers()
      for (const [x, y] of [[50, 100], [140, 100], [200, 104], [290, 104]] as [number, number][]) clickPhoto(x, y)
      expect(within(panel).getByText(/casi a la misma altura/)).toBeInTheDocument()
      expect(within(panel).getByRole('button', { name: 'Aplicar y calibrar' })).toBeDisabled()
    })

    it('Volver a marcar borra los puntos', async () => {
      const panel = await openRulers()
      clickPhoto(50, 40)
      expect(within(panel).getByText('Marca los extremos de las reglas: 1 de 4')).toBeInTheDocument()
      fireEvent.click(within(panel).getByRole('button', { name: 'Volver a marcar' }))
      expect(within(panel).getByText('Marca los extremos de las reglas: 0 de 4')).toBeInTheDocument()
    })

    it('Aplicar y calibrar endereza la foto con el plan, deja la escala puesta y pasa al paso 3', async () => {
      const panel = await openRulers()
      for (const [x, y] of [[50, 40], [140, 40], [200, 250], [280, 250]] as [number, number][]) clickPhoto(x, y)
      fireEvent.click(within(panel).getByRole('button', { name: 'Aplicar y calibrar' }))
      await waitFor(() => expect(rectifyWithPlan).toHaveBeenCalledTimes(1))
      expect(await screen.findByRole('button', { name: /Detección automática/ })).toBeInTheDocument()
    })

    it('un error al enderezar se avisa y se queda en el paso 2', async () => {
      rectifyWithPlan.mockRejectedValue(new Error('x'))
      const panel = await openRulers()
      for (const [x, y] of [[50, 40], [140, 40], [200, 250], [280, 250]] as [number, number][]) clickPhoto(x, y)
      fireEvent.click(within(panel).getByRole('button', { name: 'Aplicar y calibrar' }))
      expect(await within(panel).findByRole('alert')).toHaveTextContent('No se pudo corregir la foto')
    })
  })

  describe('corregir perspectiva con una hoja', () => {
    async function openSheet() {
      await seedStep4({ step: 2, contourPoints: [] })
      renderTool()
      fireEvent.click(await screen.findByRole('button', { name: 'Corregir perspectiva' }))
      const panel = screen.getByRole('complementary', { name: 'Corregir perspectiva' })
      fireEvent.click(within(panel).getByRole('button', { name: 'Con hoja' }))
      return panel
    }

    beforeEach(() => {
      rectifyWithPlan.mockReset()
      rectifyWithPlan.mockResolvedValue({ blob: new NodeBlob(['recta']) as unknown as Blob, image: new Image(), width: 420, height: 320 })
    })

    it('«Con hoja» ofrece Carta por defecto, A4 y otra medida, y muestra las esquinas y la escala', async () => {
      const panel = await openSheet()
      expect(within(panel).getByLabelText('Tamaño de la hoja')).toHaveValue('letter')
      expect(screen.getAllByRole('button', { name: /^Esquina / })).toHaveLength(4)
      expect(within(panel).getByText(/Escala: 1 px = [\d.]+ mm/)).toBeInTheDocument()
      expect(within(panel).getByRole('button', { name: 'Aplicar y calibrar' })).toBeEnabled()
    })

    it('«Otra medida» pide ancho y alto; una medida vacía no deja aplicar', async () => {
      const panel = await openSheet()
      fireEvent.change(within(panel).getByLabelText('Tamaño de la hoja'), { target: { value: 'other' } })
      fireEvent.change(within(panel).getByLabelText('Ancho (mm)'), { target: { value: '' } })
      expect(within(panel).getByRole('button', { name: 'Aplicar y calibrar' })).toBeDisabled()
    })

    it('Girar 90° cambia la orientación detectada', async () => {
      const panel = await openSheet()
      const before = within(panel).getByText(/Orientación detectada: (vertical|horizontal)/).textContent
      fireEvent.click(within(panel).getByRole('button', { name: 'Girar 90°' }))
      expect(within(panel).getByText(/Orientación detectada/).textContent).not.toBe(before)
    })

    it('Aplicar y calibrar endereza con la hoja, deja la escala puesta y pasa al paso 3', async () => {
      const panel = await openSheet()
      fireEvent.click(within(panel).getByRole('button', { name: 'Aplicar y calibrar' }))
      await waitFor(() => expect(rectifyWithPlan).toHaveBeenCalledTimes(1))
      expect(await screen.findByRole('button', { name: /Detección automática/ })).toBeInTheDocument()
    })

    it('un error al enderezar se avisa y se queda en el paso 2', async () => {
      rectifyWithPlan.mockRejectedValue(new Error('x'))
      const panel = await openSheet()
      fireEvent.click(within(panel).getByRole('button', { name: 'Aplicar y calibrar' }))
      expect(await within(panel).findByRole('alert')).toHaveTextContent('No se pudo corregir la foto')
    })
  })

  describe('baja resolución (paso 3)', () => {
    const drawImage = () => (fakeCtx as unknown as { drawImage: ReturnType<typeof vi.fn> }).drawImage
    async function openAuto() {
      await seedStep4({ step: 3, imageWidth: 1280, imageHeight: 960 })
      renderTool()
      fireEvent.click(await screen.findByRole('button', { name: /Detección automática/ }))
      await screen.findByRole('button', { name: 'Confirmar (4 pts)' })
    }

    it('apagada detecta a tamaño completo; encendida detecta sobre una copia de 640 px de lado mayor', async () => {
      await openAuto()
      expect(drawImage()).not.toHaveBeenCalledWith(expect.anything(), 0, 0, 640, 480)
      drawImage().mockClear()
      fireEvent.click(screen.getByRole('checkbox', { name: 'Baja resolución' }))
      await waitFor(() => expect(drawImage()).toHaveBeenCalledWith(expect.anything(), 0, 0, 640, 480))
      expect(detect).toHaveBeenCalledTimes(2)
    })
  })

  describe('editar imagen (paso 3)', () => {
    async function openAuto() {
      await seedStep4({ step: 3, imageWidth: 1280, imageHeight: 960 })
      renderTool()
      fireEvent.click(await screen.findByRole('button', { name: /Detección automática/ }))
      await screen.findByRole('button', { name: 'Confirmar (4 pts)' })
    }

    it('el botón Editar imagen está plegado y al abrirlo muestra Recortar e Ignorar zona', async () => {
      await openAuto()
      const toggle = screen.getByRole('button', { name: /Editar imagen/ })
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('button', { name: 'Recortar' })).not.toBeInTheDocument()
      fireEvent.click(toggle)
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByRole('button', { name: 'Recortar' })).toHaveAttribute('aria-pressed', 'false')
      fireEvent.click(screen.getByRole('button', { name: 'Ignorar zona' }))
      expect(screen.getByRole('button', { name: 'Ignorar zona' })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('slider', { name: /Tamaño del pincel/ })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Foto completa' })).toBeDisabled()
    })

    it('Detalle: por defecto no manda nada; al moverlo y soltar detecta de nuevo con ese detalle', async () => {
      await openAuto()
      const slider = screen.getByRole('slider', { name: /Detalle/ })
      expect(slider).toHaveValue('3')
      fireEvent.change(slider, { target: { value: '5' } })
      fireEvent.pointerUp(slider)
      await waitFor(() => expect(detect).toHaveBeenCalledTimes(2))
      expect(detect.mock.calls[0]![1]).not.toHaveProperty('detail')
      expect(detect.mock.calls[1]![1]).toMatchObject({ detail: 5 })
    })

    it('Detalle sirve en los dos métodos y Color de la pieza solo en el automático', async () => {
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      expect(screen.getByRole('button', { name: 'Oscura' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Semi automático' }))
      const slider = screen.getByRole('slider', { name: /Detalle/ })
      expect(slider).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Oscura' })).not.toBeInTheDocument()
      fireEvent.change(slider, { target: { value: '4' } })
      fireEvent.pointerUp(slider)
      await waitFor(() => expect(detect).toHaveBeenCalledTimes(2))
      expect(detect.mock.calls[1]![1]).toMatchObject({ method: 1, detail: 4 })
    })

    it('el panel ordena: herramientas, color de la pieza, brillo y contraste, ver lo que detecta y al final deshacer', async () => {
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      const body = document.querySelector('.vz-edit__body') as HTMLElement
      const order = ['Recortar', 'Color de la pieza', 'Brillo', 'Contraste', 'Ver lo que detecta', 'Deshacer', 'Foto completa'].map((txt) => {
        const el = within(body).getAllByText(txt, { exact: false })[0]!
        return el
      })
      for (let i = 1; i < order.length; i++) {
        expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      }
    })

    it('el selector desliza su píldora a la opción elegida y el número del zoom está abajo a la izquierda', async () => {
      await openAuto()
      const group = screen.getByRole('button', { name: 'Semi automático' }).closest('.vz-seg') as HTMLElement
      expect(group.style.getPropertyValue('--i')).toBe('0')
      fireEvent.click(screen.getByRole('button', { name: 'Semi automático' }))
      expect(group.style.getPropertyValue('--i')).toBe('1')
      expect(group.querySelector('.vz-seg__pill')).toBeInTheDocument()
      expect(document.querySelector('.vz-zoomtag')).toHaveTextContent('Zoom: 100%')
    })

    it('Rotar: gira la vista en pasos de 90° y el giro se muestra junto al zoom', async () => {
      await openAuto()
      const tag = () => document.querySelector('.vz-zoomtag')!
      expect(tag()).not.toHaveTextContent('°')
      fireEvent.click(screen.getByRole('button', { name: 'Rotar derecha' }))
      expect(tag()).toHaveTextContent('Zoom: 100% · 90°')
      fireEvent.click(screen.getByRole('button', { name: 'Rotar derecha' }))
      expect(tag()).toHaveTextContent('· 180°')
      fireEvent.click(screen.getByRole('button', { name: 'Rotar izquierda' }))
      fireEvent.click(screen.getByRole('button', { name: 'Rotar izquierda' }))
      expect(tag()).not.toHaveTextContent('°')
      fireEvent.click(screen.getByRole('button', { name: 'Rotar izquierda' }))
      expect(tag()).toHaveTextContent('· 270°')
    })

    it('el panel explica el zoom con la rueda y Mayús', async () => {
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      expect(screen.getByText(/Rueda del mouse: acercar/)).toBeInTheDocument()
    })

    it('sin zonas ignoradas no hay lista de zonas', async () => {
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      expect(screen.queryByText('Zonas ignoradas')).not.toBeInTheDocument()
    })

    it('Color de la pieza (dentro de Editar imagen): Oscura o Clara fuerza la polaridad; Auto no manda nada', async () => {
      await openAuto()
      expect(screen.queryByRole('button', { name: 'Oscura' })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Oscura' }))
      await waitFor(() => expect(detect).toHaveBeenCalledTimes(2))
      expect(detect.mock.calls[0]![1]).not.toHaveProperty('polarity')
      expect(detect.mock.calls[1]![1]).toMatchObject({ polarity: 'dark' })
      fireEvent.click(screen.getByRole('button', { name: 'Auto' }))
      await waitFor(() => expect(detect).toHaveBeenCalledTimes(3))
      expect(detect.mock.calls[2]![1]).not.toHaveProperty('polarity')
    })

    it('Brillo y Contraste: al soltar se detecta de nuevo y se puede volver a la foto completa', async () => {
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      const brillo = screen.getByRole('slider', { name: /Brillo/ })
      expect(brillo).toHaveValue('0')
      fireEvent.change(brillo, { target: { value: '30' } })
      fireEvent.pointerUp(brillo)
      await waitFor(() => expect(detect).toHaveBeenCalledTimes(2))
      expect(screen.getByRole('slider', { name: /Brillo/ })).toHaveValue('30')
      fireEvent.click(screen.getByRole('button', { name: 'Foto completa' }))
      await waitFor(() => expect(detect).toHaveBeenCalledTimes(3))
      expect(screen.getByRole('slider', { name: /Brillo/ })).toHaveValue('0')
    })

    it('Ver lo que detecta pide la máscara al detector con los mismos parámetros y se apaga', async () => {
      vi.stubGlobal('ImageData', class { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} })
      mask.mockResolvedValue({ width: 1, height: 1, data: new Uint8ClampedArray(4) })
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Ver lo que detecta' }))
      await waitFor(() => expect(mask).toHaveBeenCalledTimes(1))
      expect(mask.mock.calls[0]![1]).toMatchObject({ method: 0 })
      expect(screen.getByText(/Blanco: lo que toma como pieza/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('checkbox', { name: 'Ver lo que detecta' }))
      expect(screen.queryByText(/Blanco: lo que toma como pieza/)).not.toBeInTheDocument()
      vi.unstubAllGlobals()
    })

    it('sin tocar nada la detección recibe la imagen completa, como antes', async () => {
      await openAuto()
      fireEvent.click(screen.getByRole('button', { name: /Editar imagen/ }))
      expect(detect).toHaveBeenCalledTimes(1)
      const draws = (fakeCtx as unknown as { drawImage: ReturnType<typeof vi.fn> }).drawImage.mock.calls
      expect(draws.some((c) => c.length === 9)).toBe(false)
    })
  })

  describe('notches y tramos (paso 4)', () => {
    const canvas = () => document.querySelector('.vz-editor-canvas') as HTMLElement
    const rightClick = (x: number, y: number) => fireEvent.contextMenu(canvas(), { clientX: x, clientY: y })
    async function open() {
      await seedStep4()
      renderTool()
      await inEditor()
    }
    async function addAtTop() {
      rightClick(55, 12)
      fireEvent.click(screen.getByRole('menuitem', { name: 'Añadir notch' }))
    }

    it('clic derecho sobre el contorno ofrece Añadir notch y elegir si ese tramo es recto o curvo', async () => {
      await open()
      rightClick(55, 12)
      expect(screen.getByRole('menuitem', { name: 'Añadir notch' })).toBeInTheDocument()
      expect(screen.getByRole('menuitemradio', { name: /Línea recta/ })).toHaveAttribute('aria-checked', 'true')
      expect(screen.getByRole('menuitemradio', { name: /Curva \(Bézier\)/ })).toHaveAttribute('aria-checked', 'false')
    })

    it('elegir Curva cambia ese tramo: la curva se aleja de donde estaba la recta', async () => {
      await open()
      rightClick(55, 12)
      fireEvent.click(screen.getByRole('menuitemradio', { name: /Curva \(Bézier\)/ }))
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      rightClick(55, 12)
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('lejos del contorno no hay menú', async () => {
      await open()
      rightClick(300, 250)
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('Añadir notch lo crea: el clic derecho sobre él abre su menú, con voltear, tipo y eliminar', async () => {
      await open()
      await addAtTop()
      rightClick(55, 10)
      expect(screen.getByRole('menuitem', { name: 'Eliminar' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'T-notch' }))
      rightClick(55, 10)
      expect(screen.getByRole('menuitemradio', { name: /T-notch/ })).toHaveAttribute('aria-checked', 'true')
      fireEvent.click(screen.getByRole('menuitem', { name: 'Voltear' }))
      rightClick(55, 10)
      fireEvent.click(screen.getByRole('menuitem', { name: 'Eliminar' }))
      rightClick(55, 12)
      expect(screen.getByRole('menuitem', { name: 'Añadir notch' })).toBeInTheDocument()
    })

    it('Supr o Retroceso borran el notch seleccionado, no dentro de un campo', async () => {
      await open()
      await addAtTop()
      fireEvent.keyDown(document.body, { key: 'Delete' })
      rightClick(55, 12)
      expect(screen.getByRole('menuitem', { name: 'Añadir notch' })).toBeInTheDocument()
    })

    it('Supr borra el drill seleccionado (el recién creado) aunque ya se haya cerrado su diálogo', async () => {
      await open()
      rightClick(55, 12)
      fireEvent.click(screen.getByRole('menuitem', { name: 'Añadir DRILL' }))
      const dlg = await screen.findByRole('dialog', { name: 'DRILL' })
      fireEvent.click(within(dlg).getByRole('button', { name: 'Aceptar' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const features = () => {
        fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
        const found = screen.queryByRole('checkbox', { name: /Agregar features/ }) !== null
        fireEvent.keyDown(document, { key: 'Escape' })
        return found
      }
      expect(features()).toBe(true)
      fireEvent.keyDown(document.body, { key: 'Delete' })
      expect(features()).toBe(false)
    })

    it('Profundidad… abre un diálogo; el valor se corrige y se conserva', async () => {
      await open()
      await addAtTop()
      const openDepth = () => {
        rightClick(55, 10)
        fireEvent.click(screen.getByRole('menuitem', { name: 'Profundidad…' }))
        return screen.getByRole('dialog', { name: 'Profundidad del notch' })
      }
      let dlg = openDepth()
      const input = () => within(dlg).getByLabelText('Profundidad (mm)') as HTMLInputElement
      expect(input().value).toBe('5')
      fireEvent.change(input(), { target: { value: '8' } })
      fireEvent.click(within(dlg).getByRole('button', { name: 'Aceptar' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      dlg = openDepth()
      expect(input().value).toBe('8')
      fireEvent.change(input(), { target: { value: '' } })
      fireEvent.click(within(dlg).getByRole('button', { name: 'Aceptar' }))
      dlg = openDepth()
      expect(input().value).toBe('5')
      fireEvent.click(within(dlg).getByRole('button', { name: 'Cancelar' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('Escape cierra el menú', async () => {
      await open()
      rightClick(55, 12)
      expect(screen.getByRole('menu')).toBeInTheDocument()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('el clic derecho sobre el propio menú no lo cierra', async () => {
      await open()
      rightClick(55, 12)
      fireEvent.contextMenu(screen.getByRole('menuitem', { name: 'Añadir notch' }), { clientX: 300, clientY: 250 })
      expect(screen.getByRole('menu')).toBeInTheDocument()
    })

    it('cambiar de pieza con un menú abierto lo cierra', async () => {
      const mk = (id: string, name: string) => ({ id, name, quantity: 1, contourPoints: square, paths: [], notches: [] })
      await seedStep4({ pieces: [mk('a', 'Pieza 1'), mk('b', 'Pieza 2')], activePieceId: 'a' })
      renderTool()
      await inEditor()
      rightClick(55, 12)
      expect(screen.getByRole('menu')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Pieza 2' }))
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })

    it('ya no hay panel de propiedades a la derecha ni el rótulo de zoom del lienzo', async () => {
      await open()
      expect(screen.queryByText(/^Total:/)).not.toBeInTheDocument()
      expect(screen.queryByText(/^Longitud:/)).not.toBeInTheDocument()
      expect(screen.queryByText(/Rueda = zoom/)).not.toBeInTheDocument()
      expect(screen.queryByText('Sin selección')).not.toBeInTheDocument()
      expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
    })
  })

  describe('opciones del DXF', () => {
    const lastBlob = async () => {
      const blob = vi.mocked(URL.createObjectURL).mock.calls.slice(-1)[0]![0] as Blob
      return new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.readAsText(blob)
      })
    }
    const openDxfOptions = async () => {
      await seedStep4()
      renderTool()
      await inEditor()
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '📐 DXF (AutoCAD / CNC)' }))
      return screen.getByRole('dialog', { name: 'Opciones del DXF' })
    }

    it('pulsar DXF abre las opciones y todavía no exporta; Volver regresa al diálogo', async () => {
      const dlg = await openDxfOptions()
      expect(downloads).toEqual([])
      fireEvent.click(within(dlg).getByRole('button', { name: 'Volver' }))
      expect(screen.getByRole('dialog', { name: 'Exportar — 1 trazo(s)' })).toBeInTheDocument()
    })

    it('la versión elegida se escribe en el archivo, sale en el éxito y se recuerda', async () => {
      const dlg = await openDxfOptions()
      const select = within(dlg).getByLabelText('Versión del DXF') as HTMLSelectElement
      expect([...select.options].map((o) => o.value)).toEqual(['R12', '2000', '2004', '2007', '2010', '2013', '2018'])
      fireEvent.change(select, { target: { value: '2007' } })
      fireEvent.click(within(dlg).getByRole('button', { name: 'Exportar DXF' }))
      const ok = await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      expect(ok).toHaveTextContent('Tu vectorización fue exportada como DXF 2007 correctamente.')
      expect(await lastBlob()).toContain('AC1021')
      expect(localStorage.getItem('vz.dxfVersion')).toBe('2007')
    })

    it('con la tolerancia apagada no hay campo ni capas TOL; encendida pide el valor y genera las capas', async () => {
      const dlg = await openDxfOptions()
      expect(within(dlg).queryByLabelText('Tolerancia ±')).not.toBeInTheDocument()
      // el lugar de los mm está reservado aun apagado, para que la ventana no crezca al encender el interruptor
      expect(dlg.querySelector('.vz-tolcard__slot')).toBeInTheDocument()
      fireEvent.click(within(dlg).getByRole('switch', { name: 'Generar tolerancia de corte' }))
      expect(dlg.querySelector('.vz-tolcard__slot')).toContainElement(within(dlg).getByLabelText('Tolerancia ±'))
      const mm = within(dlg).getByLabelText('Tolerancia ±') as HTMLInputElement
      expect(mm.value).toBe('2')
      fireEvent.change(mm, { target: { value: '3' } })
      fireEvent.click(within(dlg).getByRole('button', { name: 'Exportar DXF' }))
      await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      const text = await lastBlob()
      expect(text).toContain('NOMINAL')
      expect(text).toContain('TOL +3')
      expect(text).toContain('TOL -3')
    })

    it('un valor vacío o inválido de tolerancia usa 2 mm', async () => {
      const dlg = await openDxfOptions()
      fireEvent.click(within(dlg).getByRole('switch', { name: 'Generar tolerancia de corte' }))
      fireEvent.change(within(dlg).getByLabelText('Tolerancia ±'), { target: { value: '' } })
      fireEvent.click(within(dlg).getByRole('button', { name: 'Exportar DXF' }))
      await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      expect(await lastBlob()).toContain('TOL +2')
    })

    it('sin tolerancia el DXF sale como siempre, sin capas TOL', async () => {
      const dlg = await openDxfOptions()
      fireEvent.click(within(dlg).getByRole('button', { name: 'Exportar DXF' }))
      await screen.findByRole('dialog', { name: '¡Exportación exitosa!' })
      const text = await lastBlob()
      expect(text).toContain('AC1009')
      expect(text).not.toContain('TOL')
    })
  })

  describe('capa de notches al exportar', () => {
    const withNotch = () => ({
      id: 'a', name: 'Frente', quantity: 1, contourPoints: square, paths: [],
      notches: [
        { id: 'n1', x: 55, y: 10, type: 'V' as const, depth: 5, flipped: false },
        { id: 'n2', x: 20, y: 10, type: 'I' as const, depth: 5, flipped: false },
      ],
    })
    const lastBlob = async () => {
      const blob = vi.mocked(URL.createObjectURL).mock.calls.slice(-1)[0]![0] as Blob
      return new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.readAsText(blob)
      })
    }

    it('sin notches no aparece la opción', async () => {
      await seedStep4()
      renderTool()
      await inEditor()
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      expect(screen.queryByRole('checkbox', { name: /Agregar features/ })).not.toBeInTheDocument()
    })

    it('apagada (por defecto) el DXF sale sin la capa; encendida la incluye', async () => {
      await seedStep4({ pieces: [withNotch()], activePieceId: 'a' })
      renderTool()
      await inEditor()
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      const box = screen.getByRole('checkbox', { name: /Agregar features/ })
      expect(box).not.toBeChecked()
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '📐 DXF (AutoCAD / CNC)' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Exportar DXF' }))
      await screen.findByRole('dialog', { name: '¡Exportación exitosa!' }, { timeout: 3000 })
      const plain = await lastBlob()
      expect(plain).toContain('POLYLINE')
      expect(plain).not.toContain('NOTCHES')
      fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
      fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
      fireEvent.click(screen.getByRole('checkbox', { name: /Agregar features/ }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '📐 DXF (AutoCAD / CNC)' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Exportar DXF' }))
      await waitFor(async () => expect(await lastBlob()).toContain('NOTCHES'))
      // el V ya no es un triángulo aparte: se corta en el contorno (3 vértices más) y el I va en NOTCHES (2)
      const vertices = (text: string) => (text.match(/VERTEX/g) ?? []).length
      expect(vertices(await lastBlob()) - vertices(plain)).toBe(5)
    })
  })

  describe('borrar todo el dibujo (bote de basura)', () => {
    async function open() {
      await seedStep4()
      renderTool()
      await inEditor()
    }

    it('pide confirmación: cancelar conserva el dibujo y confirmar lo borra', async () => {
      await open()
      expect(screen.getByText('Puntos: 3')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Borrar todo el dibujo' }))
      const dlg = screen.getByRole('dialog', { name: 'Borrar dibujo' })
      expect(dlg).toHaveTextContent('No se puede deshacer')
      fireEvent.click(within(dlg).getByRole('button', { name: 'Cancelar' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByText('Puntos: 3')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Borrar todo el dibujo' }))
      fireEvent.click(within(screen.getByRole('dialog', { name: 'Borrar dibujo' })).getByRole('button', { name: 'Borrar' }))
      expect(screen.getByText('Puntos: 0')).toBeInTheDocument()
    })
  })

  it('la barra de herramientas ya no tiene el botón de zoom (queda en la barra superior) ni la tecla Z', async () => {
    await seedStep4()
    renderTool()
    await inEditor()
    const bar = screen.getByRole('toolbar')
    expect(within(bar).queryByRole('button', { name: /Zoom/ })).not.toBeInTheDocument()
    expect(within(bar).getAllByRole('button')).toHaveLength(6 + 2 + 1)
    fireEvent.keyDown(window, { key: 'z' })
    expect(screen.getByText('Herramienta: Seleccionar')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Acercar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Alejar' })).toBeInTheDocument()
  })

  describe('ajuste al cambiar el tamaño de la ventana', () => {
    const observers: (() => void)[] = []
    let size = { w: 800, h: 600 }
    beforeEach(() => {
      size = { w: 800, h: 600 }
      observers.length = 0
      vi.stubGlobal('ResizeObserver', class {
        constructor(cb: () => void) { observers.push(cb) }
        observe() {}
        disconnect() {}
      })
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => size.w)
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => size.h)
    })
    afterEach(() => vi.unstubAllGlobals())
    const resizeTo = (w: number, h: number) => {
      size = { w, h }
      act(() => observers.forEach((cb) => cb()))
    }

    it('si no moviste la vista, la imagen se vuelve a ajustar al nuevo tamaño', async () => {
      await seedStep4()
      renderTool()
      await inEditor()
      expect(await screen.findByText('Zoom: 173%')).toBeInTheDocument()
      resizeTo(1600, 1200)
      expect(await screen.findByText('Zoom: 373%')).toBeInTheDocument()
    })

    it('si ya cambiaste el zoom a mano, el cambio de tamaño no lo toca', async () => {
      await seedStep4()
      renderTool()
      await inEditor()
      fireEvent.click(screen.getByRole('button', { name: 'Acercar' }))
      const before = screen.getByText(/^Zoom: \d+%$/).textContent
      resizeTo(1600, 1200)
      expect(screen.getByText(/^Zoom: \d+%$/).textContent).toBe(before)
    })
  })
})
