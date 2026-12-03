import { useEffect, useState } from 'react'
import { getViewBridge } from '../lib/viewBridge'
import { loadLocal, saveLocal } from '../lib/persist'
import { snapshotFromHash } from '../lib/share'
import { useCatalog } from '../lib/useCatalog'
import { useBoard } from '../store/boardStore'
import { useUi } from '../store/uiStore'
import { BoardCanvas } from './BoardCanvas'
import { CatalogPanel } from './CatalogPanel'
import { Header } from './Header'
import { QuoteDialog } from './QuoteDialog'
import { SignalDrawer } from './SignalDrawer'

export function App() {
  const { catalog, error } = useCatalog()
  const catalogOpen = useUi((state) => state.catalogOpen)
  const signalOpen = useUi((state) => state.signalOpen)
  const quoteOpen = useUi((state) => state.quoteOpen)
  const toast = useUi((state) => state.toast)
  const clearToast = useUi((state) => state.clearToast)
  const projectName = useBoard((state) => state.projectName)
  const items = useBoard((state) => state.items)
  const signalOrder = useBoard((state) => state.signalOrder)
  const showCables = useBoard((state) => state.showCables)
  const unit = useUi((state) => state.unit)
  const snap = useUi((state) => state.snap)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const shared = snapshotFromHash(window.location.hash)
    const saved = loadLocal()
    if (shared) useBoard.getState().hydrate(shared)
    else if (saved) {
      useBoard.getState().hydrate(saved.snapshot)
      useUi.getState().setUnit(saved.unit)
      useUi.getState().setSnap(saved.snap)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => {
      const state = useBoard.getState()
      const ui = useUi.getState()
      saveLocal({
        v: 1,
        unit: ui.unit,
        snap: ui.snap,
        snapshot: {
          projectName: state.projectName,
          items: state.items,
          signalOrder: state.signalOrder,
          showCables: state.showCables,
        },
      })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [ready, projectName, items, signalOrder, showCables, unit, snap])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => clearToast(), 3200)
    return () => window.clearTimeout(timer)
  }, [toast, clearToast])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = Boolean(
        target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable),
      )
      if (event.key === 'Escape') {
        if (useUi.getState().quoteOpen) useUi.getState().setQuoteOpen(false)
        else useBoard.getState().select(null)
        return
      }
      if (typing || useUi.getState().quoteOpen) return
      const meta = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (meta && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) useBoard.temporal.getState().redo()
        else useBoard.temporal.getState().undo()
      } else if (meta && key === 'y') {
        event.preventDefault()
        useBoard.temporal.getState().redo()
      } else if (meta && key === 'd') {
        event.preventDefault()
        useBoard.getState().duplicateSelected()
      } else if (meta && key === 'a') {
        event.preventDefault()
        useBoard.getState().selectAll()
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        useBoard.getState().deleteSelected()
      } else if (key === 'r') {
        useBoard.getState().rotateSelected()
      } else if (key === 'l') {
        useBoard.getState().toggleLock()
      } else if (key === 'g') {
        useBoard.getState().toggleGroup()
      } else if (key === 'f') {
        useBoard.getState().flipSelected()
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
        const step = event.shiftKey ? 1 : useUi.getState().unit === 'mm' ? 2 / 25.4 : 0.1
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
        useBoard.getState().nudgeSelected(dx, dy)
      } else if (meta && event.key === ']') {
        useBoard.getState().bringToFront()
      } else if (meta && event.key === '[') {
        useBoard.getState().sendToBack()
      } else if (event.key === ']' || event.key === '[') {
        const id = useBoard.getState().selectedId
        if (!id) return
        if (event.key === ']') useBoard.getState().bringForward(id)
        else useBoard.getState().sendBackward(id)
      } else if (event.key === '1') {
        getViewBridge()?.fit()
      } else if (event.key === '+' || event.key === '=') getViewBridge()?.zoomBy(1.1)
      else if (event.key === '-' || event.key === '_') getViewBridge()?.zoomBy(1 / 1.1)
      else if (event.key === '0') getViewBridge()?.fit()
      else if (event.key === '/') {
        event.preventDefault()
        useUi.getState().setCatalogOpen(true)
        document.getElementById('catalog-search')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <Header />
      <div className="workspace">
        {catalogOpen && <CatalogPanel catalog={catalog} error={error} />}
        <BoardCanvas ready={ready} assets={catalog?.assets ?? null} />
        {signalOpen && <SignalDrawer />}
      </div>
      <img className="watermark" src="/brand/logo-badge.png" alt="" />
      {quoteOpen && <QuoteDialog />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
