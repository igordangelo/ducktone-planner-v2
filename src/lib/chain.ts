import { cableLengthInches, jackPoint } from './geometry'
import type { SceneItem } from '../store/boardStore'

export type ChainLink = {
  id: string
  brand: string
  name: string
  cableToNextIn: number | null
}

export function orderedChainIds(items: SceneItem[], order: string[]): string[] {
  const allowed = new Set(items.filter((item) => item.kind !== 'board').map((item) => item.id))
  const next = order.filter((id) => allowed.has(id))
  for (const id of allowed) {
    if (!next.includes(id)) next.push(id)
  }
  return next
}

export function buildChain(items: SceneItem[], order: string[]): ChainLink[] {
  const map = new Map(items.filter((item) => item.kind !== 'board').map((item) => [item.id, item]))
  const ids = orderedChainIds(items, order)
  return ids.map((id, index) => {
    const item = map.get(id)!
    const next = map.get(ids[index + 1] ?? '')
    return {
      id,
      brand: item.brand,
      name: item.name,
      cableToNextIn: next ? cableLengthInches(jackPoint(item, 'out'), jackPoint(next, 'in')) : null,
    }
  })
}
