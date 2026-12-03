import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import type { BoardSnapshot, ItemKind, SceneItem } from '../store/boardStore'

type PackedItem = {
  id: string
  k: ItemKind
  i: string
  b: string
  n: string
  w: number
  h: number
  x: number
  y: number
  r: number
  z: number
  c?: string
  f?: boolean
  l?: boolean
  g?: string
}

type Packed = {
  v: 1
  name: string
  cables: boolean
  items: PackedItem[]
  order: string[]
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function encodeShare(snapshot: BoardSnapshot): string {
  const packed: Packed = {
    v: 1,
    name: snapshot.projectName,
    cables: snapshot.showCables,
    order: snapshot.signalOrder,
    items: snapshot.items.map((item) => ({
      id: item.id,
      k: item.kind,
      i: item.image,
      b: item.brand,
      n: item.name,
      w: round(item.width),
      h: round(item.height),
      x: round(item.x),
      y: round(item.y),
      r: item.rotation,
      z: item.z,
      c: item.color,
      f: item.flipX || undefined,
      l: item.locked || undefined,
      g: item.groupId,
    })),
  }
  return compressToEncodedURIComponent(JSON.stringify(packed))
}

export function decodeShare(encoded: string): BoardSnapshot | null {
  if (!encoded) return null
  try {
    const json = decompressFromEncodedURIComponent(encoded)
    if (!json) return null
    const data = JSON.parse(json) as Partial<Packed>
    if (data.v !== 1 || !Array.isArray(data.items)) return null
    const items: SceneItem[] = data.items.map((item) => ({
      id: String(item.id || crypto.randomUUID()),
      kind: item.k === 'board' || item.k === 'custom' ? item.k : 'pedal',
      image: String(item.i ?? ''),
      brand: String(item.b ?? ''),
      name: String(item.n ?? 'Item'),
      width: positive(item.w, 2.5),
      height: positive(item.h, 4.5),
      x: numberOr(item.x, 0),
      y: numberOr(item.y, 0),
      rotation: normalizeAngle(item.r),
      z: numberOr(item.z, 1),
      color: typeof item.c === 'string' ? item.c : undefined,
      flipX: item.f ? true : undefined,
      locked: item.l ? true : undefined,
      groupId: item.g ? String(item.g) : undefined,
    }))
    return {
      projectName: String(data.name || 'Pedalboard sem nome').slice(0, 80),
      showCables: Boolean(data.cables),
      items,
      signalOrder: Array.isArray(data.order) ? data.order.map(String) : [],
    }
  } catch {
    return null
  }
}

export function shareHash(snapshot: BoardSnapshot): string {
  return `#dt=${encodeShare(snapshot)}`
}

export function snapshotFromHash(hash: string): BoardSnapshot | null {
  if (!hash.startsWith('#dt=')) return null
  return decodeShare(hash.slice(4))
}

function positive(value: unknown, fallback: number): number {
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : fallback
}

function numberOr(value: unknown, fallback: number): number {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function normalizeAngle(value: unknown): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  const wrapped = ((Math.round(num) % 360) + 360) % 360
  return wrapped
}
