export const PPI = 46

export type Point = { x: number; y: number }

export type Box = { x: number; y: number; w: number; h: number }

export type RectLike = {
  x: number
  y: number
  width: number
  height: number
  rotation: number
}

export function rotatedCorners(item: RectLike): Point[] {
  const cx = item.x + item.width / 2
  const cy = item.y + item.height / 2
  const rad = (item.rotation * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const hw = item.width / 2
  const hh = item.height / 2
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([lx, ly]) => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  }))
}

export function aabb(item: RectLike): Box {
  const corners = rotatedCorners(item)
  const xs = corners.map((point) => point.x)
  const ys = corners.map((point) => point.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  return { x: minX, y: minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY }
}

export function unionAabb(items: RectLike[]): Box | null {
  if (!items.length) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const item of items) {
    const box = aabb(item)
    minX = Math.min(minX, box.x)
    minY = Math.min(minY, box.y)
    maxX = Math.max(maxX, box.x + box.w)
    maxY = Math.max(maxY, box.y + box.h)
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

export function jackPoint(item: RectLike, side: 'in' | 'out'): Point {
  const cx = item.x + item.width / 2
  const cy = item.y + item.height / 2
  const localX = side === 'out' ? item.width / 2 : -item.width / 2
  const rad = (item.rotation * Math.PI) / 180
  return {
    x: cx + localX * Math.cos(rad),
    y: cy + localX * Math.sin(rad),
  }
}

export function cableLengthInches(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y) * 1.15
}

export function fitView(
  bounds: Box,
  viewW: number,
  viewH: number,
  zoomMin = 0.28,
  zoomMax = 2.4,
): { zoom: number; panX: number; panY: number } {
  const pad = 1.4
  const w = Math.max(bounds.w + pad * 2, 8)
  const h = Math.max(bounds.h + pad * 2, 6)
  const x = bounds.x - pad
  const y = bounds.y - pad
  const raw = Math.min(viewW / (w * PPI), viewH / (h * PPI))
  const zoom = Math.min(zoomMax, Math.max(zoomMin, raw))
  return {
    zoom,
    panX: (viewW - w * PPI * zoom) / 2 - x * PPI * zoom,
    panY: (viewH - h * PPI * zoom) / 2 - y * PPI * zoom,
  }
}
