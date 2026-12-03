import { useState, type FormEvent } from 'react'
import { POWER_SUPPLIES, validateQuoteFields, type PowerId } from '../../shared/quote'
import { buildSummary } from '../../shared/summary'
import { buildChain } from '../lib/chain'
import { downloadBlob, downloadText, openExternal } from '../lib/download'
import { renderLayoutPng } from '../lib/exportLayout'
import { useCatalog } from '../lib/useCatalog'
import { readSnapshot } from '../store/boardStore'
import { useUi } from '../store/uiStore'

type Phase = 'form' | 'working' | 'success' | 'fallback'

export function QuoteDialog() {
  const setQuoteOpen = useUi((state) => state.setQuoteOpen)
  const { catalog } = useCatalog()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [fonte, setFonte] = useState<PowerId | ''>('')
  const [fonteOutra, setFonteOutra] = useState('')
  const [error, setError] = useState('')
  const [phase, setPhase] = useState<Phase>('form')
  const [status, setStatus] = useState('')
  const [saved, setSaved] = useState<{ png: Blob; summary: string; subject: string } | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const snapshot = readSnapshot()
    const board = snapshot.items.find((item) => item.kind === 'board')
    const pedals = snapshot.items
      .filter((item) => item.kind !== 'board')
      .map((item) => ({ brand: item.brand, name: item.name, widthIn: item.width, heightIn: item.height }))
    const chain = buildChain(snapshot.items, snapshot.signalOrder).map((link) => ({
      brand: link.brand,
      name: link.name,
      cableToNextCm: link.cableToNextIn == null ? null : Math.round(link.cableToNextIn * 2.54 * 10) / 10,
    }))
    const fields = {
      projectName: snapshot.projectName,
      nome,
      email,
      telefone,
      observacoes,
      fonte,
      fonteOutra,
      board: board
        ? { brand: board.brand, name: board.name, widthIn: board.width, heightIn: board.height }
        : null,
      pedals,
      chain,
    }
    const checked = validateQuoteFields(fields)
    if (!checked.ok) {
      setError(checked.error)
      return
    }
    setError('')
    setPhase('working')
    setStatus('Preparando o desenho do layout...')
    let png: Blob | null = null
    let summary = ''
    let subject = ''
    try {
      png = await renderLayoutPng({
        items: snapshot.items,
        signalOrder: snapshot.signalOrder,
        assets: catalog?.assets ?? null,
        showCables: chain.length > 1,
        projectName: snapshot.projectName,
      })
      summary = buildSummary(checked.value)
      subject = `Orçamento DuckTone: ${snapshot.projectName}`
      setSaved({ png, summary, subject })
      const imagePng = await blobToBase64(png)
      setStatus('Enviando o pedido...')
      const response = await fetch('/api/orcamento', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...checked.value, imagePng }),
      })
      const data = (await response.json().catch(() => null)) as { ok?: boolean; fallback?: boolean; error?: string } | null
      if (response.ok && data?.ok) {
        setPhase('success')
        return
      }
      if (data?.error && !data.fallback && response.status < 500) {
        setError(data.error)
        setPhase('form')
        return
      }
      runFallback(png, summary, subject)
    } catch {
      if (png && summary && subject) runFallback(png, summary, subject)
      else {
        setError('Não consegui gerar o desenho agora. Tente de novo.')
        setPhase('form')
      }
    }
  }

  function runFallback(png: Blob, summary: string, subject: string) {
    downloadBlob(png, 'ducktone-layout.png')
    downloadText(summary, 'ducktone-resumo.txt')
    openExternal(whatsAppUrl(summary))
    openExternal(mailUrl(subject, summary))
    setPhase('fallback')
  }

  return (
    <div className="modal-back" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && phase !== 'working' && setQuoteOpen(false)}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="quote-title">
        <button type="button" className="modal-x" onClick={() => setQuoteOpen(false)} aria-label="Fechar">
          ×
        </button>
        {phase === 'success' && (
          <div data-testid="quote-success">
            <p className="eyebrow">Orçamento</p>
            <h2 id="quote-title">Pedido recebido.</h2>
            <div className="rule" />
            <p>
              Vou estudar esse layout com calma e te retorno com o orçamento. Qualquer ajuste, estou à disposição.
            </p>
            <p className="signoff">Vamos fechar?</p>
            <button type="button" className="btn btn-primary" onClick={() => setQuoteOpen(false)}>
              Fechar
            </button>
          </div>
        )}
        {phase === 'fallback' && saved && (
          <div data-testid="quote-fallback">
            <p className="eyebrow">Orçamento</p>
            <h2 id="quote-title">Quase lá.</h2>
            <div className="rule" />
            <p>
              O envio automático ainda não está ligado aqui. Baixei o PNG do layout e o resumo do set. O WhatsApp e o
              e-mail abrem com o texto pronto. Se o navegador bloquear, use os botões.
            </p>
            <div className="fallback-actions">
              <a className="btn btn-primary" href={whatsAppUrl(saved.summary)} target="_blank" rel="noreferrer">
                Abrir WhatsApp
              </a>
              <a className="btn" href={mailUrl(saved.subject, saved.summary)}>
                Abrir e-mail
              </a>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  downloadBlob(saved.png, 'ducktone-layout.png')
                  downloadText(saved.summary, 'ducktone-resumo.txt')
                }}
              >
                Baixar de novo
              </button>
            </div>
          </div>
        )}
        {(phase === 'form' || phase === 'working') && (
          <form data-testid="quote-form" onSubmit={(event) => void submit(event)}>
            <p className="eyebrow">Orçamento</p>
            <h2 id="quote-title">Solicitar orçamento</h2>
            <p className="lead">Me conta o que você precisa. Eu monto o pedalboard sob medida a partir deste layout.</p>
            <div className="form-grid">
              <label className="field">
                <span>Nome</span>
                <input required value={nome} onChange={(event) => setNome(event.target.value)} autoComplete="name" />
              </label>
              <label className="field">
                <span>E-mail</span>
                <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
              </label>
            </div>
            <label className="field">
              <span>Telefone (WhatsApp)</span>
              <input required inputMode="tel" autoComplete="tel" placeholder="(27) 99999-0000" value={telefone} onChange={(event) => setTelefone(event.target.value)} />
            </label>
            <label className="field">
              <span>Fonte de alimentação</span>
              <select required value={fonte} onChange={(event) => setFonte(event.target.value as PowerId | '')}>
                <option value="">Selecione</option>
                {POWER_SUPPLIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {fonte === 'outra' && (
              <label className="field">
                <span>Qual fonte?</span>
                <input value={fonteOutra} onChange={(event) => setFonteOutra(event.target.value)} placeholder="Marca e modelo" />
              </label>
            )}
            <label className="field">
              <span>Observações</span>
              <textarea value={observacoes} maxLength={2000} onChange={(event) => setObservacoes(event.target.value)} placeholder="Prazo, cor da fiação, tamanho máximo, o que mais importar." />
            </label>
            <p className="fine">O desenho do pedido marca a ordem da cadeia quando há mais de um pedal.</p>
            {error && <p className="form-error">{error}</p>}
            {status && phase === 'working' && <p className="fine">{status}</p>}
            <button type="submit" className="btn btn-primary" disabled={phase === 'working'}>
              {phase === 'working' ? 'Enviando...' : 'Enviar pedido'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

function whatsAppUrl(text: string): string {
  const phone = (import.meta.env.VITE_WHATSAPP_E164 || '').replace(/\D/g, '')
  const body = encodeURIComponent(text.slice(0, 1500))
  return phone ? `https://wa.me/${phone}?text=${body}` : `https://api.whatsapp.com/send?text=${body}`
}

function mailUrl(subject: string, text: string): string {
  const to = (import.meta.env.VITE_MAILTO || '').trim()
  const params = new URLSearchParams()
  params.set('subject', subject)
  params.set('body', text.slice(0, 1800))
  return `mailto:${to}?${params.toString()}`
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const value = String(reader.result || '')
      resolve(value.slice(value.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
