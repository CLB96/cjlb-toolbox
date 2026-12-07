// Encaje por contorno: desliza una pieza ya factible hacia abajo y a la izquierda hasta tocar
// a sus vecinas o el borde. El acomodo por cajas envolventes deja huecos que así se cierran.
import { translate } from './geometry'
import type { Poly } from './geometry'

/** Menor avance que merece moverse, en mm; evita mover por redondeo lo que ya está en contacto. */
const MIN_MOVE = 0.05
const ROUNDS = 6
/** Precisión del contacto, en mm. */
const CONTACT = 0.1

/** Mayor avance libre en (dx, dy) sin pasar de `limit`. */
function reach(poly: Poly, dx: number, dy: number, limit: number, step: number, free: (p: Poly) => boolean): number {
  const at = (d: number) => free(translate(poly, dx * d, dy * d))
  let done = 0
  while (done < limit) {
    const next = Math.min(done + step, limit)
    if (!at(next)) {
      let blocked = next
      while (blocked - done > CONTACT) {
        const middle = (done + blocked) / 2
        if (at(middle)) done = middle
        else blocked = middle
      }
      break
    }
    done = next
  }
  return done
}

export function settle(poly: Poly, free: (p: Poly) => boolean): Poly {
  const [a, b, c, d] = poly.bounds
  const step = Math.max(1, Math.min(c - a, d - b) / 10)
  let current = poly
  for (let round = 0; round < ROUNDS; round++) {
    let moved = false
    for (const [dx, dy] of [[0, -1], [-1, 0]]) {
      const limit = Math.max(0, current.bounds[dx ? 0 : 1])
      const distance = reach(current, dx, dy, limit, step, free)
      if (distance < MIN_MOVE) continue
      current = translate(current, dx * distance, dy * distance)
      moved = true
    }
    if (!moved) break
  }
  return current
}

/** Columnas desde las que se deja caer la pieza. */
const COLUMNS = 8

type Spot = [number, Poly]

/** Más abajo gana; a igual altura, la que queda más a la izquierda. */
function lower(p: Poly, q: Poly): boolean {
  for (const i of [3, 1, 0]) if (Math.abs(p.bounds[i] - q.bounds[i]) > MIN_MOVE) return p.bounds[i] < q.bounds[i]
  return false
}

/**
 * Mejor sitio encajado: la primera posición por cajas (si hay) ya deslizada, contra la misma
 * pieza dejada caer desde encima de lo colocado en varias columnas. La caída alcanza sitios que
 * por cajas quedan fuera del largo.
 */
export function nestle(shapes: readonly Spot[], first: Spot | null, placed: readonly Poly[], gap: number,
  width: number, length: number, free: (p: Poly) => boolean, expired: () => boolean): Spot | null {
  let best: Spot | null = first ? [first[0], settle(first[1], free)] : null
  for (const [angle, poly] of shapes) {
    const room = width - poly.bounds[2]
    if (room < -1e-7) continue
    const columns = room > MIN_MOVE ? COLUMNS : 0
    for (let i = 0; i <= columns && !expired(); i++) {
      const x = columns ? (room * i) / columns : 0
      // Cae de una vez hasta encima de las cajas de esa columna; de ahí sigue por contorno.
      let above = 0
      for (const { bounds } of placed) {
        if (bounds[2] + gap > x && bounds[0] < x + poly.bounds[2] + gap) above = Math.max(above, bounds[3] + gap)
      }
      const spot = settle(translate(poly, x, above), free)
      if (spot.bounds[3] <= length + 1e-7 && (!best || lower(spot, best[1]))) best = [angle, spot]
    }
  }
  return best
}
