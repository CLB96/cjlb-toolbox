import { newsSpan } from './useNewsSpan'

test.each([
  [3, 7, 2], // el caso real: 7 herramientas en 3 columnas dejan 2 libres
  [3, 6, null], // fila completa: sin hueco
  [3, 8, null], // un solo hueco no alcanza para la imagen y la burbuja
  [4, 7, null],
  [4, 6, 2],
  [4, 5, 3],
  [2, 7, null],
  [1, 7, null],
])('con %i columnas y %i tarjetas ocupa %s', (columns, cards, expected) => {
  expect(newsSpan(columns, cards)).toBe(expected)
})
