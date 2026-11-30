import { formatLength, formatSize } from '../../shared/format'
import { buildChain } from '../lib/chain'
import { useBoard } from '../store/boardStore'
import { useUi } from '../store/uiStore'

export function SignalDrawer() {
  const items = useBoard((state) => state.items)
  const signalOrder = useBoard((state) => state.signalOrder)
  const selectedId = useBoard((state) => state.selectedId)
  const unit = useUi((state) => state.unit)
  const chain = buildChain(items, signalOrder)
  const board = items.find((item) => item.kind === 'board')
  const total = chain.reduce((sum, link) => sum + (link.cableToNextIn ?? 0), 0)

  return (
    <aside className="signal" aria-label="Cadeia de sinal">
      <p className="eyebrow">Cadeia</p>
      <h2>Sinal e lista</h2>
      <p className="signal-note">
        A medida vai em linha entre os jacks, com 15% de folga. Não substitui o cabo contornando os pedais.
      </p>
      {chain.length === 0 && <p>Adicione um pedal para montar a cadeia.</p>}
      <ol className="chain-list">
        {chain.map((link, index) => (
          <li key={link.id} className={link.id === selectedId ? 'on' : ''}>
            <button type="button" className="chain-name" onClick={() => useBoard.getState().select(link.id)}>
              <b>{index + 1}</b>
              <span>
                {link.brand ? `${link.brand} ` : ''}
                {link.name}
              </span>
            </button>
            <span className="chain-actions">
              <button type="button" aria-label="Subir na cadeia" onClick={() => useBoard.getState().moveInChain(link.id, -1)}>
                ↑
              </button>
              <button type="button" aria-label="Descer na cadeia" onClick={() => useBoard.getState().moveInChain(link.id, 1)}>
                ↓
              </button>
            </span>
            {link.cableToNextIn != null && <small>até o próximo: {formatLength(link.cableToNextIn, unit)}</small>}
          </li>
        ))}
      </ol>
      {chain.length > 1 && (
        <p className="total">
          Cabos somados: <strong>{formatLength(total, unit)}</strong>
        </p>
      )}
      <hr />
      <button
        type="button"
        className="btn"
        onClick={() => {
          useBoard.getState().clearBoard()
          useUi.getState().showToast('Layout limpo. Desfazer recupera.')
        }}
      >
        Limpar layout
      </button>
      <p className="eyebrow">Lista</p>
      {board ? (
        <p>
          {board.brand} {board.name}
          <br />
          <small>{formatSize(board.width, board.height, unit)}</small>
        </p>
      ) : (
        <p>Sem pedalboard ainda.</p>
      )}
      <ul className="parts">
        {items
          .filter((item) => item.kind !== 'board')
          .map((item) => (
            <li key={item.id}>
              {item.brand ? `${item.brand} ` : ''}
              {item.name}
              <small>{formatSize(item.width, item.height, unit)}</small>
            </li>
          ))}
      </ul>
    </aside>
  )
}
