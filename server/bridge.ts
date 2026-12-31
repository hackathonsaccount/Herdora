import { boundedText } from '../lib/request-body.ts'
import { GET as field } from '../app/field/route.ts'
type Settings = Record<string, string>
const settings = [
  'MAPBOX_ACCESS_TOKEN','AI_MONTHLY_LIMIT','MAP_MONTHLY_LIMIT','FREEAI_API_KEY',
  'FREEAI_MODEL',
  'FREEAI_BASE_URL',
  'ONE_PROVIDER',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_MODEL',
  'HERDORA_ADMIN_ID',
  'STUN_URL',
  'TURN_URL',
  'TURN_USERNAME',
  'TURN_CREDENTIAL',
  'HERDORA_STRIPE_MODE',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'OPENAI_API_KEY',
]
function error(status = 503) {
  return Response.json(
    {
      error:
        status === 503 ? 'Farm connection unavailable. Please retry.' : 'Check request details.',
    },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}
export async function remote(env: Settings, packet: unknown) {
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL) || !env.HERDORA_SITE_TOKEN)
    throw new Error('Configuration required')
  return fetch(env.SUPABASE_URL + '/functions/v1/herdora-api', {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      'x-region': env.SUPABASE_REGION || 'eu-central-1',
      'X-Herdora-Site': env.HERDORA_SITE_TOKEN,
    },
    body: JSON.stringify(packet),
    signal: AbortSignal.timeout(54000),
  })
}
export async function bridge(request: Request, env: Settings, trusted = true) {
  const u = new URL(request.url),
    method = request.method
  if (!['/api', '/api/stripe'].includes(u.pathname) || !['GET', 'POST'].includes(method))
    return error(405)
  if (
    method === 'POST' &&
    request.headers.get('origin') &&
    request.headers.get('origin') !== u.origin
  )
    return error(403)
  const body = method === 'POST' ? await boundedText(request, 1900000) : undefined
  if (body === null) return error(413)
  const headers: Record<string, string> = {}
  for (const key of [
    'content-type',
    'stripe-signature',
    'authorization',
    ...(trusted ? ['oai-authenticated-user-id'] : []),
  ]) {
    const v = request.headers.get(key)
    if (v) headers[key] = v
  }
  headers.cookie = (request.headers.get('cookie') || '')
    .split(';')
    .map((x) => x.trim())
    .filter((x) => /^av_(session|practice)=/.test(x))
    .join('; ')
  if (trusted) headers['x-herdora-ip'] = request.headers.get('cf-connecting-ip') || ''
  const config = Object.fromEntries(settings.filter((k) => env[k]).map((k) => [k, env[k]]))
  let action = '',
    cloud = false
  if (body && u.pathname === '/api') {
    try {
      const input = JSON.parse(body)
      action = input.action
      cloud = input.cloud === true
    } catch {
      return error(400)
    }
  }
  if(action!=='atlasMap')delete config.MAPBOX_ACCESS_TOKEN
  if (!(action === 'insightAI'||action === 'farmExplain' || action === 'farmHealth' || (action === 'one' && cloud))) {
    for (const k of ['FREEAI_API_KEY', 'DEEPSEEK_API_KEY']) if (config[k]) config[k] = 'available'
  }
  if (action !== 'providerTag') delete config.OPENAI_API_KEY

  try {
    const out = await remote(env, {
      origin: u.origin,
      path: u.pathname + u.search,
      headers,
      method,
      body,
      config,
    })
    if (out.headers.get('x-herdora-result') !== '1') {
      console.warn('Farm service returned', out.status)
      return error()
    }
    const outHeaders = new Headers({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin',
    })
    for (const key of [
      'content-type',
      'content-disposition',
      'content-security-policy',
      'x-herdora-cookie',
    ]) {
      const v = out.headers.get(key)
      if (v) outHeaders.set(key === 'x-herdora-cookie' ? 'set-cookie' : key, v)
    }
    return new Response(out.body, { status: out.status, headers: outHeaders })
  } catch {
    return error()
  }
}
declare const SITE_SHELL: string
export default {
  async fetch(request: Request, env: Settings) {
    const path = new URL(request.url).pathname.replace(/\/$/, '')
    if (path === '/api' || path === '/api/stripe') return bridge(request, env)
    if (path === '/field') return field()
    if (request.method !== 'GET' && request.method !== 'HEAD') return error(405)
    if (/\.[a-z0-9]{2,6}$/i.test(path)) return new Response('Missing asset', { status: 404 })
    return new Response(SITE_SHELL, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    })
  },
}
