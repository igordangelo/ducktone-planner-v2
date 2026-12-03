export const POWER_SUPPLIES = [
  { id: 'mosky-iso-10', label: 'Mosky ISO 10' },
  { id: 'vitoos-dd5-sv2', label: 'Vitoos DD5-SV2' },
  { id: 'vitoos-dd12-sv3', label: 'Vitoos DD12-SV3' },
  { id: 'outra', label: 'Outra' },
] as const

export type PowerId = (typeof POWER_SUPPLIES)[number]['id']

export type QuoteGear = {
  brand: string
  name: string
  widthIn: number
  heightIn: number
}

export type QuoteChainLink = {
  brand: string
  name: string
  cableToNextCm: number | null
}

export type QuoteFields = {
  projectName: string
  nome: string
  email: string
  telefone: string
  observacoes: string
  fonte: PowerId
  fonteOutra: string
  board: QuoteGear | null
  pedals: QuoteGear[]
  chain: QuoteChainLink[]
}

export type QuotePayload = QuoteFields & {
  imagePng: string
}

export type DeliveryEnv = {
  ORCAMENTO_WEBHOOK_URL?: string
  RESEND_API_KEY?: string
  ORCAMENTO_EMAIL_FROM?: string
  ORCAMENTO_EMAIL_TO?: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function powerLabel(id: string, other: string): string {
  if (id === 'outra') return other.trim() || 'Outra'
  return POWER_SUPPLIES.find((item) => item.id === id)?.label ?? id
}

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function deliveryMode(env: DeliveryEnv): 'webhook' | 'email' | 'unconfigured' {
  const webhook = env.ORCAMENTO_WEBHOOK_URL?.trim() ?? ''
  if (webhook && isHttpsUrl(webhook)) return 'webhook'
  if (env.RESEND_API_KEY?.trim() && env.ORCAMENTO_EMAIL_FROM?.trim() && env.ORCAMENTO_EMAIL_TO?.trim()) {
    return 'email'
  }
  return 'unconfigured'
}

export function validateQuoteFields(
  input: unknown,
): { ok: true; value: QuoteFields } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return fail('Pedido vazio.')
  const data = input as Record<string, unknown>
  const nome = clip(data.nome, 80)
  if (nome.length < 2) return fail('Informe seu nome.')
  const email = clip(data.email, 120)
  if (!EMAIL.test(email)) return fail('Informe um e-mail válido.')
  const telefone = clip(data.telefone, 30)
  const digits = telefone.replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 15) return fail('Informe um telefone com DDD.')
  const fonte = clip(data.fonte, 40)
  if (!POWER_SUPPLIES.some((item) => item.id === fonte)) return fail('Escolha a fonte de alimentação.')
  const fonteOutra = clip(data.fonteOutra, 120)
  if (fonte === 'outra' && fonteOutra.length < 2) return fail('Conte qual é a outra fonte.')
  const board = parseGear(data.board, true)
  if (board === undefined) return fail('Pedalboard inválido.')
  const pedals = parseGearList(data.pedals)
  if (!pedals) return fail('Lista de pedais inválida.')
  if (!board && pedals.length === 0) return fail('Inclua um pedalboard ou ao menos um pedal.')
  const chain = parseChain(data.chain)
  if (!chain) return fail('Cadeia de sinal inválida.')
  return {
    ok: true,
    value: {
      projectName: clip(data.projectName, 80) || 'Pedalboard sem nome',
      nome,
      email,
      telefone,
      observacoes: clip(data.observacoes, 2000),
      fonte: fonte as PowerId,
      fonteOutra,
      board,
      pedals,
      chain,
    },
  }
}

export function validateQuote(
  input: unknown,
): { ok: true; value: QuotePayload } | { ok: false; error: string } {
  const fields = validateQuoteFields(input)
  if (!fields.ok) return fields
  const imagePng = parseImage(input && typeof input === 'object' ? (input as Record<string, unknown>).imagePng : undefined)
  if (!imagePng) return fail('Não recebi a imagem do layout.')
  return { ok: true, value: { ...fields.value, imagePng } }
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error }
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, max)
}

function parseGear(value: unknown, allowNull: boolean): QuoteGear | null | undefined {
  if (value == null || value === '') return allowNull ? null : undefined
  if (!value || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  const brand = clip(row.brand, 80)
  const name = clip(row.name, 120)
  const widthIn = Number(row.widthIn)
  const heightIn = Number(row.heightIn)
  if (!name || !Number.isFinite(widthIn) || !Number.isFinite(heightIn)) return undefined
  if (widthIn <= 0 || heightIn <= 0 || widthIn > 80 || heightIn > 80) return undefined
  return { brand, name, widthIn, heightIn }
}

function parseGearList(value: unknown): QuoteGear[] | null {
  if (!Array.isArray(value)) return null
  if (value.length > 200) return null
  const list: QuoteGear[] = []
  for (const entry of value) {
    const gear = parseGear(entry, false)
    if (!gear) return null
    list.push(gear)
  }
  return list
}

function parseChain(value: unknown): QuoteChainLink[] | null {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > 200) return null
  const list: QuoteChainLink[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') return null
    const row = entry as Record<string, unknown>
    const name = clip(row.name, 120)
    if (!name) return null
    const cable = row.cableToNextCm
    let cableToNextCm: number | null = null
    if (cable != null && cable !== '') {
      const num = Number(cable)
      if (!Number.isFinite(num) || num < 0 || num > 500) return null
      cableToNextCm = Math.round(num * 10) / 10
    }
    list.push({ brand: clip(row.brand, 80), name, cableToNextCm })
  }
  return list
}

function parseImage(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  const base = trimmed.startsWith('data:') ? trimmed.slice(trimmed.indexOf(',') + 1) : trimmed
  const compact = base.replace(/\s/g, '')
  if (compact.length < 80 || compact.length > 8_000_000) return null
  if (!compact.startsWith('iVBORw0KGgo')) return null
  if (!/^[A-Za-z0-9+/=]+$/.test(compact)) return null
  return compact
}
