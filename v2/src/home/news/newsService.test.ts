const fs = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` })),
  onSnapshot: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
}))
vi.mock('firebase/firestore', () => fs)
vi.mock('../../auth/firebase', () => ({ db: {} }))

import { clearNews, saveNews, subscribeNews } from './newsService'

const valid = { baseId: 'r1', id: 'r1:1', title: 'Hola', tag: '', items: ['a'], publishedAt: 1, days: 7, visible: true }

beforeEach(() => vi.clearAllMocks())

test('subscribeNews entrega el documento válido y null si no existe o no sirve', async () => {
  const snaps = [
    { exists: () => true, data: () => valid },
    { exists: () => false, data: () => undefined },
    { exists: () => true, data: () => ({ ...valid, days: -3 }) },
  ]
  fs.onSnapshot.mockImplementation((_ref, next: (s: unknown) => void) => {
    snaps.forEach(next)
    return vi.fn()
  })
  const onChange = vi.fn()
  subscribeNews(onChange, vi.fn())
  await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(3))
  expect(onChange.mock.calls.map((c) => c[0])).toEqual([valid, null, null])
  expect(fs.doc).toHaveBeenCalledWith({}, 'announcement', 'current')
})

test('si se cancela antes de cargar Firebase no se suscribe', async () => {
  subscribeNews(vi.fn(), vi.fn())()
  await new Promise((r) => setTimeout(r, 0))
  expect(fs.onSnapshot).not.toHaveBeenCalled()
})

test('subscribeNews pasa los errores al callback', async () => {
  fs.onSnapshot.mockImplementation((_ref, _next, error: (e: unknown) => void) => {
    error(new Error('permission-denied'))
    return vi.fn()
  })
  const onError = vi.fn()
  subscribeNews(vi.fn(), onError)
  await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(expect.any(Error)))
})

test('saveNews escribe announcement/current y clearNews lo borra', async () => {
  fs.setDoc.mockResolvedValue(undefined)
  fs.deleteDoc.mockResolvedValue(undefined)
  await saveNews(valid)
  expect(fs.setDoc).toHaveBeenCalledWith({ path: 'announcement/current' }, valid)
  await clearNews()
  expect(fs.deleteDoc).toHaveBeenCalledWith({ path: 'announcement/current' })
})
