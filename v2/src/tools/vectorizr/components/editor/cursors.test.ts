import { describe, expect, it } from 'vitest'
import { DELETE_CURSOR, HOLD_CURSOR, HOLD_HOTSPOT, ROTATE_CURSOR, applyCursor, canvasCursor, grabCursor, holdCursorFor } from './cursors'

describe('cursores del editor', () => {
  it('Seleccionar: mano abierta y puño cerrado al arrastrar la vista', () => {
    expect(canvasCursor('select')).toBe('grab')
    expect(canvasCursor('select', true)).toBe('grabbing')
  })

  it('Editar punto no promete arrastrar la vista (sin mano en el lienzo vacío)', () => {
    expect(canvasCursor('edit-point')).toBe('default')
    expect(canvasCursor('edit-point', true)).toBe('default')
  })

  it('Eliminar punto usa su propio cursor (X roja), no la cruz de agregar', () => {
    expect(canvasCursor('delete-point')).toBe(DELETE_CURSOR)
    expect(DELETE_CURSOR).toMatch(/^url\("data:image\/svg\+xml,.+"\) 14 14, pointer$/)
    expect(canvasCursor('add-point')).toBe('crosshair')
    expect(canvasCursor('add-point')).not.toBe(canvasCursor('delete-point'))
  })

  it('sobre un elemento arrastrable: mano abierta, y el cursor de pellizco mientras se sostiene', () => {
    expect(grabCursor(false)).toBe('grab')
    expect(grabCursor(true)).toBe(HOLD_CURSOR)
  })

  it('el cursor de pellizco es una imagen con su punto caliente en el centro de la cruz y respaldo si no carga', () => {
    expect(HOLD_HOTSPOT).toEqual({ x: 14, y: 27 })
    expect(HOLD_CURSOR).toMatch(/^url\(".+"\) 14 27, grabbing$/)
  })

  it('con Ctrl (girar un notch) no se usa la mano con cruz', () => {
    expect(holdCursorFor(false)).toBe(HOLD_CURSOR)
    expect(holdCursorFor(true)).toBe(ROTATE_CURSOR)
    expect(ROTATE_CURSOR).not.toBe(HOLD_CURSOR)
    expect(ROTATE_CURSOR).toMatch(/^url\("data:image\/svg\+xml,.+"\) 18 18, grabbing$/)
  })

  it('applyCursor deja el cursor puesto (versión 2× si el navegador la entiende, si no la 1×)', () => {
    const el = document.createElement('div')
    applyCursor(el, HOLD_CURSOR)
    expect(el.style.cursor).toMatch(/^(url|image-set)\(/)
    applyCursor(el, 'grab')
    expect(el.style.cursor).toBe('grab')
    applyCursor(el, '')
    expect(el.style.cursor).toBe('')
  })
})
