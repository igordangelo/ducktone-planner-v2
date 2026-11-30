import { useEffect, useState } from 'react'
import { shareHash } from '../lib/share'
import { readSnapshot, useBoard } from '../store/boardStore'
import { useUi } from '../store/uiStore'

export function Header() {
  const projectName = useBoard((state) => state.projectName)
  const setProjectName = useBoard((state) => state.setProjectName)
  const showCables = useBoard((state) => state.showCables)
  const setShowCables = useBoard((state) => state.setShowCables)
  const unit = useUi((state) => state.unit)
  const setUnit = useUi((state) => state.setUnit)
  const snap = useUi((state) => state.snap)
  const setSnap = useUi((state) => state.setSnap)
  const catalogOpen = useUi((state) => state.catalogOpen)
  const setCatalogOpen = useUi((state) => state.setCatalogOpen)
  const signalOpen = useUi((state) => state.signalOpen)
  const setSignalOpen = useUi((state) => state.setSignalOpen)
  const setQuoteOpen = useUi((state) => state.setQuoteOpen)
  const showToast = useUi((state) => state.showToast)
  const [draft, setDraft] = useState(projectName)

  useEffect(() => setDraft(projectName), [projectName])

  async function share() {
    const hash = shareHash(readSnapshot())
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`
    window.history.replaceState(null, '', hash)
    try {
      await navigator.clipboard.writeText(url)
      showToast('Link copiado. Quem abrir vê este layout.')
    } catch {
      showToast('O link está na barra de endereço. Copie de lá se o navegador bloqueou.')
    }
  }

  return (
    <header className="topbar">
      <div className="brand">
        <img className="brand-logo" src="/brand/logo-header.png" alt="DuckTone Custom Boards" />
        <div className="brand-text">
          <p className="eyebrow">Vitória, ES</p>
          <h1>DuckTone Planner</h1>
        </div>
      </div>
      <label className="project-field">
        <span>Projeto</span>
        <input
          value={draft}
          maxLength={80}
          aria-label="Nome do projeto"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (draft.trim() !== projectName) setProjectName(draft)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
          }}
        />
      </label>
      <div className="top-actions">
        <div className="segmented" role="group" aria-label="Unidade">
          <button type="button" className={unit === 'mm' ? 'on' : ''} onClick={() => setUnit('mm')}>
            mm
          </button>
          <button type="button" className={unit === 'in' ? 'on' : ''} onClick={() => setUnit('in')}>
            pol
          </button>
        </div>
        <button type="button" className={snap ? 'btn on' : 'btn'} aria-label="Grade" onClick={() => setSnap(!snap)}>
          <span className="icon" aria-hidden="true">#</span>
          <span className="label">Grade</span>
        </button>
        <button type="button" className="btn" aria-label="Desfazer" onClick={() => useBoard.temporal.getState().undo()} title="Desfazer (Ctrl+Z)">
          <span className="icon" aria-hidden="true">↺</span>
          <span className="label">Desfazer</span>
        </button>
        <button type="button" className="btn" aria-label="Refazer" onClick={() => useBoard.temporal.getState().redo()} title="Refazer (Ctrl+Shift+Z)">
          <span className="icon" aria-hidden="true">↻</span>
          <span className="label">Refazer</span>
        </button>
        <button type="button" className="btn" aria-label="Compartilhar" onClick={() => void share()}>
          <span className="icon" aria-hidden="true">↗</span>
          <span className="label">Compartilhar</span>
        </button>
        <button
          type="button"
          className={showCables ? 'btn on' : 'btn'}
          aria-label="Cabos"
          onClick={() => setShowCables(!showCables)}
        >
          <span className="icon" aria-hidden="true">⌁</span>
          <span className="label">Cabos</span>
        </button>
        <button
          type="button"
          className={signalOpen ? 'btn on' : 'btn'}
          aria-label="Cadeia"
          onClick={() => setSignalOpen(!signalOpen)}
        >
          <span className="icon" aria-hidden="true">≡</span>
          <span className="label">Cadeia</span>
        </button>
        <button
          type="button"
          className={catalogOpen ? 'btn on' : 'btn'}
          aria-label="Catálogo"
          onClick={() => setCatalogOpen(!catalogOpen)}
        >
          <span className="icon" aria-hidden="true">⌕</span>
          <span className="label">Catálogo</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          aria-label="Solicitar orçamento"
          data-testid="quote-open"
          onClick={() => setQuoteOpen(true)}
        >
          <span className="label">Solicitar orçamento</span>
        </button>
      </div>
    </header>
  )
}
