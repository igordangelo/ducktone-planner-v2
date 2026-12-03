import { formatBoth } from './format'
import { powerLabel, type QuoteFields } from './quote'

export function buildSummary(quote: QuoteFields): string {
  const lines = [
    'Pedido de orçamento',
    'DuckTone Custom Boards',
    '',
    `Projeto: ${quote.projectName}`,
    `Nome: ${quote.nome}`,
    `E-mail: ${quote.email}`,
    `Telefone: ${quote.telefone}`,
    `Fonte: ${powerLabel(quote.fonte, quote.fonteOutra)}`,
    '',
    quote.board
      ? `Pedalboard: ${labelGear(quote.board.brand, quote.board.name)}: ${formatBoth(quote.board.widthIn, quote.board.heightIn)}`
      : 'Pedalboard: ainda sem base definida',
    '',
    quote.pedals.length ? 'Pedais:' : 'Pedais: nenhum ainda',
  ]
  quote.pedals.forEach((pedal, index) => {
    lines.push(`${index + 1}. ${labelGear(pedal.brand, pedal.name)}: ${formatBoth(pedal.widthIn, pedal.heightIn)}`)
  })
  if (quote.chain.length) {
    lines.push('', 'Cadeia de sinal:')
    quote.chain.forEach((link, index) => {
      const cable =
        link.cableToNextCm == null ? '' : ` -> ${String(link.cableToNextCm).replace('.', ',')} cm`
      lines.push(`${index + 1}. ${labelGear(link.brand, link.name)}${cable}`)
    })
  }
  lines.push('', 'Observações:', quote.observacoes || '(nenhuma)')
  return lines.join('\n')
}

function labelGear(brand: string, name: string): string {
  return brand ? `${brand} ${name}` : name
}
