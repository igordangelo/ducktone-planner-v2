import type { Unit } from '../../shared/format'
import type { BoardSnapshot } from '../store/boardStore'

const KEY = 'ducktone-planner-v1'

export type PersistedBoard = {
  v: 1
  unit: Unit
  snap: boolean
  snapshot: BoardSnapshot
}

export function loadLocal(): PersistedBoard | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<PersistedBoard>
    if (data.v !== 1 || !data.snapshot || !Array.isArray(data.snapshot.items)) return null
    return {
      v: 1,
      unit: data.unit === 'in' ? 'in' : 'mm',
      snap: data.snap !== false,
      snapshot: {
        projectName: String(data.snapshot.projectName || 'Pedalboard sem nome'),
        items: data.snapshot.items,
        signalOrder: Array.isArray(data.snapshot.signalOrder) ? data.snapshot.signalOrder : [],
        showCables: Boolean(data.snapshot.showCables),
      },
    }
  } catch {
    return null
  }
}

export function saveLocal(board: PersistedBoard): void {
  localStorage.setItem(KEY, JSON.stringify(board))
}
