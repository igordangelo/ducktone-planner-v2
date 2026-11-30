import { buildSummary } from '../../shared/summary'
import { deliveryMode, validateQuote, type DeliveryEnv, type QuotePayload } from '../../shared/quote'

export const onRequestGet: PagesFunction<DeliveryEnv> = async ({ env }) => {
  const mode = deliveryMode(env)
  return json({ configured: mode !== 'unconfigured', mode })
}

export const onRequestPost: PagesFunction<DeliveryEnv> = async ({ request, env }) => {
  const length = Number(request.headers.get('content-length') || 0)
  if (length > 12_000_000) return json({ ok: false, error: 'Arquivo grande demais.' }, 413)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: 'Não consegui ler o pedido.' }, 400)
  }

  const parsed = validateQuote(body)
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400)

  const mode = deliveryMode(env)
  if (mode === 'unconfigured') return json({ ok: false, mode, fallback: true })

  try {
    if (mode === 'webhook') {
      const webhook = env.ORCAMENTO_WEBHOOK_URL?.trim() ?? ''
      const upstream = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ source: 'ducktone-planner', receivedAt: new Date().toISOString(), ...parsed.value }),
      })
      if (!upstream.ok) {
        console.error(JSON.stringify({ message: 'webhook recusou o pedido', status: upstream.status }))
        return json({ ok: false, mode, fallback: true, error: 'O destino recusou o pedido.' }, 502)
      }
      return json({ ok: true, mode })
    }

    const sent = await sendResend(env, parsed.value)
    if (!sent.ok) {
      console.error(JSON.stringify({ message: 'e-mail recusado', status: sent.status }))
      return json({ ok: false, mode, fallback: true, error: 'O e-mail não saiu.' }, 502)
    }
    return json({ ok: true, mode })
  } catch (error) {
    console.error(JSON.stringify({ message: 'falha ao encaminhar', detail: error instanceof Error ? error.message : 'erro' }))
    return json({ ok: false, mode: 'error', fallback: true, error: 'Falha ao encaminhar.' }, 502)
  }
}

async function sendResend(env: DeliveryEnv, quote: QuotePayload): Promise<{ ok: boolean; status: number }> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: env.ORCAMENTO_EMAIL_FROM,
      to: [env.ORCAMENTO_EMAIL_TO],
      subject: `Orçamento DuckTone: ${quote.projectName}`,
      text: buildSummary(quote),
      attachments: [{ filename: 'ducktone-layout.png', content: quote.imagePng }],
    }),
  })
  return { ok: response.ok, status: response.status }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}
