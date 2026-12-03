import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin, PreviewServer, ViteDevServer } from 'vite'
import { loadEnv } from 'vite'
import { deliveryMode, validateQuote } from '../shared/quote'

export function quoteDevPlugin(): Plugin {
  return {
    name: 'ducktone-quote-dev',
    configureServer(server) {
      attach(server.middlewares, readEnv(server))
    },
    configurePreviewServer(server) {
      attach(server.middlewares, readEnv(server))
    },
  }
}

function readEnv(server: ViteDevServer | PreviewServer): Record<string, string> {
  return loadEnv(server.config.mode, process.cwd(), '')
}

function attach(middlewares: Connect.Server, env: Record<string, string>) {
  middlewares.use('/api/orcamento', (req, res) => {
    void handle(req as IncomingMessage, res as ServerResponse, env).catch(() => {
      res.statusCode = 500
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ ok: false, fallback: true, error: 'Falha local.' }))
    })
  })
}

async function handle(req: IncomingMessage, res: ServerResponse, env: Record<string, string>) {
  if (req.method === 'GET') {
    const mode = deliveryMode(env)
    send(res, 200, { configured: mode !== 'unconfigured', mode })
    return
  }
  if (req.method !== 'POST') {
    send(res, 405, { ok: false, error: 'Método não suportado.' })
    return
  }
  const raw = await readBody(req, 12_000_000)
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    send(res, 400, { ok: false, error: 'Não consegui ler o pedido.' })
    return
  }
  const parsed = validateQuote(body)
  if (!parsed.ok) {
    send(res, 400, { ok: false, error: parsed.error })
    return
  }
  const mode = deliveryMode(env)
  if (mode !== 'webhook') {
    send(res, 200, { ok: false, mode: mode === 'email' ? 'email' : 'unconfigured', fallback: true })
    return
  }
  const upstream = await fetch(env.ORCAMENTO_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ source: 'ducktone-planner', ...parsed.value }),
  })
  if (!upstream.ok) {
    send(res, 502, { ok: false, mode: 'webhook', fallback: true, error: 'O destino recusou o pedido.' })
    return
  }
  send(res, 200, { ok: true, mode: 'webhook' })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage, limit: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer | string) => {
      const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
      size += buffer.length
      if (size > limit) {
        reject(new Error('too big'))
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
