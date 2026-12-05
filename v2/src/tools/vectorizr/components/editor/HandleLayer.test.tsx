import { act, render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useVectorizrApi, VectorizrStoreProvider } from '../../VectorizrStoreProvider'
import type { VectorizrApi } from '../../store'
import { HandleLayer } from './HandleLayer'

vi.mock('react-konva', () => ({
  Line: (p: { stroke: string }) => createElement('i', { 'data-line': p.stroke }),
  Circle: (p: { fill: string }) => createElement('i', { 'data-circle': p.fill }),
}))

function Grab({ onApi, children }: { onApi: (api: VectorizrApi) => void; children: ReactNode }) {
  onApi(useVectorizrApi())
  return <>{children}</>
}

describe('HandleLayer', () => {
  it('cada asa de un tramo curvo tiene su color, igual en su línea punteada y en su punto', () => {
    let api!: VectorizrApi
    const { container } = render(
      <VectorizrStoreProvider>
        <Grab onApi={(a) => { api = a }}><HandleLayer /></Grab>
      </VectorizrStoreProvider>,
    )
    act(() => api.getState().setContourPoints([
      { id: 'a', x: 0, y: 0, type: 'bezier' },
      { id: 'b', x: 100, y: 0, type: 'line' },
      { id: 'c', x: 100, y: 100, type: 'line' },
    ]))
    const colors = (attr: string) => [...container.querySelectorAll(`[${attr}]`)].map((e) => e.getAttribute(attr))
    const lines = colors('data-line')
    expect(lines).toHaveLength(2)
    expect(lines[0]).not.toBe(lines[1])
    expect(colors('data-circle')).toEqual(lines)
  })
})
