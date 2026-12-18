import { afterEach, describe, expect, it } from 'vitest'
import { loadDxfVersion, saveDxfVersion } from './dxfPrefs'

afterEach(() => localStorage.clear())

describe('dxfPrefs', () => {
  it('sin valor guardado devuelve R12', () => {
    expect(loadDxfVersion()).toBe('R12')
  })

  it('devuelve la versión guardada', () => {
    saveDxfVersion('2007')
    expect(loadDxfVersion()).toBe('2007')
  })

  it('un valor inválido o corrupto da R12', () => {
    localStorage.setItem('vz.dxfVersion', '1999')
    expect(loadDxfVersion()).toBe('R12')
  })

  it('si el almacenamiento falla no lanza y da R12', () => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = () => { throw new Error('bloqueado') }
    try {
      expect(loadDxfVersion()).toBe('R12')
    } finally {
      Storage.prototype.getItem = original
    }
  })
})
