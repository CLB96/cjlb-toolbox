import { daysLeft, endsAt, hasSeen, isExpired, isShown, linesToItems, markSeen, parseNewsDoc, resolveNews, type NewsDoc } from './news'
import { RELEASE_NEWS, type ReleaseNews } from './whatsNew'

const DAY = 86_400_000
const release: ReleaseNews = { ...RELEASE_NEWS, id: 'r1', publishedAt: '2026-12-05', days: 14 }
const published = Date.parse('2026-12-05T00:00:00')
const doc = (over: Partial<NewsDoc> = {}): NewsDoc => ({
  baseId: 'r1',
  id: 'r1:1',
  title: 'Hola',
  tag: '',
  items: ['Algo nuevo'],
  publishedAt: published,
  days: 7,
  visible: true,
  ...over,
})

describe('resolveNews', () => {
  test('sin texto del admin usa la novedad de la versión en el idioma pedido', () => {
    const es = resolveNews(release, null, 'es')
    const en = resolveNews(release, null, 'en')
    expect(es).toMatchObject({ id: 'r1', days: 14, visible: true, custom: false, publishedAt: published })
    expect(es.items).toEqual(release.items.es)
    expect(en.items).toEqual(release.items.en)
    expect(es.title).toBe(release.title.es)
  })

  test('el texto del admin de esta versión reemplaza al de la versión', () => {
    const n = resolveNews(release, doc(), 'es')
    expect(n).toMatchObject({ id: 'r1:1', items: ['Algo nuevo'], days: 7, custom: true })
  })

  test('el texto del admin de una versión anterior se ignora', () => {
    const n = resolveNews(release, doc({ baseId: 'vieja' }), 'es')
    expect(n.custom).toBe(false)
    expect(n.id).toBe('r1')
  })
})

describe('caducidad', () => {
  const n = resolveNews(release, null, 'es')

  test('se muestra durante los días indicados y se oculta al cumplirse el plazo', () => {
    expect(isShown(n, published + 13 * DAY + 3_600_000)).toBe(true)
    expect(isShown(n, published + 14 * DAY)).toBe(false)
    expect(isExpired(n, published + 14 * DAY)).toBe(true)
  })

  test('con 0 días no caduca nunca', () => {
    const forever = { ...n, days: 0 }
    expect(endsAt(forever)).toBeNull()
    expect(daysLeft(forever, published + 900 * DAY)).toBeNull()
    expect(isShown(forever, published + 900 * DAY)).toBe(true)
  })

  test('quitado a mano no se muestra aunque no haya caducado', () => {
    expect(isShown({ ...n, visible: false }, published)).toBe(false)
  })

  test('daysLeft cuenta días enteros y nunca baja de 1 mientras sea visible', () => {
    expect(daysLeft(n, published)).toBe(14)
    expect(daysLeft(n, published + 13 * DAY + 3_600_000)).toBe(1)
  })
})

describe('parseNewsDoc', () => {
  test('acepta un documento completo', () => {
    expect(parseNewsDoc(doc())).toEqual(doc())
  })

  test.each([
    ['sin novedades', { items: [] }],
    ['demasiadas novedades', { items: Array(7).fill('x') }],
    ['novedad vacía', { items: ['  '] }],
    ['novedad demasiado larga', { items: ['x'.repeat(201)] }],
    ['días negativos', { days: -1 }],
    ['días no enteros', { days: 1.5 }],
    ['días fuera de rango', { days: 366 }],
    ['visible no booleano', { visible: 'si' }],
    ['fecha no numérica', { publishedAt: 'ayer' }],
    ['título demasiado largo', { title: 'x'.repeat(81) }],
  ])('rechaza %s', (_name, over) => {
    expect(parseNewsDoc({ ...doc(), ...over })).toBeUndefined()
  })

  test('rechaza lo que no es un objeto', () => {
    expect(parseNewsDoc(null)).toBeUndefined()
    expect(parseNewsDoc('texto')).toBeUndefined()
  })
})

test('linesToItems recorta, descarta líneas vacías y conserva el orden', () => {
  expect(linesToItems('  uno \n\n dos\n   \ntres')).toEqual(['uno', 'dos', 'tres'])
})

describe('visto', () => {
  beforeEach(() => localStorage.clear())

  test('marcar visto es por usuario y por anuncio', () => {
    expect(hasSeen('u1', 'r1')).toBe(false)
    markSeen('u1', 'r1')
    expect(hasSeen('u1', 'r1')).toBe(true)
    expect(hasSeen('u2', 'r1')).toBe(false)
    expect(hasSeen('u1', 'r2')).toBe(false)
  })
})
