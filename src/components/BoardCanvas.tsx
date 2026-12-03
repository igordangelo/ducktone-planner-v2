import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { formatSize, snapValue } from '../../shared/format'
import type { CatalogAssets } from '../lib/catalog'
import { artworkUrl } from '../lib/catalog'
import { buildChain } from '../lib/chain'
import { PPI, fitView, jackPoint, unionAabb, type Point } from '../lib/geometry'
import { setViewBridge } from '../lib/viewBridge'
import { useBoard, type SceneItem } from '../store/boardStore'
import { useUi } from '../store/uiStore'

const WORLD = 150

type View = { zoom: number; panX: number; panY: number }
type MenuState = { x: number; y: number; id: string }

function clampZoom(zoom: number): number {
  return Math.min(2.6, Math.max(0.28, zoom))
}

export function BoardCanvas({ ready, assets }: { ready: boolean; assets: CatalogAssets | null }) {
  const items = useBoard((state) => state.items)
  const signalOrder = useBoard((state) => state.signalOrder)
  const showCables = useBoard((state) => state.showCables)
  const selectedId = useBoard((state) => state.selectedId)
  const selectedIds = useBoard((state) => state.selectedIds)
  const unit = useUi((state) => state.unit)
  const snap = useUi((state) => state.snap)
  const viewportRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ zoom: 0.7, panX: 40, panY: 40 })
  const viewRef = useRef(view)
  viewRef.current = view
  const unitRef = useRef(unit)
  unitRef.current = unit
  const snapRef = useRef(snap)
  snapRef.current = snap
  const [override, setOverride] = useState<{ dx: number; dy: number; ids: string[] } | null>(null)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const didFit = useRef(false)

  const fit = useCallback(() => {
    const element = viewportRef.current
    if (!element) return
    const bounds = unionAabb(useBoard.getState().items) ?? { x: 2, y: 2, w: 28, h: 14 }
    setView(fitView(bounds, element.clientWidth, element.clientHeight))
  }, [])

  const zoomBy = useCallback((factor: number) => {
    const element = viewportRef.current
    if (!element) return
    setView((current) => {
      const nextZoom = clampZoom(current.zoom * factor)
      const cx = element.clientWidth / 2
      const cy = element.clientHeight / 2
      const k = nextZoom / current.zoom
      return { zoom: nextZoom, panX: cx - (cx - current.panX) * k, panY: cy - (cy - current.panY) * k }
    })
  }, [])

  useEffect(() => {
    setViewBridge({
      zoomBy,
      fit,
      viewportCenterInches: () => {
        const element = viewportRef.current
        const current = viewRef.current
        if (!element) return { x: 16, y: 10 }
        return {
          x: (element.clientWidth / 2 - current.panX) / current.zoom / PPI,
          y: (element.clientHeight / 2 - current.panY) / current.zoom / PPI,
        }
      },
    })
    return () => setViewBridge(null)
  }, [fit, zoomBy])

  useEffect(() => {
    if (!ready || didFit.current) return
    didFit.current = true
    fit()
  }, [ready, fit])

  useEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      const mx = event.clientX - rect.left
      const my = event.clientY - rect.top
      setView((current) => {
        const nextZoom = clampZoom(current.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08))
        const k = nextZoom / current.zoom
        return { zoom: nextZoom, panX: mx - (mx - current.panX) * k, panY: my - (my - current.panY) * k }
      })
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  function startPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.button !== 1) return
    if (event.shiftKey) {
      startMarquee(event)
      return
    }
    setMenu(null)
    useBoard.getState().select(null)
    const target = event.currentTarget
    target.setPointerCapture(event.pointerId)
    const startX = event.clientX
    const startY = event.clientY
    const origin = { ...viewRef.current }
    const move = (ev: PointerEvent) => {
      setView({ ...origin, panX: origin.panX + ev.clientX - startX, panY: origin.panY + ev.clientY - startY })
    }
    const up = () => {
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
      target.removeEventListener('pointercancel', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
    target.addEventListener('pointercancel', up)
  }

  function startMarquee(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault()
    const element = viewportRef.current
    if (!element) return
    const startX = event.clientX
    const startY = event.clientY
    const box = document.createElement('div')
    box.className = 'marquee'
    element.appendChild(box)
    const move = (ev: PointerEvent) => {
      const left = Math.min(startX, ev.clientX)
      const top = Math.min(startY, ev.clientY)
      box.style.left = `${left - element.getBoundingClientRect().left}px`
      box.style.top = `${top - element.getBoundingClientRect().top}px`
      box.style.width = `${Math.abs(ev.clientX - startX)}px`
      box.style.height = `${Math.abs(ev.clientY - startY)}px`
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      box.remove()
      const rect = element.getBoundingClientRect()
      const view = viewRef.current
      const x1 = (Math.min(startX, ev.clientX) - rect.left - view.panX) / view.zoom / PPI
      const y1 = (Math.min(startY, ev.clientY) - rect.top - view.panY) / view.zoom / PPI
      const x2 = (Math.max(startX, ev.clientX) - rect.left - view.panX) / view.zoom / PPI
      const y2 = (Math.max(startY, ev.clientY) - rect.top - view.panY) / view.zoom / PPI
      const hits = useBoard
        .getState()
        .items.filter((item) => item.x < x2 && item.x + item.width > x1 && item.y < y2 && item.y + item.height > y1)
        .map((item) => item.id)
      if (hits.length) useBoard.getState().selectMany(hits, event.metaKey || event.ctrlKey)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  function startDrag(event: ReactPointerEvent<HTMLDivElement>, item: SceneItem) {
    if (event.button !== 0) return
    event.stopPropagation()
    setMenu(null)
    if (event.shiftKey || event.metaKey || event.ctrlKey) {
      useBoard.getState().select(item.id, true)
      return
    }
    if (item.locked) {
      useBoard.getState().select(item.id)
      return
    }
    if (!useBoard.getState().selectedIds.includes(item.id)) useBoard.getState().select(item.id)
    const ids = useBoard.getState().selectedIds.filter((id) => {
      const found = useBoard.getState().items.find((entry) => entry.id === id)
      return found && !found.locked
    })
    const origins = Object.fromEntries(
      useBoard
        .getState()
        .items.filter((entry) => ids.includes(entry.id))
        .map((entry) => [entry.id, { x: entry.x, y: entry.y }]),
    )
    const target = event.currentTarget
    target.setPointerCapture(event.pointerId)
    const startX = event.clientX
    const startY = event.clientY
    let moved = false
    let delta = { x: 0, y: 0 }
    const move = (ev: PointerEvent) => {
      const zoom = viewRef.current.zoom
      const dx = (ev.clientX - startX) / zoom / PPI
      const dy = (ev.clientY - startY) / zoom / PPI
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) moved = true
      const snapped = snapNear(
        snapValue(origins[item.id].x + dx, unitRef.current, snapRef.current),
        snapValue(origins[item.id].y + dy, unitRef.current, snapRef.current),
        item,
        useBoard.getState().items,
        snapRef.current,
      )
      delta = { x: snapped.x - origins[item.id].x, y: snapped.y - origins[item.id].y }
      setOverride({ dx: delta.x, dy: delta.y, ids })
    }
    const up = () => {
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
      target.removeEventListener('pointercancel', up)
      setOverride(null)
      if (moved) useBoard.getState().moveBy(ids, delta.x, delta.y)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
    target.addEventListener('pointercancel', up)
  }

  const ranks = new Map(items.slice().sort((a, b) => a.z - b.z).map((item, index) => [item.id, index]))
  const chain = showCables ? buildChain(items, signalOrder) : []
  const chainIndex = new Map(buildChain(items, signalOrder).map((link, index) => [link.id, index]))
  const selected = items.find((item) => item.id === selectedId) ?? null
  const worldPx = WORLD * PPI
  const scaleInches = unit === 'mm' ? 100 / 25.4 : 4

  return (
    <div className="stage">
      <div
        className="viewport"
        data-testid="canvas"
        ref={viewportRef}
        onPointerDown={startPan}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div
          className="world"
          style={{
            width: worldPx,
            height: worldPx,
            transform: `translate(${view.panX}px, ${view.panY}px) scale(${view.zoom})`,
          }}
        >
          <div className="grid" />
          {showCables && (
            <svg className="cables" width={worldPx} height={worldPx}>
              {chain.map((link, index) => {
                const next = chain[index + 1]
                if (!next) return null
                const from = items.find((item) => item.id === link.id)
                const to = items.find((item) => item.id === next.id)
                if (!from || !to) return null
                return <path key={`${link.id}-${next.id}`} d={cablePath(jackPoint(visual(from, override), 'out'), jackPoint(visual(to, override), 'in'))} />
              })}
            </svg>
          )}
          {items.map((item) => {
            const shown = visual(item, override)
            const kind = item.kind === 'board' ? 'board' : 'pedal'
            const url = artworkUrl(assets, kind, item.image, 'img')
            const showImage = Boolean(url) && !failed[item.id]
            return (
              <div
                key={item.id}
                className={`piece${selectedIds.includes(item.id) ? ' selected' : ''}${item.kind === 'board' ? ' board' : ''}${item.locked ? ' locked' : ''}${showImage ? '' : ' plate'}`}
                style={{
                  left: shown.x * PPI,
                  top: shown.y * PPI,
                  width: item.width * PPI,
                  height: item.height * PPI,
                  transform: `rotate(${item.rotation}deg) scaleX(${item.flipX ? -1 : 1})`,
                  zIndex: item.kind === 'board' ? 1 : 20 + (ranks.get(item.id) ?? 0),
                  background: showImage ? undefined : item.color || undefined,
                }}
                onPointerDown={(event) => startDrag(event, item)}
                onDoubleClick={(event) => {
                  event.stopPropagation()
                  useBoard.getState().rotateItem(item.id)
                }}
                onContextMenu={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  useBoard.getState().select(item.id)
                  setMenu({ x: event.clientX, y: event.clientY, id: item.id })
                }}
              >
                {showImage ? (
                  <img
                    src={url ?? ''}
                    alt={`${item.brand} ${item.name}`.trim()}
                    draggable={false}
                    onError={() => setFailed((current) => ({ ...current, [item.id]: true }))}
                  />
                ) : (
                  <span>
                    <strong>{item.name}</strong>
                    <small>{formatSize(item.width, item.height, unit)}</small>
                  </span>
                )}
                {showCables && item.kind !== 'board' && (
                  <em className="chain-badge" style={{ transform: `rotate(${-item.rotation}deg)` }}>
                    {(chainIndex.get(item.id) ?? 0) + 1}
                  </em>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {items.length === 0 && (
        <div className="empty-hint">
          <p className="eyebrow">Escala real</p>
          <h2>O pedalboard dos sonhos começa aqui.</h2>
          <p>Escolha a base, encaixe os pedais e me peça o orçamento quando o set estiver no ponto.</p>
          <p className="hint-keys">Arraste o fundo para andar. Duplo clique gira. Ctrl+Z desfaz.</p>
        </div>
      )}
      <div className="scalebar" aria-hidden="true">
        <i style={{ width: scaleInches * PPI * view.zoom }} />
        <b>{unit === 'mm' ? '100 mm' : '4 pol'}</b>
      </div>
      <div className="zoombar">
        <button type="button" className="btn" onClick={() => zoomBy(1 / 1.12)} aria-label="Diminuir">
          −
        </button>
        <button type="button" className="btn" onClick={fit}>
          Enquadrar
        </button>
        <button type="button" className="btn" onClick={() => zoomBy(1.12)} aria-label="Aumentar">
          +
        </button>
      </div>
      {selected && (
        <div className="selection-bar">
          <div>
            <strong>{selected.brand || selected.name}</strong>
            <span>{selected.brand ? selected.name : formatSize(selected.width, selected.height, unit)}</span>
            <em>{formatSize(selected.width, selected.height, unit)}</em>
          </div>
          <button type="button" className="btn" onClick={() => useBoard.getState().rotateSelected()}>
            Girar
          </button>
          <button type="button" className="btn" onClick={() => useBoard.getState().flipSelected()}>
            Espelhar
          </button>
          <button type="button" className="btn" onClick={() => useBoard.getState().toggleLock()}>
            {selected.locked ? 'Destravar' : 'Travar'}
          </button>
          {selectedIds.length > 1 && (
            <button type="button" className="btn" onClick={() => useBoard.getState().toggleGroup()}>
              Agrupar
            </button>
          )}
          {selectedIds.length > 2 && (
            <button type="button" className="btn" onClick={() => useBoard.getState().distributeSelected()}>
              Espaçar
            </button>
          )}
          {selected.kind !== 'board' && (
            <button type="button" className="btn" onClick={() => useBoard.getState().duplicateSelected()}>
              Duplicar
            </button>
          )}
          {!selected.locked && selected.image && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                useUi.getState().setReplacing(true)
              }}
            >
              Substituir
            </button>
          )}
          {selected.kind !== 'board' && (
            <button type="button" className="btn" onClick={() => useBoard.getState().bringForward(selected.id)}>
              Frente
            </button>
          )}
          {selected.kind !== 'board' && (
            <button type="button" className="btn" onClick={() => useBoard.getState().sendBackward(selected.id)}>
              Trás
            </button>
          )}
          <button type="button" className="btn danger" onClick={() => useBoard.getState().deleteSelected()}>
            Excluir
          </button>
        </div>
      )}
      {menu && <PieceMenu menu={menu} onClose={() => setMenu(null)} />}
    </div>
  )
}

function PieceMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const item = useBoard((state) => state.items.find((entry) => entry.id === menu.id))
  if (!item) return null
  const act = (fn: () => void) => {
    fn()
    onClose()
  }
  return (
    <div className="menu" style={{ left: menu.x, top: menu.y }} role="menu">
      <button type="button" onClick={() => act(() => useBoard.getState().rotateSelected())}>
        Girar
      </button>
      <button type="button" onClick={() => act(() => useBoard.getState().flipSelected())}>
        Espelhar
      </button>
      <button type="button" onClick={() => act(() => useBoard.getState().toggleLock())}>
        {item.locked ? 'Destravar' : 'Travar'}
      </button>
      <button type="button" onClick={() => act(() => useUi.getState().setReplacing(true))}>
        Substituir
      </button>
      {item.kind !== 'board' && (
        <button type="button" onClick={() => act(() => useBoard.getState().duplicateItem(item.id))}>
          Duplicar
        </button>
      )}
      {item.kind !== 'board' && (
        <button type="button" onClick={() => act(() => useBoard.getState().bringForward(item.id))}>
          Trazer para frente
        </button>
      )}
      {item.kind !== 'board' && (
        <button type="button" onClick={() => act(() => useBoard.getState().sendBackward(item.id))}>
          Enviar para trás
        </button>
      )}
      <button type="button" onClick={() => act(() => useBoard.getState().deleteItem(item.id))}>
        Excluir
      </button>
    </div>
  )
}

function snapNear(x: number, y: number, self: SceneItem, items: SceneItem[], enabled: boolean) {
  if (!enabled) return { x, y }
  const tol = 0.15
  let nx = x
  let ny = y
  for (const other of items) {
    if (other.id === self.id) continue
    for (const edge of [other.x, other.x + other.width, other.x + other.width - self.width]) {
      if (Math.abs(edge - nx) <= tol) nx = edge
    }
    for (const edge of [other.y, other.y + other.height, other.y + other.height - self.height]) {
      if (Math.abs(edge - ny) <= tol) ny = edge
    }
  }
  return { x: nx, y: ny }
}

function visual(item: SceneItem, override: { dx: number; dy: number; ids: string[] } | null): SceneItem {
  if (!override || !override.ids.includes(item.id)) return item
  return { ...item, x: item.x + override.dx, y: item.y + override.dy }
}

function cablePath(a: Point, b: Point): string {
  const ax = a.x * PPI
  const ay = a.y * PPI
  const bx = b.x * PPI
  const by = b.y * PPI
  const mx = (ax + bx) / 2
  const my = (ay + by) / 2
  const dx = bx - ax
  const dy = by - ay
  const len = Math.hypot(dx, dy) || 1
  const bend = Math.min(28, len * 0.18)
  return `M ${ax} ${ay} Q ${mx + (-dy / len) * bend} ${my + (dx / len) * bend} ${bx} ${by}`
}
