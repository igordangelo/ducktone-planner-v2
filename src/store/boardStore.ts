import { temporal } from 'zundo'
import { create } from 'zustand'
import { orderedChainIds } from '../lib/chain'
import { aabb } from '../lib/geometry'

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
  flipX?: boolean
  locked?: boolean
  groupId?: string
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
  selectedIds: string[]
  lastNudgeAt: number
  select: (id: string | null, additive?: boolean) => void
  selectMany: (ids: string[], additive?: boolean) => void
  selectAll: () => void
  setProjectName: (name: string) => void
  setShowCables: (value: boolean) => void
  addGear: (gear: GearInput, at: { x: number; y: number }) => string
  moveItem: (id: string, x: number, y: number) => void
  moveBy: (ids: string[], dx: number, dy: number) => void
  nudgeSelected: (dx: number, dy: number) => void
  rotateItem: (id: string) => void
  rotateSelected: () => void
  flipSelected: () => void
  duplicateItem: (id: string) => string | null
  duplicateSelected: () => void
  deleteItem: (id: string) => void
  deleteSelected: () => void
  bringForward: (id: string) => void
  sendBackward: (id: string) => void
  bringToFront: () => void
  sendToBack: () => void
  toggleLock: () => void
  toggleGroup: () => void
  distributeSelected: () => void
  spaceSelected: (gap: number) => void
  replaceItem: (id: string, gear: GearInput) => void
  updateItem: (id: string, patch: Partial<Pick<SceneItem, 'name' | 'brand' | 'width' | 'height' | 'color'>>) => void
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
      selectedIds: [],
      lastNudgeAt: 0,
      select: (id, additive = false) => {
        if (!id) {
          set({ selectedId: null, selectedIds: [] })
          return
        }
        const ids = mates(get().items, [id])
        if (!additive) {
          set({ selectedId: id, selectedIds: ids })
          return
        }
        const current = get().selectedIds
        const allIn = ids.every((entry) => current.includes(entry))
        const next = allIn ? current.filter((entry) => !ids.includes(entry)) : [...new Set([...current, ...ids])]
        set({ selectedIds: next, selectedId: next.at(-1) ?? null })
      },
      selectMany: (ids, additive = false) => {
        const all = mates(get().items, ids)
        const next = additive ? [...new Set([...get().selectedIds, ...all])] : all
        set({ selectedIds: next, selectedId: next.at(-1) ?? null })
      },
      selectAll: () => {
        const ids = get().items.map((item) => item.id)
        set({ selectedIds: ids, selectedId: ids.at(-1) ?? null })
      },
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
          selectedIds: [id],
        })
        return id
      },
      moveItem: (id, x, y) => {
        const item = get().items.find((entry) => entry.id === id)
        if (!item || item.locked) return
        set({
          items: get().items.map((entry) =>
            entry.id === id ? { ...entry, x: clampPos(x), y: clampPos(y) } : entry,
          ),
        })
      },
      moveBy: (ids, dx, dy) => {
        const chosen = new Set(ids)
        set({
          items: get().items.map((item) =>
            chosen.has(item.id) && !item.locked
              ? { ...item, x: clampPos(item.x + dx), y: clampPos(item.y + dy) }
              : item,
          ),
        })
      },
      nudgeSelected: (dx, dy) => {
        const now = Date.now()
        const burst = now - get().lastNudgeAt < 600
        const apply = () =>
          set({
            lastNudgeAt: now,
            items: get().items.map((item) =>
              get().selectedIds.includes(item.id) && !item.locked
                ? { ...item, x: clampPos(item.x + dx), y: clampPos(item.y + dy) }
                : item,
            ),
          })
        if (burst) useBoard.temporal.getState().pause()
        apply()
        if (burst) useBoard.temporal.getState().resume()
      },
      rotateItem: (id) => {
        set({
          items: get().items.map((item) =>
            item.id === id && !item.locked ? { ...item, rotation: (item.rotation + 90) % 360 } : item,
          ),
        })
      },
      rotateSelected: () => {
        const ids = new Set(get().selectedIds)
        set({
          items: get().items.map((item) =>
            ids.has(item.id) && !item.locked ? { ...item, rotation: (item.rotation + 90) % 360 } : item,
          ),
        })
      },
      flipSelected: () => {
        const ids = new Set(get().selectedIds)
        set({
          items: get().items.map((item) =>
            ids.has(item.id) && !item.locked ? { ...item, flipX: !item.flipX } : item,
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
          selectedIds: [copyId],
        })
        return copyId
      },
      duplicateSelected: () => {
        const picked = get().items.filter((item) => get().selectedIds.includes(item.id) && item.kind !== 'board')
        if (!picked.length) return
        const maxZ = get().items.reduce((max, item) => Math.max(max, item.z), 0)
        const copies = picked.map((item, index) => ({
          ...item,
          id: crypto.randomUUID(),
          x: clampPos(item.x + 0.6),
          y: clampPos(item.y + 0.45),
          z: maxZ + 1 + index,
          locked: false,
          groupId: undefined,
        }))
        const merged = [...get().items, ...copies]
        set({
          items: merged,
          signalOrder: orderedChainIds(merged, [...get().signalOrder, ...copies.map((item) => item.id)]),
          selectedId: copies.at(-1)?.id ?? null,
          selectedIds: copies.map((item) => item.id),
        })
      },
      deleteItem: (id) => {
        const items = get().items.filter((item) => item.id !== id)
        const selectedIds = get().selectedIds.filter((entry) => entry !== id)
        set({
          items,
          signalOrder: orderedChainIds(items, get().signalOrder),
          selectedIds,
          selectedId: selectedIds.at(-1) ?? null,
        })
      },
      deleteSelected: () => {
        const drop = new Set(get().selectedIds)
        const items = get().items.filter((item) => !drop.has(item.id))
        set({
          items,
          signalOrder: orderedChainIds(items, get().signalOrder),
          selectedId: null,
          selectedIds: [],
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
      bringToFront: () => {
        const ids = new Set(get().selectedIds)
        const rest = get().items.filter((item) => !ids.has(item.id))
        const picked = get().items.filter((item) => ids.has(item.id) && item.kind !== 'board')
        const boards = get().items.filter((item) => ids.has(item.id) && item.kind === 'board')
        set({ items: [...boards, ...rest.filter((item) => item.kind !== 'board' || !ids.has(item.id)), ...picked].map((item, index) => ({ ...item, z: item.kind === 'board' ? 0 : index + 1 })) })
      },
      sendToBack: () => {
        const ids = new Set(get().selectedIds)
        const picked = get().items.filter((item) => ids.has(item.id) && item.kind !== 'board')
        const rest = get().items.filter((item) => !ids.has(item.id))
        set({ items: [...get().items.filter((item) => item.kind === 'board'), ...picked, ...rest.filter((item) => item.kind !== 'board')].map((item, index) => ({ ...item, z: item.kind === 'board' ? 0 : index + 1 })) })
      },
      toggleLock: () => {
        const ids = new Set(get().selectedIds)
        const picked = get().items.filter((item) => ids.has(item.id))
        if (!picked.length) return
        const lock = !picked.every((item) => item.locked)
        set({ items: get().items.map((item) => (ids.has(item.id) ? { ...item, locked: lock } : item)) })
      },
      toggleGroup: () => {
        const ids = new Set(get().selectedIds)
        const picked = get().items.filter((item) => ids.has(item.id))
        if (picked.length < 2) return
        const grouped = picked.every((item) => item.groupId && item.groupId === picked[0].groupId)
        const groupId = crypto.randomUUID()
        set({
          items: get().items.map((item) => {
            if (!ids.has(item.id)) return item
            if (grouped) {
              const { groupId: _drop, ...rest } = item
              return rest
            }
            return { ...item, groupId }
          }),
        })
      },
      distributeSelected: () => {
        const picked = get().items.filter((item) => get().selectedIds.includes(item.id) && !item.locked)
        if (picked.length < 3) return
        const sorted = picked.map((item) => ({ item, box: aabb(item) })).sort((a, b) => a.box.x - b.box.x)
        const first = sorted[0].box.x
        const last = sorted[sorted.length - 1].box.x + sorted[sorted.length - 1].box.w
        const widths = sorted.reduce((sum, entry) => sum + entry.box.w, 0)
        const gap = (last - first - widths) / (sorted.length - 1)
        const shift = new Map<string, number>()
        let cursor = first
        for (const entry of sorted) {
          shift.set(entry.item.id, cursor - entry.box.x)
          cursor += entry.box.w + gap
        }
        set({
          items: get().items.map((item) => (shift.has(item.id) ? { ...item, x: clampPos(item.x + (shift.get(item.id) ?? 0)) } : item)),
        })
      },
      spaceSelected: (gap) => {
        const picked = get().items.filter((item) => get().selectedIds.includes(item.id) && !item.locked)
        if (picked.length < 2 || gap < 0) return
        const sorted = picked.map((item) => ({ item, box: aabb(item) })).sort((a, b) => a.box.x - b.box.x)
        const shift = new Map<string, number>()
        let cursor = sorted[0].box.x
        for (const entry of sorted) {
          shift.set(entry.item.id, cursor - entry.box.x)
          cursor += entry.box.w + gap
        }
        set({
          items: get().items.map((item) => (shift.has(item.id) ? { ...item, x: clampPos(item.x + (shift.get(item.id) ?? 0)) } : item)),
        })
      },
      replaceItem: (id, gear) => {
        const old = get().items.find((item) => item.id === id)
        if (!old || old.locked) return
        const cx = old.x + old.width / 2
        const cy = old.y + old.height / 2
        set({
          items: get().items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  kind: gear.kind,
                  image: gear.image,
                  brand: gear.brand,
                  name: gear.name,
                  width: gear.width,
                  height: gear.height,
                  color: gear.color,
                  x: clampPos(cx - gear.width / 2),
                  y: clampPos(cy - gear.height / 2),
                }
              : item,
          ),
        })
      },
      updateItem: (id, patch) => {
        const old = get().items.find((item) => item.id === id)
        if (!old || old.locked) return
        const width = patch.width ?? old.width
        const height = patch.height ?? old.height
        const cx = old.x + old.width / 2
        const cy = old.y + old.height / 2
        set({
          items: get().items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  ...patch,
                  width,
                  height,
                  x: clampPos(cx - width / 2),
                  y: clampPos(cy - height / 2),
                }
              : item,
          ),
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
          selectedIds: [],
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
          selectedIds: [],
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

function mates(items: SceneItem[], ids: string[]): string[] {
  const groups = new Set(items.filter((item) => ids.includes(item.id) && item.groupId).map((item) => item.groupId))
  if (!groups.size) return ids
  return items.filter((item) => ids.includes(item.id) || (item.groupId && groups.has(item.groupId))).map((item) => item.id)
}

export function readSnapshot(): BoardSnapshot {
  const state = useBoard.getState()
  return {
    projectName: state.projectName,
    items: state.items,
    signalOrder: state.signalOrder,
    showCables: state.showCables,
  }
}
