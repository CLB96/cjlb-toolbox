import { readFileSync } from 'node:fs'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { PALETTES } from './palettes'
import { useTheme, __resetThemeForTests } from './useTheme'

const css = readFileSync('src/theme/palettes.css', 'utf8')

function tokens(id: string, theme: string): Record<string, string> {
  const start = css.indexOf(`:root[data-palette='${id}'][data-theme='${theme}']`)
  expect(start).toBeGreaterThanOrEqual(0)
  const body = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!]))
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

const packs = PALETTES.filter((p) => p.id !== 'nebulosa').map((p) => p.id)

describe('paquetes de color', () => {
  it.each(packs.flatMap((id) => [[id, 'dark'], [id, 'light']]))('%s %s cumple contraste AA', (id, theme) => {
    const t = tokens(id, theme)
    for (const name of ['--fg', '--fg-muted', '--accent-1', '--ok', '--warn', '--error']) {
      expect(contrast(t[name]!, t['--glass-solid']!), name).toBeGreaterThanOrEqual(4.5)
    }
    for (const name of ['--fill-1', '--fill-2']) {
      expect(contrast(t['--btn-fg']!, t[name]!), name).toBeGreaterThanOrEqual(4.5)
    }
  })

  describe('selección', () => {
    beforeEach(() => {
      localStorage.clear()
      delete document.documentElement.dataset.palette
      __resetThemeForTests()
    })

    it('sin elección no pone data-palette', () => {
      const { result } = renderHook(() => useTheme())
      expect(result.current.palette).toBe('nebulosa')
      expect(document.documentElement.dataset.palette).toBeUndefined()
    })

    it('aplica, guarda y vuelve a Nebulosa', () => {
      const { result } = renderHook(() => useTheme())
      act(() => result.current.setPalette('lima'))
      expect(document.documentElement.dataset.palette).toBe('lima')
      expect(localStorage.getItem('cjlb.palette')).toBe('lima')
      act(() => result.current.setPalette('nebulosa'))
      expect(document.documentElement.dataset.palette).toBeUndefined()
    })

    it('recupera el guardado e ignora uno desconocido', () => {
      localStorage.setItem('cjlb.palette', 'marte')
      expect(renderHook(() => useTheme()).result.current.palette).toBe('marte')
      __resetThemeForTests()
      localStorage.setItem('cjlb.palette', 'otro')
      expect(renderHook(() => useTheme()).result.current.palette).toBe('nebulosa')
    })
  })
})
