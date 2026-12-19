import { describe, expect, it } from 'vitest'
import type { ContourPoint } from '../types'
import { describeMove, formatSignedMm, imageDeltaToScreen, imageToStage, lockAxis, moveGroup, pruneGroup, screenDeltaToImage, toggleInGroup } from './groupMove'
import { stageToImageCoords } from './stageCoords'

const pt = (id: string, x: number, y: number, extra: Partial<ContourPoint> = {}): ContourPoint => ({ id, x, y, type: 'line', ...extra })

describe('toggleInGroup (Ctrl + clic)', () => {
  it('suma un punto nuevo al grupo, en orden', () => {
    expect(toggleInGroup(['a'], 'b')).toEqual(['a', 'b'])
  })
  it('quita un punto que ya estaba', () => {
    expect(toggleInGroup(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
  })
  it('no modifica el grupo original', () => {
    const g = ['a']
    toggleInGroup(g, 'b')
    expect(g).toEqual(['a'])
  })
})

describe('pruneGroup', () => {
  it('descarta puntos que ya no existen en el contorno', () => {
    expect(pruneGroup(['a', 'x', 'c'], [pt('a', 0, 0), pt('c', 1, 1)])).toEqual(['a', 'c'])
  })
  it('devuelve el mismo arreglo si no hay nada que quitar (evita renders de más)', () => {
    const g = ['a']
    expect(pruneGroup(g, [pt('a', 0, 0)])).toBe(g)
  })
})

describe('moveGroup', () => {
  const pts = [pt('a', 0, 0), pt('b', 10, 0), pt('c', 10, 10), pt('d', 0, 10)]
  it('mueve solo los puntos del grupo, todos lo mismo', () => {
    const out = moveGroup(pts, ['b', 'c'], -3, 2)
    expect(out.map((p) => [p.x, p.y])).toEqual([[0, 0], [7, 2], [7, 12], [0, 10]])
  })
  it('no cambia el original ni los puntos fuera del grupo (misma referencia)', () => {
    const out = moveGroup(pts, ['b'], 5, 5)
    expect(pts[1]).toEqual(pt('b', 10, 0))
    expect(out[0]).toBe(pts[0])
    expect(out[2]).toBe(pts[2])
  })
  it('conserva tipo y asas de los puntos movidos (las asas son desplazamientos relativos)', () => {
    const handles = { cp1: { x: 2, y: 0 }, cp2: { x: -2, y: 0 } }
    const out = moveGroup([pt('a', 1, 1, { type: 'bezier', handles })], ['a'], 4, 4)
    expect(out[0]).toEqual({ id: 'a', x: 5, y: 5, type: 'bezier', handles })
  })
  it('con un grupo vacío devuelve el contorno tal cual', () => {
    expect(moveGroup(pts, [], 9, 9)).toEqual(pts)
  })
})

describe('lockAxis (Shift): se queda con el eje que más se movió', () => {
  it('más horizontal: solo X', () => {
    expect(lockAxis({ dx: -38, dy: 6 })).toEqual({ dx: -38, dy: 0, axis: 'x' })
  })
  it('más vertical: solo Y', () => {
    expect(lockAxis({ dx: 2, dy: -9 })).toEqual({ dx: 0, dy: -9, axis: 'y' })
  })
  it('empate: horizontal', () => {
    expect(lockAxis({ dx: 5, dy: 5 }).axis).toBe('x')
  })
})

describe('ejes de pantalla vs imagen (la imagen puede estar girada)', () => {
  it.each([0, 90, 180, 270])('screenDeltaToImage e imageDeltaToScreen son inversas a %i°', (rot) => {
    const d = { dx: 7, dy: -3 }
    expect(imageDeltaToScreen(screenDeltaToImage(d, rot), rot)).toEqual(d)
  })
  it('girada 90° un movimiento a la derecha en pantalla es hacia abajo en la imagen', () => {
    expect(screenDeltaToImage({ dx: 10, dy: 0 }, 90)).toEqual({ dx: 0, dy: -10 })
  })
  it.each([0, 90, 180, 270])('imageToStage deshace stageToImageCoords a %i°', (rot) => {
    const p = imageToStage({ x: 120, y: 40 }, 300, 200, rot)
    const back = stageToImageCoords(p.x, p.y, 300, 200, rot)
    expect(back.x).toBeCloseTo(120)
    expect(back.y).toBeCloseTo(40)
  })
})

describe('describeMove: lo que se muestra al usuario, en mm', () => {
  it('X positiva a la derecha, Y positiva hacia arriba, y el total', () => {
    const m = describeMove({ dx: -20, dy: 10 }, 0.3)
    expect(m.xMm).toBeCloseTo(-6)
    expect(m.yMm).toBeCloseTo(-3)
    expect(m.totalMm).toBeCloseTo(Math.hypot(6, 3))
  })
  it('un movimiento hacia arriba en pantalla da Y positiva', () => {
    expect(describeMove({ dx: 0, dy: -10 }, 1).yMm).toBe(10)
  })
  it('sin movimiento: ceros (sin -0)', () => {
    const m = describeMove({ dx: 0, dy: 0 }, 0.5)
    expect(Object.is(m.xMm, 0)).toBe(true)
    expect(Object.is(m.yMm, 0)).toBe(true)
    expect(m.totalMm).toBe(0)
  })
})

describe('formatSignedMm', () => {
  it('lleva el signo y un decimal', () => {
    expect(formatSignedMm(-6)).toBe('\u22126.0')
    expect(formatSignedMm(1.04)).toBe('+1.0')
  })
  it('lo que redondea a cero sale sin signo', () => {
    expect(formatSignedMm(0)).toBe('0.0')
    expect(formatSignedMm(-0.04)).toBe('0.0')
  })
})
