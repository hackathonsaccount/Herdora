// Public email addresses are resolved by HERDORA. Only opaque internal login aliases
// reach Auth. These aliases do not assert ownership of an external email address.
const base = Deno.env.get('SUPABASE_URL') + '/auth/v1'
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const alias = (id: string) => 'farm-' + id + '@login.herdora.invalid'
async function request(path: string, payload: unknown, method = 'POST') {
  const r = await fetch(base + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + service,
      apikey: service,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(9500),
  })
  if (!r.ok) {
    if (path.startsWith('/token') && [400, 422].includes(r.status)) return null
    throw Error('Identity unavailable')
  }
  return r.json()
}
export const identity = {
  async create(owner: string, password: string) {
    const u = await request('/admin/users', {
      email: alias(owner),
      password,
      email_confirm: true,
      app_metadata: { origin: 'herdora' },
    })
    if (!u?.id) throw Error('Auth unavailable')
    return u.id
  },
  async verify(owner: string, id: string, password: string) {
    const session = await request('/token?grant_type=password', { email: alias(owner), password })
    return !!id && session?.user?.id === id
  },
  async reset(id: string, password: string) {
    await request('/admin/users/' + encodeURIComponent(id), { password }, 'PUT')
  },
}
