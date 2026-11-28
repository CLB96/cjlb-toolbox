import { createVectorizrStore, snapshotOf, type LoadedImage } from './store'
import type { ContourPoint } from './types'

const photo = (tag: string): LoadedImage => ({ blob: new Blob([tag]), image: new Image() })
const pt = (id: string): ContourPoint => ({ id, x: 1, y: 2, type: 'line' })

function withWork() {
  const api = createVectorizrStore()
  api.getState().setImage(photo('subida'), 400, 300)
  api.getState().setScaleRef({ p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 }, realValue: 10, unit: 'mm' }, 1.5)
  api.getState().setContourPoints([pt('a'), pt('b'), pt('c')])
  api.getState().setImageRotation(90)
  return api
}

describe('corregir perspectiva en el store', () => {
  it('aplicar cambia la foto, guarda la original y descarta lo medido sobre la anterior', () => {
    const api = withWork()
    const original = { blob: new Blob(['original']), width: 400, height: 300 }
    api.getState().applyPerspective(photo('recta'), 520, 380, original)
    const s = api.getState()
    expect([s.imageWidth, s.imageHeight]).toEqual([520, 380])
    expect(s.original).toBe(original)
    expect(s.scaleRef).toBeNull()
    expect(s.scaleFactor).toBe(0)
    expect(s.contourPoints).toEqual([])
    expect(s.imageRotation).toBe(0)
    expect(s.pieces).toHaveLength(1)
  })

  it('al aplicar otra vez se conserva la primera original (la subida), no la ya enderezada', () => {
    const api = withWork()
    const first = { blob: new Blob(['primera']), width: 400, height: 300 }
    api.getState().applyPerspective(photo('r1'), 500, 400, first)
    api.getState().applyPerspective(photo('r2'), 510, 410, { blob: new Blob(['r1']), width: 500, height: 400 })
    expect(api.getState().original).toBe(first)
  })

  it('quitar vuelve a la foto original y la olvida', () => {
    const api = withWork()
    api.getState().applyPerspective(photo('recta'), 520, 380, { blob: new Blob(['o']), width: 400, height: 300 })
    const back = photo('vuelta')
    api.getState().removePerspective(back, 400, 300)
    const s = api.getState()
    expect(s.image).toBe(back)
    expect([s.imageWidth, s.imageHeight]).toEqual([400, 300])
    expect(s.original).toBeNull()
  })

  it('subir otra foto olvida la original de la corrección anterior', () => {
    const api = withWork()
    api.getState().applyPerspective(photo('recta'), 520, 380, { blob: new Blob(['o']), width: 400, height: 300 })
    api.getState().setImage(photo('nueva'), 800, 600)
    expect(api.getState().original).toBeNull()
  })

  it('la original no se guarda en la sesión (solo la foto actual)', () => {
    const api = withWork()
    api.getState().applyPerspective(photo('recta'), 520, 380, { blob: new Blob(['o']), width: 400, height: 300 })
    expect(snapshotOf(api.getState())).not.toHaveProperty('original')
  })
})
