import type { Row } from './common.ts'
type Env = Cloudflare.Env
export function stripeMode(env: Env) {
  const mode = env.HERDORA_STRIPE_MODE
  return (mode === 'live' || mode === 'test') &&
    env.STRIPE_SECRET_KEY?.startsWith('sk_' + mode + '_') &&
    env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_')
    ? mode
    : ''
}
async function stripe(env: Env, path: string, form?: Record<string, string>, key?: string) {
  if (!stripeMode(env)) throw Error()
  const headers: Record<string, string> = { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY }
  if (key) headers['Idempotency-Key'] = key
  const response = await fetch('https://api.stripe.com/v1/' + path, {
    method: form ? 'POST' : 'GET',
    headers,
    body: form ? new URLSearchParams(form) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw Error()
  return (await response.json()) as Row
}
export async function paymentPage(env: Env, me: Row, origin: string, plan: string, amount: number) {
  const db = env.DB,
    owner = me.id
  const read = () =>
    db.prepare('SELECT * FROM stripe_accounts WHERE owner=?').bind(owner).first<Row>()
  let account = await read()
  if (!account && plan) {
    const result = await stripe(
      env,
      'customers',
      { email: me.email, 'metadata[herdora]': owner },
      'customer-' + owner,
    )
    await db
      .prepare('INSERT OR IGNORE INTO stripe_accounts(owner,customer) VALUES(?,?)')
      .bind(owner, result.id)
      .run()
    account = await read()
  }
  if (!account) throw Error()
  const customer = account.customer
  const home = origin + '/' + me.role + '/billing'
  if (!plan) {
    const portal = await stripe(env, 'billing_portal/sessions', { customer, return_url: home })
    if (new URL(portal.url).origin !== 'https://billing.stripe.com') throw Error()
    return portal.url
  }
  if (!Number.isInteger(amount) || amount < 50) throw Error()
  const subs = await stripe(
    env,
    'subscriptions?customer=' + encodeURIComponent(customer) + '&status=all&limit=100',
  )
  if (subs.data.some((s: Row) => !['canceled', 'incomplete_expired'].includes(s.status)))
    throw Error()
  const sessions = await stripe(
    env,
    'checkout/sessions?customer=' + encodeURIComponent(customer) + '&status=open&limit=10',
  )
  const open = sessions.data.find((s: Row) => s.mode === 'subscription')
  if (open && (open.metadata?.plan !== plan || open.metadata?.amount !== String(amount)))
    throw Error()
  const result =
    open ||
    (await stripe(
      env,
      'checkout/sessions',
      {
        customer,
        mode: 'subscription',
        success_url: home + '?checkout=returned',
        cancel_url: home,
        client_reference_id: owner,
        'metadata[plan]': plan,
        'metadata[amount]': String(amount),
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][product_data][name]': 'HERDORA ' + plan,
        'line_items[0][price_data][recurring][interval]': 'month',
        'line_items[0][price_data][unit_amount]': String(amount),
        'line_items[0][quantity]': '1',
        'subscription_data[metadata][herdora]': owner,
        'subscription_data[metadata][plan]': plan,
      },
      'checkout-' + owner + '-' + Math.floor(Date.now() / 1800000),
    ))
  if (new URL(result.url).origin !== 'https://checkout.stripe.com') throw Error()
  return result.url
}
async function verified(raw: string, header: string, secret: string) {
  const t = header
    .split(',')
    .find((x) => x.startsWith('t='))
    ?.slice(2)
  if (!t || !/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  for (const pair of header.split(',')) {
    if (!/^v1=[a-f0-9]{64}$/.test(pair)) continue
    const signature = Uint8Array.from(pair.slice(3).match(/../g)!, (x) => parseInt(x, 16))
    if (await crypto.subtle.verify('HMAC', key, signature, encoder.encode(t + '.' + raw)))
      return true
  }
  return false
}
export async function webhook(req: Request, env: Env) {
  const mode = stripeMode(env),
    db = env.DB
  const ok = () => Response.json({ received: true })
  if (!mode) return new Response(null, { status: 404 })
  const raw = await req.text()
  if (
    raw.length > 1000000 ||
    !(await verified(raw, req.headers.get('stripe-signature') || '', env.STRIPE_WEBHOOK_SECRET!))
  )
    return new Response(null, { status: 400 })
  try {
    const event = JSON.parse(raw)
    const kind = event.type
    if (
      event.livemode !== (mode === 'live') ||
      ![
        'customer.subscription.created',
        'customer.subscription.updated',
        'customer.subscription.deleted',
        'invoice.paid',
        'invoice.payment_failed',
      ].includes(kind)
    )
      return ok()
    const object = event.data.object,
      customer = object.customer
    const account = await db
      .prepare('SELECT * FROM stripe_accounts WHERE customer=?')
      .bind(customer)
      .first<Row>()
    if (
      !account ||
      (await db.prepare('SELECT id FROM stripe_events WHERE id=?').bind(event.id).first())
    )
      return ok()
    const batch = []
    if (kind.startsWith('customer.subscription.')) {
      const latest = await stripe(env, 'subscriptions/' + encodeURIComponent(object.id))
      if (
        latest.customer !== customer ||
        latest.metadata?.herdora !== account.owner ||
        !['Starter', 'Growth', 'Professional', 'Practice'].includes(latest.metadata?.plan)
      )
        return ok()
      if (
        !['canceled', 'incomplete_expired'].includes(latest.status) ||
        !account.subscription ||
        account.subscription === latest.id
      )
        batch.push(
          db
            .prepare(
              'UPDATE stripe_accounts SET subscription=?,plan=?,state=?,updated=CURRENT_TIMESTAMP WHERE customer=?',
            )
            .bind(latest.id, latest.metadata.plan, latest.status, customer),
        )
    }
    batch.push(
      db
        .prepare('INSERT INTO stripe_events VALUES(?,?,?,?,?,?,?)')
        .bind(
          event.id,
          customer,
          kind,
          event.created,
          object.id,
          object.amount_paid ?? null,
          object.currency ?? null,
        ),
    )
    await db.batch(batch)
    return ok()
  } catch {
    return new Response(null, { status: 503 })
  }
}
