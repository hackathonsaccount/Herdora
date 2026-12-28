import type { Actions } from './one.ts'
import { slots, today, type Row } from './common.ts'
import { money } from './farm.ts'
import { marketData } from './market.ts'
import { validQuote, comparisons } from './offers.ts'

export async function vetMatches(c: Actions, a: Row | null, s: string) {
  const { all, scope, uid } = c
  const vets = await all(
    "SELECT id,name,profile,scope FROM users WHERE role='vet' AND ((scope=? AND state='Demo') OR (scope='' AND state='Verified' AND ?='')) ORDER BY scope,rowid",
    scope || uid,
    scope,
  )
  const busy = await all(
    "SELECT start,vet FROM appointments WHERE status NOT IN ('Cancelled','Declined','No-show') AND start>=? AND vet IN (SELECT id FROM users WHERE scope=? OR scope='')",
    today(),
    scope || uid,
  )
  const taken = a
    ? new Set(
        (
          await all(
            "SELECT start FROM appointments WHERE animal=? AND farmer=? AND status NOT IN ('Cancelled','Declined','No-show') AND start>=?",
            a.id,
            uid,
            today(),
          )
        ).map((t) => t.start),
      )
    : new Set()
  const service = /virtual|online|video|افتراضي/i.test(s)
    ? 'Virtual'
    : /in.person|on.site/i.test(s)
      ? 'In-person'
      : ''
  const location = s
    .match(
      /\b(?:near|in(?![- ]person))\s+([a-z ]+?)(?=\s+(?:tomorrow|today|by|with|under|below|and|for|after|before|at)\b|[.?!,]|$)/i,
    )?.[1]
    ?.trim()
    .toLowerCase()
  return vets
    .map((v) => {
      const profile = JSON.parse(v.profile)
      return {
        id: v.id,
        name: v.name,
        demo: !!v.scope,
        location: profile.location,
        specialty: profile.specialty,
        fee: profile.fee,
        species: profile.species,
        services: ['Virtual', 'In-person'].filter(
          (k) => profile.services?.includes(k) && (!service || service === k),
        ),
        times: slots(
          { profile },
          busy.filter((b) => b.vet === v.id).map((b) => b.start),
        )
          .filter((t) => !taken.has(t))
          .slice(0, 1500),
      }
    })
    .filter(
      (v) =>
        (!a || v.species?.includes(a.species)) &&
        v.services.length &&
        (!location || String(v.location).toLowerCase().includes(location)),
    )
}
export async function supplies(c: Actions, s: string) {
  const data: Row = {}
  await marketData(c, data)
  const category = /feed|fodder|hay|grain|علف|أعلاف/i.test(s)
    ? 'Feed'
    : /equipment|trough/i.test(s)
      ? 'Equipment'
      : /service|repair/i.test(s)
        ? 'Services'
        : ''
  const query = s.match(/\b(hay|trough|bedding|grain|straw|fence)\b/i)?.[0].toLowerCase()
  const match = (r: Row) =>
    (!category || r.category === category) && (!query || r.title.toLowerCase().includes(query))
  const products: Row[] = data.listings.filter(match)
  const quotes: Row[] = data.enquiries.filter(match).filter(validQuote)
  const groups = comparisons(quotes)
  return { products, quotes, groups }
}
export async function prepare(c: Actions, p: Row) {
  const {
    uid,
    scope,
    actor,
    sessionId,
    access,
    role,
    first,
    required,
    one,
    id,
    number,
    q,
    add,
    commit,
    plans,
  } = c
  const check: Actions['check'] = c.check
  check(role === 'farmer' && access === 'Owner', 'Only the owner can send requests.')
  const tool = one(p.tool, [
    'request_vet_appointment',
    'request_supplier_quote',
    'create_order_request',
  ])
  const a = p.animal
    ? await first(
        'SELECT id,tag,name,species FROM animals WHERE owner=? AND id=?',
        uid,
        required(p.animal),
      )
    : null
  check(!p.animal || a)
  const t = (en: string, ar: string) => (p.lang === 'ar' ? ar : en)
  let payload: Row, answer: string, link: string
  if (tool === 'request_vet_appointment') {
    check(a && p.share === 'on', 'Choose an animal and approve access to its records.')
    const v = (await vetMatches(c, a, '')).find((v) => v.id === p.vet)
    check(
      v && v.times.includes(p.start) && v.services.includes(p.service),
      'Choose a current time and available service.',
    )
    payload = {
      action: 'book',
      animal: a.id,
      vet: v.id,
      service: p.service,
      start: p.start,
      fee: v.fee,
      concern: required(p.concern, 800),
    }
    link = 'appointments'
    answer = [
      a.name + ' · ' + a.tag,
      v.name + ' · ' + v.location,
      p.service +
        ' · ' +
        new Date(p.start).toLocaleString('en', { timeZone: c.me.profile.zone || 'UTC' }) +
        ' ' +
        (c.me.profile.zone || 'UTC') +
        ' · USD ' +
        v.fee,
      payload.concern,
      t(
        'Share this animal’s profile and records through the visit and for 30 days after it. Request only. No payment.',
        'تتم مشاركة السجل حتى ٣٠ يوماً بعد الزيارة. هذا طلب فقط دون دفع.',
      ),
    ].join('\n')
  } else {
    const { products, quotes } = await supplies(c, '')
    if (tool === 'request_supplier_quote') {
      const item = products.find((r) => r.id === p.listing)
      check(item && item.stock !== 'Out of stock', 'This listing is unavailable.')
      const qty = number(p.qty, 100000, item.minimum),
        rate = item.feeRate ?? plans.MarketFee
      payload = {
        action: 'sendQuote',
        animal: a?.id || null,
        id: item.id,
        qty,
        rate,
        message: required(p.message, 600),
        confirm: true,
      }
      answer = [
        t('Request a quote from ', 'طلب عرض سعر من ') + item.business,
        item.title +
          ' · ' +
          qty +
          ' × ' +
          item.unit +
          ' · ' +
          money(qty * item.price, item.currency) +
          ' before delivery (list estimate)',
        payload.message,
        'Supplier fee on completion ' +
          rate +
          '%. Only the farm name, product, quantity and your message are shared.' +
          (a ? ' Private link to ' + a.name + ' · ' + a.tag + '.' : ''),
      ].join('\n')
    } else {
      const offer = quotes.find((r) => r.id === p.enquiry)
      check(offer, 'Choose an open quote that has not expired.')
      payload = { action: 'quoteState', id: offer.id, state: 'Order requested', confirm: true }
      answer = [
        t('Send order request to ', 'إرسال طلب إلى ') + offer.business,
        offer.title +
          ' · ' +
          offer.qty +
          ' × ' +
          offer.unit +
          ' · ' +
          money(offer.amount, offer.currency),
        offer.shipping == null
          ? 'Check delivery costs with supplier.'
          : 'Includes delivery of ' + money(offer.shipping, offer.currency),
        offer.eta,
        offer.terms,
        offer.reply,
        offer.expires ? 'Valid through ' + offer.expires + ' UTC' : 'No expiry provided',
        t('Requires supplier acceptance. No payment.', 'يتطلب قبول المورد. دون دفع.'),
      ]
        .filter(Boolean)
        .join('\n')
    }
    link = 'market'
  }
  const key = id(),
    now = Date.now()
  add(
    q('DELETE FROM action_drafts WHERE expires<=?', now),
    q(
      'INSERT INTO action_drafts VALUES(?,?,?,?,?,?,?,?)',
      key,
      uid,
      'connected',
      JSON.stringify(payload),
      now + 600000,
      actor,
      sessionId,
      now,
    ),
  )
  return commit({
    draft: key,
    answer,
    source: scope ? 'Demo' : 'Farm',
    external: true,
    link,
    intent: tool,
  })
}
export async function approved(c: Actions, p: Row) {
  const check: Actions['check'] = c.check
  const d = await c.first(
    "SELECT * FROM action_drafts WHERE id=? AND owner=? AND actor=? AND session=? AND intent='connected' AND expires>?",
    c.required(p.id),
    c.uid,
    c.actor,
    c.sessionId,
    Date.now(),
  )
  if (!d) return
  check(
    c.access === 'Owner' && c.role === 'farmer' && p.confirm === true,
    'Confirm the request before sending.',
  )
  const payload = JSON.parse(d.payload)
  c.one(payload.action, ['book', 'sendQuote', 'quoteState'])
  c.add(
    c.q('INSERT INTO applied_drafts(id,actor) VALUES(?,?)', d.id, c.actor),
    c.q('DELETE FROM action_drafts WHERE id=?', d.id),
    c.q(
      "INSERT INTO one_events(id,owner,actor,kind,stage,elapsed) VALUES(?,?,?,?,'Confirmed',?)",
      d.id,
      c.uid,
      c.actor,
      payload.action,
      Date.now() - d.started,
    ),
    c.event('One confirmed ' + payload.action, d.id),
  )
  return payload
}
