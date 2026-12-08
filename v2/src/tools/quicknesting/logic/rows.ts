// Un solo patrón y un solo ángulo: una fila encajada y repetida hacia arriba. Colocar pieza por
// pieza deja ordenada la fila de abajo y desordena las siguientes.
import { translate } from './geometry'
import type { Poly } from './geometry'

/** Precisión del paso entre piezas y entre filas, en mm. */
const CONTACT = 0.1
/** Desplazamientos laterales que se prueban entre una fila y la siguiente. */
const SHIFTS = 8
/** Avances en que se divide la pieza para buscar el primer hueco libre. */
const SCAN = 60

type Clashes = (candidate: Poly, others: readonly Poly[]) => boolean

/** Menor distancia libre entre 0 y `limit`; `limit` siempre está libre. */
function firstFree(clash: (d: number) => boolean, limit: number, step: number): number {
  let free = step
  while (free < limit && clash(free)) free += step
  free = Math.min(free, limit)
  let blocked = Math.max(0, free - step)
  while (free - blocked > CONTACT) {
    const middle = (blocked + free) / 2
    if (clash(middle)) blocked = middle
    else free = middle
  }
  return free
}

export function rowLayout(poly: Poly, width: number, length: number, gap: number, wanted: number,
  clashes: Clashes, expired: () => boolean): Poly[] {
  const [, , w, h] = poly.bounds
  if (w > width + 1e-7 || h > length + 1e-7 || expired()) return []
  // Paso dentro de la fila: ninguna copia a un múltiplo del paso puede chocar con la primera.
  const pitch = firstFree((d) => {
    for (let k = 1; k * d < w + gap; k++) if (clashes(translate(poly, k * d, 0), [poly])) return true
    return false
  }, w + gap, Math.max(1, w / SCAN))
  const reach = Math.ceil((w + gap) / pitch) + 1
  const line: Poly[] = []
  for (let k = -reach; k <= reach; k++) line.push(translate(poly, k * pitch, 0))

  let best: Poly[] = []
  let bestTop = Infinity
  for (let i = 0; i < SHIFTS && !expired(); i++) {
    const shift = (pitch * i) / SHIFTS
    const rise = firstFree((d) => {
      for (let r = 1; r * d < h + gap; r++) if (clashes(translate(poly, (r * shift) % pitch, r * d), line)) return true
      return false
    }, h + gap, Math.max(1, h / SCAN))
    const spots: Poly[] = []
    for (let r = 0; r * rise + h <= length + 1e-7 && spots.length < wanted; r++) {
      const offset = (r * shift) % pitch
      for (let k = 0; offset + k * pitch + w <= width + 1e-7 && spots.length < wanted; k++) {
        spots.push(translate(poly, offset + k * pitch, r * rise))
      }
    }
    const top = spots.reduce((m, p) => Math.max(m, p.bounds[3]), 0)
    // A igualdad se queda el desplazamiento menor: columnas rectas.
    if (spots.length > best.length || (spots.length === best.length && top < bestTop - CONTACT)) {
      best = spots
      bestTop = top
    }
  }
  return best
}
