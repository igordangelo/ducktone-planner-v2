import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { formatSize, toInches, type Unit } from '../../shared/format'
import type { Catalog } from '../lib/catalog'
import { artworkUrl, pedalTypesOf } from '../lib/catalog'
import { filterCatalog, type Searchable } from '../lib/search'
import { getViewBridge } from '../lib/viewBridge'
import { useBoard, type GearInput } from '../store/boardStore'
import { useUi } from '../store/uiStore'

const COLORS = ['#1C181A', '#EBD1A4', '#D18E40', '#5F4229', '#8C2F2F', '#2F4A3C', '#2C3E55', '#F4F1EA']

type Row = Searchable & { kind: 'pedal' | 'board'; types?: string[] }

export function CatalogPanel({ catalog, error }: { catalog: Catalog | null; error: boolean }) {
  const unit = useUi((state) => state.unit)
  const replacing = useUi((state) => state.replacing)
  const setCatalogOpen = useUi((state) => state.setCatalogOpen)
  const showToast = useUi((state) => state.showToast)
  const [tab, setTab] = useState<'pedais' | 'boards'>('pedais')
  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState('')
  const [type, setType] = useState('')
  const deferredQuery = useDeferredValue(query)
  const deferredBrand = useDeferredValue(brand)

  const pedals = useMemo<Row[]>(() => {
    if (!catalog) return []
    return catalog.pedals.map((pedal) => ({
      kind: 'pedal' as const,
      brand: pedal.brand,
      name: pedal.name,
      image: pedal.image,
      width: pedal.width,
      height: pedal.height,
      types: pedalTypesOf(pedal),
    }))
  }, [catalog])

  const boards = useMemo<Row[]>(() => {
    if (!catalog) return []
    return catalog.pedalboards.map((board) => ({
      kind: 'board' as const,
      brand: board.brand,
      name: board.name,
      image: board.image,
      width: board.width,
      height: board.height,
    }))
  }, [catalog])

  const source = tab === 'pedais' ? pedals : boards
  const brands = useMemo(() => {
    const set = new Set(source.map((item) => item.brand).filter(Boolean))
    return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [source])

  const filtered = useMemo(
    () => filterCatalog(source, deferredQuery, deferredBrand, tab === 'pedais' ? type : ''),
    [source, deferredQuery, deferredBrand, tab, type],
  )

  function place(gear: GearInput) {
    const replacing = useUi.getState().replacing
    const selected = useBoard.getState().selectedId
    if (replacing && selected) {
      useBoard.getState().replaceItem(selected, gear)
      useUi.getState().setReplacing(false)
      if (window.innerWidth < 900) setCatalogOpen(false)
      return
    }
    const center = getViewBridge()?.viewportCenterInches() ?? { x: 16, y: 10 }
    const at =
      gear.kind === 'board' && useBoard.getState().items.some((item) => item.kind === 'board')
        ? {
            x: useBoard.getState().items.find((item) => item.kind === 'board')?.x ?? 3,
            y: useBoard.getState().items.find((item) => item.kind === 'board')?.y ?? 3,
          }
        : { x: center.x - gear.width / 2, y: center.y - gear.height / 2 }
    useBoard.getState().addGear(gear, at)
    if (gear.kind === 'board') showToast('Pedalboard no canvas. Desfazer traz o anterior.')
    if (window.innerWidth < 900) setCatalogOpen(false)
  }

  return (
    <aside className="catalog" aria-label="Catálogo">
      <div className="catalog-head">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'pedais'} className={tab === 'pedais' ? 'on' : ''} onClick={() => setTab('pedais')}>
            Pedais
          </button>
          <button type="button" role="tab" aria-selected={tab === 'boards'} className={tab === 'boards' ? 'on' : ''} onClick={() => setTab('boards')}>
            Pedalboards
          </button>
        </div>
        <button type="button" className="btn catalog-close" onClick={() => setCatalogOpen(false)}>
          Fechar
        </button>
      </div>
      <label className="search">
        <span className="sr-only">Buscar marca ou modelo</span>
        <input
          id="catalog-search"
          data-testid="catalog-search"
          placeholder="Buscar marca ou modelo"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <label className="search">
        <span className="sr-only">Filtrar por marca</span>
        <input
          list="brand-list"
          placeholder="Filtrar por marca"
          value={brand}
          onChange={(event) => setBrand(event.target.value)}
        />
        <datalist id="brand-list">
          {brands.map((entry) => (
            <option key={entry} value={entry} />
          ))}
        </datalist>
      </label>
      {tab === 'pedais' && (
        <div className="chips" aria-label="Filtrar por tipo">
          <button type="button" className={type === '' ? 'chip on' : 'chip'} onClick={() => setType('')}>
            Todos
          </button>
          {(catalog?.pedalTypes ?? []).map((entry) => (
            <button
              key={entry}
              type="button"
              className={type === entry ? 'chip on' : 'chip'}
              onClick={() => setType(entry === type ? '' : entry)}
            >
              {entry}
            </button>
          ))}
        </div>
      )}
      <p className="count">
        {error && 'Não consegui carregar o catálogo. Atualize a página.'}
        {!error && !catalog && 'Carregando o catálogo...'}
        {catalog &&
          `${filtered.length.toLocaleString('pt-BR')} ${
            tab === 'pedais' ? (filtered.length === 1 ? 'pedal' : 'pedais') : filtered.length === 1 ? 'pedalboard' : 'pedalboards'
          }`}
      </p>
      <VirtualRows
        items={filtered}
        rowHeight={84}
        empty={catalog ? 'Nada com esse nome. Tente a marca ou um pedaço do modelo.' : ''}
        render={(item) => (
          <button type="button" className="gear-row" onClick={() => place(toGear(item))}>
            <Thumb catalog={catalog} item={item} />
            <span className="gear-copy">
              {replacing ? <small>Toque para substituir</small> : null}
              <strong>{item.name}</strong>
              <em>{item.brand}</em>
              <small>{formatSize(item.width, item.height, unit)}</small>
            </span>
          </button>
        )}
      />
      <details className="custom-block">
        <summary>Pedalboard sob medida</summary>
        <MeasureForm
          unit={unit}
          kind="board"
          onCreate={(width, height) =>
            place({ kind: 'board', image: '', brand: 'DuckTone', name: 'Sob medida', width, height, color: '#3A312C' })
          }
        />
      </details>
      <details className="custom-block">
        <summary>Item avulso</summary>
        <LooseForm
          unit={unit}
          onCreate={(name, width, height, color) =>
            place({ kind: 'custom', image: '', brand: 'Avulso', name, width, height, color })
          }
        />
      </details>
      <p className="credit">Fotos e medidas: acervo Pedal Playground, para montar o seu pedido.</p>
    </aside>
  )
}

