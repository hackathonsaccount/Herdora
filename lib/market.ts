import type { Actions } from './one.ts'
import { cents } from './one.ts'
import type { Row } from './common.ts'
import { currencies } from './farm.ts'
import { productTypes, today } from './common.ts'
const supplierView =
  "json_extract(u.profile,'$.company') business,json_extract(u.profile,'$.location') location,json_extract(u.profile,'$.country') country,json_extract(u.profile,'$.bio') bio,u.state supplierState"
const catalog = ' FROM listings l JOIN users u ON u.id=l.supplier '
const verified = " AND ((u.scope='' AND u.state='Verified') OR (u.scope<>'' AND u.state='Demo'))"
const quotes =
  ' FROM enquiries e JOIN listings l ON l.id=e.listing JOIN users u ON u.id=l.supplier JOIN farms f ON e.farmer=f.owner '
export async function marketData(
  c: Pick<Actions, 'role' | 'scope' | 'uid' | 'all' | 'first'>,
  data: Row,
) {
  const { scope, role, uid, all, first } = c,
    farmer = role === 'farmer',
    supplier = role === 'supplier',
    admin = role === 'admin'
  if (farmer || supplier || admin) {
    const filter = farmer ? "l.state='Listed'" + verified : supplier ? 'l.supplier=?' : '1=1'
    data.listings = await all(
      "SELECT l.*,(SELECT r.rate FROM market_rules r WHERE r.scope=u.scope AND r.country=json_extract(u.profile,'$.country') COLLATE NOCASE AND r.category=l.category) feeRate," +
        supplierView +
        catalog +
        ' WHERE u.scope=? AND ' +
        filter +
        " ORDER BY (l.category='Feed') DESC,l.rowid DESC",
      scope,
      ...(supplier ? [uid] : []),
    )
    data.enquiries = await all(
      'SELECT e.*,l.title,l.supplier,l.category,l.stock,l.state listingState,l.unit,l.currency,f.name farm,' +
        supplierView +
        ",CASE WHEN e.state='Completed' THEN CAST(ROUND(e.amount*e.rate/100.0) AS INTEGER) ELSE 0 END fee" +
        quotes +
        ' WHERE u.scope=?' +
        (farmer ? ' AND e.farmer=?' : supplier ? ' AND l.supplier=?' : '') +
        ' ORDER BY e.updated DESC,e.rowid DESC',
      scope,
      ...(admin ? [] : [uid]),
    )
    if (admin) data.marketRules = await all('SELECT * FROM market_rules WHERE scope=?', scope)
    if (admin)
      data.flags = await all(
        'SELECT r.*,l.title FROM listing_reports r JOIN listings l ON l.id=r.listing JOIN users u ON u.id=l.supplier WHERE u.scope=? ORDER BY r.rowid DESC',
        scope,
      )
  }
  if (role === 'supplier' || role === 'vet' || role === 'practice') {
    const plan = role === 'supplier' ? 'Supplier' : role === 'vet' ? 'Vet' : 'Practice'
    data.businessPlan = plan
    data.subscription = await first('SELECT * FROM subscriptions WHERE subscriber=?', uid)
    data.reportTrial =
      data.subscription?.plan === plan && data.subscription?.status === 'Demo active'
  }
}
export const marketActions = [
  'marketRule',
  'listProduct',
  'listingState',
  'reportListing',
  'moderate',
  'sendQuote',
  'quoteState',
  'businessReport',
]
export async function marketAction(c: Actions, action: string, p: Row) {
  const {
    uid,
    scope,
    role,
    me,
    plans,
    first,
    all,
    q,
    add,
    commit,
    event,
    required,
    number,
    one,
    id,
    json,
  } = c
  const check: Actions['check'] = c.check
  const farmer = role === 'farmer',
    supplier = role === 'supplier',
    admin = role === 'admin'
  if (action === 'businessReport') {
    const plan =
      role === 'supplier'
        ? 'Supplier'
        : role === 'vet'
          ? 'Vet'
          : role === 'practice'
            ? 'Practice'
            : ''
    check(
      plan &&
        (await first(
          "SELECT 1 FROM subscriptions WHERE subscriber=? AND plan=? AND status='Demo active'",
          uid,
          plan,
        )),
      'Activate the reporting trial first.',
    )
    const report = supplier
      ? await all(
          'SELECT l.title label,e.state status,count(*) total FROM enquiries e JOIN listings l ON e.listing=l.id WHERE l.supplier=? GROUP BY l.id,e.state',
          uid,
        )
      : await all(
          'SELECT service label,status,count(*) total FROM appointments WHERE ' +
            (role === 'vet'
              ? 'vet=?'
              : "id IN (SELECT a.appointment FROM appointment_practices a JOIN staff s ON s.practice=a.practice JOIN appointments a2 ON a2.id=a.appointment AND a2.vet=s.vet WHERE a.practice=? AND s.permission IN ('Scheduling','Viewer'))") +
            ' GROUP BY service,status',
          uid,
        )
    return json({ report })
  }
  if (action === 'marketRule') {
    check(admin)
    const country = required(p.country, 80).toLowerCase(),
      category = one(p.category, productTypes)
    add(
      q(
        'INSERT INTO market_rules VALUES(?,?,?,?) ON CONFLICT(scope,country,category) DO UPDATE SET rate=excluded.rate',
        scope,
        country,
        category,
        number(p.rate, 100),
      ),
      event('Market rate ' + p.rate + '%', country + ' / ' + category),
    )
    return commit()
  }
  if (action === 'listProduct') {
    check(supplier)
    const price = cents(p.price),
      key = id()
    check(price > 0, 'Enter a positive unit price with up to two decimal places.')
    add(
      q(
        'INSERT INTO listings(id,supplier,title,category,unit,price,currency,details) VALUES(?,?,?,?,?,?,?,?)',
        key,
        uid,
        required(p.title, 100),
        one(p.category, productTypes),
        required(p.unit, 40),
        price,
        one(p.currency, currencies),
        required(p.details, 600),
      ),
      q(
        'UPDATE listings SET minimum=?,stock=?,delivery=? WHERE id=?',
        number(p.minimum ?? 1, 100000, 1),
        one(p.stock || 'Ask supplier', ['Ask supplier', 'Available', 'Preorder', 'Out of stock']),
        String(p.delivery || '').slice(0, 150),
        key,
      ),
      event('Product added', key),
    )
    return commit({ id: key })
  }
  if (action === 'moderate') {
    check(admin)
    const flag = await first(
      'SELECT r.* FROM listing_reports r JOIN listings l ON l.id=r.listing JOIN users u ON l.supplier=u.id WHERE r.id=? AND u.scope=? AND r.decision IS NULL',
      required(p.id),
      scope,
    )
    check(flag)
    const decision = one(p.decision, ['Hide', 'Dismiss'])
    add(
      q('UPDATE listing_reports SET decision=? WHERE id=? AND decision IS NULL', decision, flag.id),
      event('Listing review · ' + decision, flag.listing),
    )
    if (decision === 'Hide') add(q("UPDATE listings SET state='Removed' WHERE id=?", flag.listing))
    return commit()
  }
  if (action === 'quoteState') {
    const t = await first(
      'SELECT e.*,l.supplier,l.state product,l.stock,u.state seller' +
        quotes +
        ' WHERE e.id=? AND u.scope=?',
      required(p.id),
      scope,
    )
    check(t && p.confirm === true)
    const seller = supplier && uid === t.supplier,
      buyer = farmer && uid === t.farmer
    const next = required(p.state)
    const can =
      (seller &&
        ((t.state === 'Requested' && ['Quoted', 'Declined'].includes(next)) ||
          (t.state === 'Order requested' && ['Accepted', 'Declined'].includes(next)) ||
          (t.state === 'Accepted' && next === 'Dispatched'))) ||
      (buyer &&
        ((t.state === 'Quoted' && next === 'Order requested') ||
          (['Accepted', 'Dispatched'].includes(t.state) &&
            ['Completed', 'Disputed'].includes(next)) ||
          (['Requested', 'Quoted', 'Order requested'].includes(t.state) &&
            next === 'Cancelled'))) ||
      (admin && (t.state === 'Completed' || t.state === 'Disputed') && next === 'Refunded') ||
      (admin && t.state === 'Disputed' && next === 'Cancelled')
    check(can, 'This update is unavailable. Refresh and review the latest status.')
    if (['Quoted', 'Order requested', 'Accepted', 'Dispatched'].includes(next))
      check(
        ['Demo', 'Verified'].includes(t.seller) && t.product === 'Listed',
        'This supplier or product is no longer listed.',
      )
    if (next === 'Order requested' || next === 'Accepted')
      check(
        (!t.expires || t.expires >= today()) && t.stock !== 'Out of stock',
        'This offer expired or is unavailable.',
      )
    const amount = next === 'Quoted' ? cents(p.amount) : t.amount,
      reply = next === 'Quoted' ? required(p.reply, 500) : t.reply
    if (next === 'Quoted') check(amount > 0, 'Enter a positive total quote.')
    if (next === 'Quoted') {
      const shipping =
        p.shipping == null || p.shipping === ''
          ? null
          : Number(p.shipping) === 0
            ? 0
            : cents(p.shipping)
      check(
        shipping === null ||
          (shipping <= amount && (shipping > 0 || /^0(\.00?)?$/.test(String(p.shipping)))),
        'Enter the delivery charge included in the quote total.',
      )
      const expires = p.expires ? c.date(p.expires) : null
      check(!expires || expires >= today(), 'Choose today or a future date.')
      add(
        q(
          'UPDATE enquiries SET shipping=?,expires=?,eta=?,terms=? WHERE id=? AND state=?',
          shipping,
          expires,
          String(p.eta || '').slice(0, 100),
          String(p.terms || '').slice(0, 300),
          t.id,
          t.state,
        ),
      )
    }
    // A stale transition cannot leave an audit entry. A NULL request aborts the entire database transaction.
    const key = id()
    add(
      q(
        'INSERT INTO request_events(id,request,actor,state) VALUES(?,(SELECT id FROM enquiries WHERE id=? AND state=?),?,?)',
        key,
        t.id,
        t.state,
        c.actor,
        next,
      ),
      q(
        'UPDATE enquiries SET state=?,amount=?,reply=?,updated=CURRENT_TIMESTAMP WHERE id=? AND state=?',
        next,
        amount,
        reply,
        t.id,
        t.state,
      ),
      event('Market · ' + next, t.id),
    )
    return commit()
  }
  const item = await first(
    "SELECT l.*,u.state seller,json_extract(u.profile,'$.country') country" +
      catalog +
      ' WHERE l.id=? AND u.scope=?',
    required(p.id),
    scope,
  )
  check(item, 'Listing unavailable.')
  if (action === 'listingState') {
    check(supplier && item.supplier === uid && item.state !== 'Removed')
    const next = one(p.state, ['Listed', 'Paused'])
    add(
      q("UPDATE listings SET state=? WHERE id=? AND state<>'Removed'", next, item.id),
      event('Listing · ' + next, item.id),
    )
    return commit()
  }
  check(farmer && item.state === 'Listed' && item.seller === (scope ? 'Demo' : 'Verified'))
  const key = id()
  if (action === 'reportListing') {
    add(
      q(
        'INSERT INTO listing_reports(id,listing,author,reason) VALUES(?,?,?,?)',
        key,
        item.id,
        uid,
        required(p.reason, 500),
      ),
      event('Listing reported', item.id),
    )
  } else {
    check(action === 'sendQuote' && p.confirm === true, 'Review your request first.')
    const rule = await first(
      'SELECT rate FROM market_rules WHERE scope=? AND country=? COLLATE NOCASE AND category=?',
      scope,
      item.country,
      item.category,
    )
    const rate = rule?.rate ?? plans.MarketFee
    check(
      item.stock !== 'Out of stock' && Number(p.qty) >= item.minimum,
      'Check stock and the minimum quantity.',
    )
    check(Number(p.rate) === rate, 'The fee changed. Please review again.')
    add(
      q(
        'INSERT INTO enquiries(id,listing,farmer,qty,message,rate) VALUES(?,?,?,?,?,?)',
        key,
        item.id,
        uid,
        number(p.qty, 100000, 1),
        required(p.message, 600),
        rate,
      ),
      q(
        "INSERT INTO request_events(id,request,actor,state) VALUES(?,?,?,'Requested')",
        id(),
        key,
        uid,
      ),
      event('Quote requested', key),
    )
    if (p.animal) {
      check(await first('SELECT id FROM animals WHERE id=? AND owner=?', required(p.animal), uid))
      add(q('INSERT INTO farm_links(owner,animal,enquiry) VALUES(?,?,?)', uid, p.animal, key))
    }
  }
  return commit({ id: key })
}
