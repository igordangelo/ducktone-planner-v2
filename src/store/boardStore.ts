import { temporal } from 'zundo'
import { create } from 'zustand'
import { orderedChainIds } from '../lib/chain'

export type ItemKind = 'pedal' | 'board' | 'custom'

export type SceneItem = {
  id: string
  kind: ItemKind
  image: string
  brand: string
  name: string
  width: number
  height: number
  x: number
  y: number
  rotation: number
  z: number
  color?: string
}

export type BoardSnapshot = {
  projectName: string
  items: SceneItem[]
  signalOrder: string[]
  showCables: boolean
}

export type GearInput = {
  kind: ItemKind
  image: string
  brand: string
  name: string
  width: number
  height: number
  color?: string
}

type HistorySlice = {
  projectName: string
  items: SceneItem[]
  signalOrder: string[]
}

type BoardState = BoardSnapshot & {
  selectedId: string | null
  select: (id: string | null) => void
  setProjectName: (name: string) => void
  setShowCables: (value: boolean) => void
  addGear: (gear: GearInput, at: { x: number; y: number }) => string
  moveItem: (id: string, x: number, y: number) => void
  rotateItem: (id: string) => void
  duplicateItem: (id: string) => string | null
  deleteItem: (id: string) => void
  bringForward: (id: string) => void
  sendBackward: (id: string) => void
  moveInChain: (id: string, direction: -1 | 1) => void
  hydrate: (snapshot: BoardSnapshot) => void
  clearBoard: () => void
}

const EMPTY_NAME = 'Pedalboard sem nome'

function round3(value: number): number {
  return Math.round(value * 1000) / 1000
}

function clampPos(value: number): number {
  return round3(Math.max(-4, Math.min(150, value)))
}

function historyOf(state: BoardState): HistorySlice {
  return {
    projectName: state.projectName,
    items: state.items,
    signalOrder: state.signalOrder,
  }
}

function nudge(items: SceneItem[], x: number, y: number): { x: number; y: number } {
  let px = x
  let py = y
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const blocked = items.some((item) => Math.abs(item.x - px) < 0.2 && Math.abs(item.y - py) < 0.2)
    if (!blocked) return { x: px, y: py }
    px += 1.6
    py += 0.25
  }
  return { x: px, y: py }
}

export const useBoard = create<BoardState>()(
  temporal(
    (set, get) => ({
      projectName: EMPTY_NAME,
      items: [],
      signalOrder: [],
      showCables: false,
      selectedId: null,
      select: (id) => set({ selectedId: id }),
      setProjectName: (name) => set({ projectName: name.trim().slice(0, 80) || EMPTY_NAME }),
      setShowCables: (value) => set({ showCables: value }),
      addGear: (gear, at) => {
        const id = crypto.randomUUID()
        let items = get().items
        if (gear.kind === 'board') items = items.filter((item) => item.kind !== 'board')
        const spot = nudge(items, at.x, at.y)
        const maxZ = items.reduce((max, item) => Math.max(max, item.z), 0)
        const item: SceneItem = {
          id,
          kind: gear.kind,
          image: gear.image,
          brand: gear.brand.trim(),
          name: gear.name.trim() || 'Item',
          width: gear.width,
          height: gear.height,
          x: clampPos(spot.x),
          y: clampPos(spot.y),
          rotation: 0,
          z: gear.kind === 'board' ? 0 : maxZ + 1,
          color: gear.color,
        }
        const merged = [...items, item]
        set({
          items: merged,
          signalOrder: orderedChainIds(merged, get().signalOrder),
          selectedId: id,
        })
        return id
      },
      moveItem: (id, x, y) => {
        set({
          items: get().items.map((item) =>
            item.id === id ? { ...item, x: clampPos(x), y: clampPos(y) } : item,
          ),
        })
      },
      rotateItem: (id) => {
        set({
          items: get().items.map((item) =>
            item.id === id ? { ...item, rotation: (item.rotation + 90) % 360 } : item,
          ),
        })
      },
      duplicateItem: (id) => {
        const source = get().items.find((item) => item.id === id)
        if (!source || source.kind === 'board') return null
        const copyId = crypto.randomUUID()
        const maxZ = get().items.reduce((max, item) => Math.max(max, item.z), 0)
        const copy: SceneItem = {
          ...source,
          id: copyId,
          x: clampPos(source.x + 0.6),
          y: clampPos(source.y + 0.45),
          z: maxZ + 1,
        }
        const merged = [...get().items, copy]
        const order = get().signalOrder.flatMap((entry) => (entry === id ? [entry, copyId] : [entry]))
        set({
          items: merged,
          signalOrder: orderedChainIds(merged, order),
          selectedId: copyId,
        })
        return copyId
      },
      deleteItem: (id) => {
        const items = get().items.filter((item) => item.id !== id)
        set({
          items,
          signalOrder: orderedChainIds(items, get().signalOrder),
          selectedId: get().selectedId === id ? null : get().selectedId,
        })
      },
      bringForward: (id) => {
        const items = get().items
        const maxZ = items.reduce((max, item) => Math.max(max, item.z), 0)
        set({
          items: items.map((item) => (item.id === id && item.kind !== 'board' ? { ...item, z: maxZ + 1 } : item)),
        })
      },
      sendBackward: (id) => {
        const items = get().items
        const pedals = items.filter((item) => item.kind !== 'board')
        const minZ = pedals.reduce((min, item) => Math.min(min, item.z), 1)
        set({
          items: items.map((item) => (item.id === id && item.kind !== 'board' ? { ...item, z: minZ - 1 } : item)),
        })
      },
      moveInChain: (id, direction) => {
        const order = orderedChainIds(get().items, get().signalOrder)
        const index = order.indexOf(id)
        const target = index + direction
        if (index < 0 || target < 0 || target >= order.length) return
        const next = order.slice()
        const [row] = next.splice(index, 1)
        next.splice(target, 0, row)
        set({ signalOrder: next })
      },
      hydrate: (snapshot) => {
        useBoard.temporal.getState().pause()
        const items = snapshot.items ?? []
        set({
          projectName: snapshot.projectName?.trim() || EMPTY_NAME,
          items,
          signalOrder: orderedChainIds(items, snapshot.signalOrder ?? []),
          showCables: Boolean(snapshot.showCables),
          selectedId: null,
        })
        useBoard.temporal.getState().clear()
        useBoard.temporal.getState().resume()
      },
      clearBoard: () => {
        set({
          projectName: EMPTY_NAME,
          items: [],
          signalOrder: [],
          showCables: false,
          selectedId: null,
        })
      },
    }),
    {
      limit: 100,
      partialize: historyOf,
      equality: (past, current) => JSON.stringify(past) === JSON.stringify(current),
    },
  ),
)

export function readSnapshot(): BoardSnapshot {
  const state = useBoard.getState()
  return {
    projectName: state.projectName,
    items: state.items,
    signalOrder: state.signalOrder,
    showCables: state.showCables,
  }
}
