import { describe, expect, it } from 'vitest'
import { deliveryMode, validateQuote, validateQuoteFields } from './quote'

const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

const base = {
  projectName: 'Board do João',
  nome: 'João Silva',
  email: 'joao@exemplo.com',
  telefone: '(27) 99999-0000',
  observacoes: 'Fiação creme',
  fonte: 'mosky-iso-10',
  fonteOutra: '',
  board: { brand: 'Pedaltrain', name: 'Classic 2', widthIn: 24, heightIn: 12.5 },
  pedals: [{ brand: 'BOSS', name: 'DS-1', widthIn: 2.875, heightIn: 5.125 }],
  chain: [{ brand: 'BOSS', name: 'DS-1', cableToNextCm: null }],
}

describe('validateQuote', () => {
  it('aceita um pedido completo', () => {
    const result = validateQuote({ ...base, imagePng: PNG })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.value.nome).toBe('João Silva')
  })

  it('exige o texto quando a fonte é Outra', () => {
    const result = validateQuoteFields({ ...base, fonte: 'outra', fonteOutra: ' ' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/outra fonte/i)
  })

  it('recusa e-mail incompleto e pedido sem imagem', () => {
    expect(validateQuoteFields({ ...base, email: 'joao' }).ok).toBe(false)
    expect(validateQuote(base).ok).toBe(false)
  })
})

describe('deliveryMode', () => {
  it('escolhe webhook https, e-mail ou fallback', () => {
    expect(deliveryMode({})).toBe('unconfigured')
    expect(deliveryMode({ ORCAMENTO_WEBHOOK_URL: 'http://inseguro.example' })).toBe('unconfigured')
    expect(deliveryMode({ ORCAMENTO_WEBHOOK_URL: 'https://hooks.example/duck' })).toBe('webhook')
    expect(
      deliveryMode({
        RESEND_API_KEY: 're_test',
        ORCAMENTO_EMAIL_FROM: 'DuckTone <a@b.com>',
        ORCAMENTO_EMAIL_TO: 'igor@b.com',
      }),
    ).toBe('email')
  })
})
