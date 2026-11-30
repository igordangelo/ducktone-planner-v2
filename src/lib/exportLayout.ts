import { formatBoth } from '../../shared/format'
import type { CatalogAssets } from './catalog'
import { artworkUrl } from './catalog'
import { buildChain } from './chain'
import { jackPoint, unionAabb } from './geometry'
import type { SceneItem } from '../store/boardStore'

const HEADER = 78
const FOOTER = 46

export async function renderLayoutPng(options: {
  items: SceneItem[]
  signalOrder: string[]
  assets: CatalogAssets | null
  showCables: boolean
  projectName: string
}): Promise<Blob> {
  if (document.fonts?.ready) await document.fonts.ready
  const bounds = unionAabb(options.items) ?? { x: 0, y: 0, w: 24, h: 12 }
  const pad = 0.85
  const world = {
    x: bounds.x - pad,
    y: bounds.y - pad,
    w: Math.max(bounds.w + pad * 2, 10),
    h: Math.max(bounds.h + pad * 2, 6),
  }
  const scale = Math.min(72, 1700 / world.w, 1100 / world.h)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(720, Math.round(world.w * scale))
  canvas.height = Math.round(world.h * scale) + HEADER + FOOTER
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponível')

  ctx.fillStyle = '#2D2928'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#EBD1A4'
  ctx.font = '800 28px Syne, Poppins, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText(options.projectName, 28, 34)
  ctx.strokeStyle = '#D18E40'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(28, HEADER - 12)
  ctx.lineTo(canvas.width - 28, HEADER - 12)
  ctx.stroke()

  const ox = -world.x * scale
  const oy = HEADER - world.y * scale
  drawGrid(ctx, world, ox, oy, scale, canvas.width, canvas.height)

  const sorted = options.items.slice().sort((a, b) => a.z - b.z)
  for (const item of sorted) {
    await drawItem(ctx, item, ox, oy, scale, options.assets)
  }
  if (options.showCables) drawCables(ctx, options.items, options.signalOrder, ox, oy, scale)

  ctx.fillStyle = '#D18E40'
  ctx.font = '500 13px Poppins, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('DUCKTONE CUSTOM BOARDS', 28, canvas.height - 22)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#EBD1A4'
  ctx.fillText('Layout para orçamento', canvas.width - 28, canvas.height - 22)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Não consegui gerar o PNG')
  return blob
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  world: { x: number; y: number; w: number; h: number },
  ox: number,
  oy: number,
  scale: number,
  width: number,
  height: number,
) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, HEADER, width, height - HEADER - FOOTER)
  ctx.clip()
  ctx.strokeStyle = 'rgba(209, 142, 64, 0.2)'
  ctx.lineWidth = 1
  for (let x = Math.floor(world.x); x <= Math.ceil(world.x + world.w); x += 1) {
    const px = ox + x * scale
    ctx.beginPath()
    ctx.moveTo(px, HEADER)
    ctx.lineTo(px, height - FOOTER)
    ctx.stroke()
  }
  for (let y = Math.floor(world.y); y <= Math.ceil(world.y + world.h); y += 1) {
    const py = oy + y * scale
    ctx.beginPath()
    ctx.moveTo(0, py)
    ctx.lineTo(width, py)
    ctx.stroke()
  }
  ctx.restore()
}

async function drawItem(
  ctx: CanvasRenderingContext2D,
  item: SceneItem,
  ox: number,
  oy: number,
  scale: number,
  assets: CatalogAssets | null,
) {
  const kind = item.kind === 'board' ? 'board' : 'pedal'
  const url = artworkUrl(assets, kind, item.image, 'img')
  const image = url ? await loadImage(url) : null
  const w = item.width * scale
  const h = item.height * scale
  ctx.save()
  ctx.translate(ox + (item.x + item.width / 2) * scale, oy + (item.y + item.height / 2) * scale)
  ctx.rotate((item.rotation * Math.PI) / 180)
  if (image) {
    ctx.drawImage(image, -w / 2, -h / 2, w, h)
  } else {
    roundRect(ctx, -w / 2, -h / 2, w, h, item.kind === 'board' ? 14 : 8)
    ctx.fillStyle = item.color || (item.kind === 'board' ? '#3A312C' : '#5F4229')
    ctx.fill()
    ctx.strokeStyle = 'rgba(235, 209, 164, 0.55)'
    ctx.stroke()
    ctx.fillStyle = '#EBD1A4'
    ctx.font = `${Math.max(11, Math.min(18, w / 8))}px Poppins, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const title = item.brand ? `${item.brand} ${item.name}` : item.name
    wrapText(ctx, title, 0, -6, w - 16, 16)
    ctx.font = `${Math.max(10, Math.min(13, w / 10))}px Poppins, sans-serif`
    ctx.fillText(formatBoth(item.width, item.height), 0, 16, w - 16)
  }
  ctx.restore()
}

function drawCables(
  ctx: CanvasRenderingContext2D,
  items: SceneItem[],
  signalOrder: string[],
  ox: number,
  oy: number,
  scale: number,
) {
  const chain = buildChain(items, signalOrder)
  const map = new Map(items.map((item) => [item.id, item]))
  ctx.save()
  ctx.strokeStyle = '#D18E40'
  ctx.fillStyle = '#D18E40'
  ctx.lineWidth = Math.max(2, scale * 0.06)
  ctx.lineCap = 'round'
  chain.forEach((link, index) => {
    const next = chain[index + 1]
    if (!next) return
    const from = map.get(link.id)
    const to = map.get(next.id)
    if (!from || !to) return
    const a = jackPoint(from, 'out')
    const b = jackPoint(to, 'in')
    const ax = ox + a.x * scale
    const ay = oy + a.y * scale
    const bx = ox + b.x * scale
    const by = oy + b.y * scale
    const mx = (ax + bx) / 2
    const my = (ay + by) / 2
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy) || 1
    const bend = Math.min(36, len * 0.15)
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.quadraticCurveTo(mx + (-dy / len) * bend, my + (dx / len) * bend, bx, by)
    ctx.stroke()
  })
  ctx.restore()
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    const timer = window.setTimeout(() => resolve(null), 8000)
    image.onload = () => {
      window.clearTimeout(timer)
      resolve(image)
    }
    image.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    image.src = url
  })
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  const start = y - ((lines.length - 1) * lineHeight) / 2
  lines.slice(0, 3).forEach((row, index) => ctx.fillText(row, x, start + index * lineHeight, maxWidth))
}