function toGear(item: Row): GearInput {
  return {
    kind: item.kind === 'board' ? 'board' : 'pedal',
    image: item.image,
    brand: item.brand,
    name: item.name,
    width: item.width,
    height: item.height,
  }
}

function Thumb({ catalog, item }: { catalog: Catalog | null; item: Row }) {
  const url = artworkUrl(catalog?.assets, item.kind, item.image, 'thumb')
  const [failed, setFailed] = useState(false)
  if (!url || failed) {
    return <span className="thumb ph">{initials(item.brand || item.name)}</span>
  }
  return (
    <img
      className="thumb"
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  )
}

function initials(value: string): string {
  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

function VirtualRows<T extends { image: string; name: string; brand: string }>({
  items,
  rowHeight,
  empty,
  render,
}: {
  items: T[]
  rowHeight: number
  empty: string
  render: (item: T) => ReactNode
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(420)

  useEffect(() => {
    const element = scroller.current
    if (!element) return
    const observer = new ResizeObserver(() => setHeight(element.clientHeight || 420))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
    setScrollTop(0)
  }, [items])

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - 4)
  const count = Math.ceil(height / rowHeight) + 8
  const slice = items.slice(start, start + count)

  return (
    <div className="vlist" ref={scroller} onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
      {items.length === 0 ? (
        empty ? <p className="empty-list">{empty}</p> : null
      ) : (
        <div style={{ height: items.length * rowHeight, position: 'relative' }}>
          {slice.map((item, index) => (
            <div
              key={`${item.brand}-${item.name}-${item.image}-${start + index}`}
              style={{ position: 'absolute', top: (start + index) * rowHeight, left: 0, right: 0, height: rowHeight }}
            >
              {render(item)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MeasureForm({
  unit,
  kind,
  onCreate,
}: {
  unit: Unit
  kind: 'board' | 'pedal'
  onCreate: (widthIn: number, heightIn: number) => void
}) {
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [message, setMessage] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const w = Number(width.replace(',', '.'))
    const h = Number(height.replace(',', '.'))
    const widthIn = toInches(w, unit)
    const heightIn = toInches(h, unit)
    const min = kind === 'board' ? 4 : 0.8
    const max = kind === 'board' ? 70 : 16
    if (!Number.isFinite(widthIn) || !Number.isFinite(heightIn) || widthIn < min || heightIn < min || widthIn > max || heightIn > max) {
      setMessage(kind === 'board' ? 'Use um tamanho real de pedalboard.' : 'Use um tamanho real de pedal.')
      return
    }
    setMessage('')
    onCreate(widthIn, heightIn)
  }

  return (
    <form onSubmit={submit} className="measure-form">
      <label>
        Largura ({unit})
        <input inputMode="decimal" value={width} onChange={(event) => setWidth(event.target.value)} placeholder={unit === 'mm' ? '600' : '24'} />
      </label>
      <label>
        Altura ({unit})
        <input inputMode="decimal" value={height} onChange={(event) => setHeight(event.target.value)} placeholder={unit === 'mm' ? '300' : '12'} />
      </label>
      <button type="submit" className="btn btn-primary">
        Colocar no canvas
      </button>
      {message && <p className="form-error">{message}</p>}
    </form>
  )
}

function LooseForm({
  unit,
  onCreate,
}: {
  unit: Unit
  onCreate: (name: string, widthIn: number, heightIn: number, color: string) => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  return (
    <div>
      <label className="stack-label">
        Nome do item
        <input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="Fonte, chave, tap..." />
      </label>
      <div className="swatches" role="listbox" aria-label="Cor do item">
        {COLORS.map((entry) => (
          <button
            key={entry}
            type="button"
            className={entry === color ? 'swatch on' : 'swatch'}
            style={{ background: entry }}
            aria-label={entry}
            onClick={() => setColor(entry)}
          />
        ))}
      </div>
      <MeasureForm
        unit={unit}
        kind="pedal"
        onCreate={(width, height) => onCreate(name.trim() || 'Item avulso', width, height, color)}
      />
    </div>
  )
}
