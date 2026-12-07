// Varias capas con cantidades distintas por patrón. Las capas apiladas se cortan juntas, así que
// cada grupo es un solo acomodo repetido: se busca el menor número de capas en el que cabe
// floor(cantidad / capas) de cada patrón, y lo que no completa se acomoda aparte.
import type { NestResult, Piece } from './types'

export interface Stack {
  template: NestResult
  layers: number
  ids: string[]
}

/** Acomodo de una capa con esas cantidades, o null si no caben todas. */
export type TryLayer = (pieces: Piece[], counts: Record<string, number>) => NestResult | null

function smallestStack(pieces: Piece[], rest: Map<string, number>, tryLayer: TryLayer): Stack | null {
  let low = 1
  let high = Math.max(...pieces.map((p) => rest.get(p.id) ?? 0))
  let best: Stack | null = null
  while (low <= high) {
    const layers = Math.floor((low + high) / 2)
    const counts: Record<string, number> = {}
    for (const p of pieces) counts[p.id] = Math.floor((rest.get(p.id) ?? 0) / layers)
    const used = pieces.filter((p) => counts[p.id] > 0)
    const template = tryLayer(used, counts)
    if (template) {
      best = { template, layers, ids: used.map((p) => p.id) }
      high = layers - 1
    } else {
      low = layers + 1
    }
  }
  return best
}

export function mixedStacks(pieces: Piece[], wanted: Record<string, number>, omitRemainder: boolean,
  tryLayer: TryLayer): Stack[] {
  const rest = new Map(pieces.map((p) => [p.id, wanted[p.id]]))
  const unfit = new Set<string>()
  const stacks: Stack[] = []
  for (;;) {
    const pending = pieces.filter((p) => !unfit.has(p.id) && (rest.get(p.id) ?? 0) > 0)
    if (!pending.length) break
    let stack = smallestStack(pending, rest, tryLayer)
    if (!stack) {
      // No caben juntas ni una vez: se corta aparte la de mayor cantidad.
      const first = pending.reduce((a, b) => ((rest.get(b.id) ?? 0) > (rest.get(a.id) ?? 0) ? b : a))
      stack = smallestStack([first], rest, tryLayer)
      if (!stack) {
        unfit.add(first.id)
        continue
      }
    }
    stacks.push(stack)
    for (const p of stack.template.placements) rest.set(p.id, (rest.get(p.id) ?? 0) - stack.layers)
    if (omitRemainder) break
  }
  return stacks
}
