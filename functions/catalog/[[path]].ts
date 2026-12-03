interface Env {
  IMAGE_UPSTREAM?: string
}

// Proxy temporário do acervo público, com CORS, até as fotos irem para o R2.
// Só libera thumb/ e img/ do catálogo. Não é um proxy aberto.
export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors() })
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Método não suportado', { status: 405, headers: cors() })
  }

  const raw = params.path
  const rel = (Array.isArray(raw) ? raw : raw ? [raw] : []).join('/')
  if (!/^(thumb|img)\/[A-Za-z0-9._-]+$/.test(rel)) {
    return new Response('Não encontrado', { status: 404, headers: cors() })
  }

  const upstreamBase = (env.IMAGE_UPSTREAM || 'https://pedalplayground.com/catalog').replace(/\/$/, '')
  const upstream = await fetch(`${upstreamBase}/${rel}`, { cf: { cacheEverything: true, cacheTtl: 60 * 60 * 24 * 30 } })
  const headers = new Headers(cors())
  const type = upstream.headers.get('content-type')
  if (type) headers.set('content-type', type)
  headers.set('cache-control', 'public, max-age=604800')
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers })
}

function cors(): HeadersInit {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, HEAD, OPTIONS',
    'access-control-allow-headers': '*',
  }
}
