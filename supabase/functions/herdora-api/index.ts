import {identity} from './identity.ts'
import postgres from 'npm:postgres@3.4.7'
import { farmStore, type Executor } from '../../../lib/postgres.ts'
import { handle } from '../../../lib/server.ts'
import { webhook } from '../../../lib/payments.ts'
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  prepare: false,
  max: 2,
  idle_timeout: 12,
  connect_timeout: 8,
  types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } },
  onnotice: () => {},
})
function executor(client: any): Executor {
  return {
    pipeline: true,
    query: async (text, values) => {
      const rows = await client.unsafe(text, values)
      return { rows, count: rows.count ?? 0 }
    },
    transaction: (fn) => client.savepoint((tx: any) => fn(executor(tx))),
  }
}
const storageBase = Deno.env.get('SUPABASE_URL') + '/storage/v1/object/herdora-private'
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
async function object(key: string, method: string, body?: Uint8Array) {
  if (!key || key.split('/').some((k) => !k || k === '.' || k === '..')) throw Error('Invalid key')
  const mime = body?.[0] === 37 ? 'application/pdf' : body?.[0] === 137 ? 'image/png' : 'image/jpeg'
  const r = await fetch(storageBase + '/' + key.split('/').map(encodeURIComponent).join('/'), {
    method,
    redirect: 'error',
    headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': mime },
    body,
  })
  if (!r.ok) throw Error('Storage failed')
  return r
}
const bucket = {
  async put(k: string, bytes: any) {
    await object(k, 'POST', new Uint8Array(bytes))
  },
  async get(k: string) {
    const r = await object(k, 'GET')
    return { body: r.body! }
  },
  async delete(k: string) {
    await object(k, 'DELETE')
  },
}
const fail = (status: number) => new Response(null, { status })
async function hash(s: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
}
Deno.serve(async (request) => {
  const key = request.headers.get('x-herdora-site')
  if (request.method !== 'POST' || !key || key.length < 40 || key.length > 180) return fail(401)
  try {
    const match = await sql.unsafe(
      "select id from herdora.site_access where id='chatgpt' and digest=$1",
      [await hash(key)],
    )
    if (!match.length) return fail(401)
    const packet = await request.json()
    if (packet.cutover === 'state') return Response.json({ ready: true })
    const { path, origin, headers, method, body, config } = packet
    if (
      !/^\/api(?:\/stripe)?(?:\?|$)/.test(path) ||
      !['GET', 'POST'].includes(method) ||
      new URL(origin).origin !== origin
    )
      return fail(400)
    const req = new Request(origin + path, { method, headers, body })
    const resp = await sql
      .begin(async (tx) => {
        await tx.unsafe('set local search_path=herdora,extensions,pg_catalog')
        const env = { ...config, AUTH:identity, DEBUG_TEST: false, BUCKET: bucket, DB: farmStore(executor(tx)) }
        const out =
          path.split('?')[0] === '/api/stripe' ? await webhook(req, env) : await handle(req, env)
        if (out.status >= 500 || out.status === 409 || (!out.ok && method==='POST' && path.startsWith('/api?')===false && body?.includes('recover'))) throw out
        return out
      })
      .catch((e) => {
        if (e instanceof Response) return e
        throw e
      })
    const h = new Headers(resp.headers),
      cookie = h.get('set-cookie')
    if (cookie) {
      h.delete('set-cookie')
      h.set('x-herdora-cookie', cookie)
    }
    h.set('x-herdora-result', '1')
    return new Response(resp.body, { status: resp.status, headers: h })
  } catch (e) {
    console.error('Herdora service error', /^[0-9A-Z]{5}$/.test(e?.code) ? e.code : 'request')
    return fail(503)
  }
})
