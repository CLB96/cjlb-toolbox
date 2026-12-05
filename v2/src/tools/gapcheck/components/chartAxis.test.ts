import { Chart, Legend, LinearScale, PointElement, ScatterController, Tooltip } from 'chart.js'
import annotationPlugin from 'chartjs-plugin-annotation'
import { afterEach, expect, it, vi } from 'vitest'
import { buildChartConfig } from './chartConfig'
import type { GapPoint } from '../logic/types'

Chart.register(ScatterController, PointElement, LinearScale, Legend, Tooltip, annotationPlugin)

/** jsdom no dibuja: contexto 2D mínimo para que Chart.js calcule el layout real. */
function fakeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 1400
  canvas.height = 600
  const store: Record<string, unknown> = { canvas, measureText: (s: string) => ({ width: s.length * 6 }) }
  const ctx = new Proxy(store, {
    get: (t, k: string) => (k in t ? t[k] : () => ({ addColorStop: () => undefined })),
    set: (t, k: string, v) => { t[k] = v; return true },
  })
  canvas.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext']
  return canvas
}

afterEach(() => vi.restoreAllMocks())

it('el eje de compresión comparte el rango del eje de espesor desde el primer dibujo', () => {
  const points = [[1, 0.95], [1, 0.96], [1.1, 0.99]].map((values, i) => ({ name: `P${i + 1}`, values })) as unknown as GapPoint[]
  const config = buildChartConfig({
    points, maxIter: 2, visiblePoints: [0, 1, 2], visibleIters: [0, 1], appliedTarget: 1.08,
    appliedCovering: 'hard', appliedInputs: { hardSkin: '1.2' } as never, lang: 'es',
    theme: { text: '#000', grid: '#000', tooltipBg: '#000', tooltipTitle: '#000', tooltipBody: '#000', tooltipBorder: '#000' },
    onToggleIter: () => undefined,
  })
  const chart = new Chart(fakeCanvas(), {
    ...config, options: { ...config.options, responsive: false, animation: false },
  })
  const { y, yPercentage } = chart.scales
  expect([yPercentage!.min, yPercentage!.max]).toEqual([y!.min, y!.max])
  for (const tick of y!.ticks) {
    expect(yPercentage!.getPixelForValue(tick.value)).toBeCloseTo(y!.getPixelForValue(tick.value), 5)
  }
  chart.destroy()
})
