import { describe, expect, it } from 'vitest'
import { DELETE_CURSOR, canvasCursor, grabCursor } from './cursors'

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

  it('sobre un elemento arrastrable: mano abierta, y puño cerrado mientras se sostiene', () => {
    expect(grabCursor(false)).toBe('grab')
    expect(grabCursor(true)).toBe('grabbing')
  })
})
