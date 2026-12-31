import { checkHistory } from './daily-api.ts'
import {action11,actions11,atlasData} from './v11-api.ts'
import {briefing,goals} from './insights.ts'
import { journal } from './decision-api.ts'
import { whole, wholeAction } from './whole-api.ts'
import { boundedText } from './request-body.ts'
import { resourceAction, resourceData, reading } from './resource-api.ts'
import { officeVisits } from './callbacks.ts'
import { approved, prepare } from './connect.ts'
import { marketData, marketActions, marketAction } from './market.ts'
import { advancedActions, advancedAction, advancedData, seedHistory } from './advanced.ts'
import { farmAction, type Actions } from './one.ts'
import { inference } from './provider.ts'
import { currencies, farmDay } from './farm.ts'
import { farmsFor, teamActions } from './teams.ts'
import type { Row } from './common.ts'
import { decodeDocument } from './documents.ts'
import {
  intakeQuestions,
  intakeSummary,
  defaultHours,
  dueRecords,
  prices,
  slots,
  statuses,
  today,
  types,
} from './common.ts'
import { categories, patterns, providerTag } from './intelligence.ts'
import { stripeMode, paymentPage } from './payments.ts'
type Bindings = HerdoraEnv
const id = () => crypto.randomUUID()
const bytes = (s: string) => new TextEncoder().encode(s)
const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
const digest = async (s: string) => hex(await crypto.subtle.digest('SHA-256', bytes(s)))
async function passwordHash(p: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', bytes(p), 'PBKDF2', false, ['deriveBits'])
  return (
    salt +
    '.' +
    hex(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: bytes(salt), iterations: 100000, hash: 'SHA-256' },
        key,
        256,
      ),
    )
  )
}
class Invalid extends Error {}
function check(ok: any, msg = 'This action is not available for this account.'): asserts ok {
  if (!ok) throw new Invalid(msg)
}
// Business principals share the existing practice storage role. Only the server sets the immutable subtype.
const parse = (u: Row): Row => {
  const profile = JSON.parse(u.profile)
  return {
    ...u,
    profile,
    role: u.role === 'practice' && profile.businessType === 'supplier' ? 'supplier' : u.role,
  }
}
const sessionRole =
  "CASE WHEN role='practice' AND json_extract(profile,'$.businessType')='supplier' THEN 'supplier' ELSE role END"

const stringify = JSON.stringify
const clean = (s: any, n = 200) => (typeof s === 'string' ? s.trim().slice(0, n) : '')
function required(s: any, n = 200) {
  const v = clean(s, n)
  check(v, 'Fill in all required fields.')
  return v
}
function one(s: any, choices: string[]) {
  check(choices.includes(s), 'Choose a valid option.')
  return s
}
function number(n: any, max = 100000, min = 0) {
  check(
    n !== '' && Number.isInteger(Number(n)) && Number(n) >= min && Number(n) <= max,
    'Enter a valid whole number.',
  )
  return Number(n)
}
function date(s: any) {
  check(
    /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s),
    'Check the date.',
  )
  return s
}
function email(s: any) {
  const v = required(s).toLowerCase()
  check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email.')
  return v
}
function timezone(value: unknown) {
  const zone = clean(value, 80) || 'UTC'
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format()
  } catch {
    throw new Invalid('Choose a time zone.')
  }
  return zone
}
function profile(role: string, p: Row) {
  if (role === 'farmer')
    return {
      goal:goals.includes(p.goal)?p.goal:undefined,
      currency: one(p.currency || 'USD', currencies),
      zone: timezone(p.zone),
      reminderDays: Number(one(String(p.reminderDays ?? 30), ['7', '14', '30', '60'])),
    }
  if (role === 'vet')
    return {
      license: required(p.license),
      qualifications: required(p.qualifications),
      specialty: required(p.specialty),
      country: required(p.country),
      location: required(p.location),
      experience: number(p.experience, 90),
      languages: required(p.languages),
      services: one(p.services, ['Virtual', 'In-person', 'Virtual & In-person']),
      species: one(p.species, ['Cattle', 'Sheep', 'Cattle & Sheep', 'Goats', 'Poultry', 'Mixed']),
      fee: number(p.fee),
      bio: required(p.bio, 1000),
    }
  if (role === 'supplier')
    return {
      businessType: 'supplier',
      company: required(p.company, 100),
      location: required(p.location),
      country: required(p.country),
      bio: required(p.bio, 500),
      registration: required(p.registration, 100),
    }
  if (role === 'practice')
    return {
      practice: required(p.practice),
      address: required(p.address),
      contact: required(p.contact),
      size: number(p.size, 10000, 1),
      services: required(p.services),
      staff: clean(p.staff),
    }
  return {}
}
function hours(p: Row) {
  const hours = required(p.hours),
    days = required(p.days),
    blocked = clean(p.blocked, 1000)
  check(
    hours.split(',').every((s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s.trim())) &&
      /^[0-6](, ?[0-6])*$/.test(days),
    'Check the hours and weekday numbers.',
  )
  if (blocked) blocked.split(',').forEach((s) => date(s.trim()))
  return { hours, days, blocked, capacity: number(p.capacity, 48, 1) }
}
const basic = 'id,role,name,scope,state,profile'
const active = "status NOT IN ('Cancelled','Declined','No-show')"
const permitted =
  "id NOT IN (SELECT appointment FROM consent_limits WHERE until_day < date('now')) AND status IN ('Requested','Confirmed','Rescheduled','Completed') AND id NOT IN (SELECT appointment FROM access_withdrawals)"
const json = (data: Row, headers: Row = {}, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin',
      ...headers,
    },
  })
export async function handle(req: Request, env: Bindings) {
  try {
    return await serve(req, env)
  } catch (e) {
    const known = e instanceof Invalid
    if (!known && env.DEBUG_TEST) console.error(String(e).slice(0, 200))
    const conflict = String(e).includes('UNIQUE constraint')
    return json(
      {
        error: known
          ? e.message
          : conflict
            ? 'That account, ID, time or record is already in use. Check your selection and refresh.'
            : 'Unable to save or load data. Please try again.',
      },
      {},
      known ? 400 : conflict ? 409 : 500,
    )
  }
}
async function serve(req: Request, env: Bindings) {
  const db = env.DB,
    url = new URL(req.url)
  if (url.searchParams.get('telemetry') === '1') return reading(req, db, digest)
  const q = (sql: string, ...args: any[]) => db.prepare(sql).bind(...args)
  const all = async (sql: string, ...args: any[]) => (await q(sql, ...args).all<Row>()).results
  const first = (sql: string, ...args: any[]) => q(sql, ...args).first<Row>()
  const visitor = req.headers.get('oai-authenticated-user-id') || ''
  const rehearsal = url.searchParams.get('practice') === '1'
  const cookieName = rehearsal ? 'av_practice' : 'av_session'
  const raw =
    (req.headers.get('cookie') || '')
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1) || ''
  const token = await digest(raw)
  const session = raw
    ? await first(
        "SELECT s.*,u.scope AS rootScope FROM sessions s JOIN users u ON u.id=s.principal WHERE s.id=? AND s.visitor=? AND s.expires>? AND u.state<>'Suspended'",
        token,
        visitor,
        Date.now(),
      )
    : null
  if (rehearsal && session) check(session.rootScope && session.rootScope === session.principal)
  const meRaw = session
    ? await first('SELECT ' + basic + ',email FROM users WHERE id=?', session.current_user_id)
    : null
  const isAllowed =
    meRaw &&
    meRaw.state !== 'Suspended' &&
    (meRaw.role !== 'admin' || meRaw.scope || session?.principal === env.HERDORA_ADMIN_ID)
  const me = isAllowed ? parse(meRaw) : null
  const actor = me?.id
  const focus =
    me?.role === 'farmer' && !me?.scope && session?.principal === actor
      ? await first(
          "SELECT t.farm,m.access,u.state,u.profile FROM farm_focus t LEFT JOIN farm_members m ON t.farm=m.farm AND m.actor=? AND m.status='Active' JOIN users u ON u.id=t.farm WHERE t.session=?",
          actor,
          token,
        )
      : null
  if (focus) check(focus.access && focus.state === 'Active', 'Farm access ended. Sign in again.')
  const level = focus?.access || 'Owner'
  if (focus && me) me.profile = { ...me.profile, ...JSON.parse(focus.profile) }
  const uid = focus?.farm || actor,
    role = me?.role,
    farmer = role === 'farmer',
    vet = role === 'vet',
    practice = role === 'practice',
    supplier = role === 'supplier',
    admin = role === 'admin'
  const scope = me?.scope || '',
    sandbox = scope || uid
  // The fictional calendar stays aligned with the UTC windows in Herd Intelligence.
  const ttl = rehearsal ? Math.ceil((86400000 - (Date.now() % 86400000)) / 1000) : 604800
  const header = (s: string) => ({
    'Set-Cookie': `${cookieName}=${s}; Path=/; Max-Age=${s ? ttl : 0}; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}`,
  })
  async function enter(root: string, actor = root, selected = '') {
    const key = id() + id(),
      nextSession = await digest(key)
    await db.batch([
      q('DELETE FROM sessions WHERE id=? OR expires<?', token, Date.now()),
      q(
        'INSERT INTO sessions VALUES(?,?,?,?,?)',
        nextSession,
        root,
        actor,
        visitor,
        Date.now() + ttl * 1000,
      ),
      ...(selected && selected !== actor
        ? [q('INSERT INTO farm_focus VALUES(?,?)', nextSession, selected)]
        : []),
    ])
    return json({ ok: true }, header(key))
  }
  const clinician = vet && ['Verified', 'Demo'].includes(me?.state)
  const findAnimal = (aid: string) =>
    farmer
      ? first('SELECT * FROM animals WHERE id=? AND owner=?', aid, uid)
      : clinician
        ? first(
            `SELECT * FROM animals WHERE id=? AND id IN (SELECT animal FROM appointments WHERE vet=? AND ${permitted})`,
            aid,
            uid,
          )
        : null
  const pricing = async (sc: string) => ({
    ...prices,
    ...Object.fromEntries(
      (await all('SELECT name,price FROM plans WHERE scope=?', sc)).map((x) => [x.name, x.price]),
    ),
  })
  const plans = await pricing(scope)
  const notice = (recipient: string, body: string, link = 'appointments') =>
    q('INSERT INTO notices(id,recipient,body,link) VALUES(?,?,?,?)', id(), recipient, body, link)
  const event = (action: string, target: string) =>
    q('INSERT INTO audit(id,author,action,target) VALUES(?,?,?,?)', id(), actor, action, target)
  const busy = async (vid: string) =>
    (
      await all(
        `SELECT start FROM appointments WHERE vet=? AND ${active} AND start>=?`,
        vid,
        today(),
      )
    ).map((x) => x.start)
  if (req.method === 'GET') {
    if (url.searchParams.has('farmPhoto')) {
      check(me && farmer && level !== 'Worker')
      const entry = await first(
        'SELECT body FROM farm_items WHERE owner=? AND id=? ORDER BY revision DESC LIMIT 1',
        uid,
        url.searchParams.get('farmPhoto'),
      )
      const info = entry && JSON.parse(entry.body).photo
      check(info?.key)
      const file = await env.BUCKET.get(info.key)
      check(file)
      return new Response(file.body, {
        headers: {
          'Cache-Control': 'private, no-store',
          'Content-Type': info.mime,
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    if (url.searchParams.has('document')) {
      check(me)
      const doc = await first(
        'SELECT d.*,r.animal FROM attachments d JOIN records r ON r.id=d.record WHERE d.id=?',
        required(url.searchParams.get('document')),
      )
      check(doc && (await findAnimal(doc.animal)))
      const file = await env.BUCKET.get(doc.object_key)
      check(file, 'File unavailable.')
      await event('Document downloaded', doc.id).run()
      return new Response(file.body as any, {
        headers: {
          'Cache-Control': 'private, no-store',
          'Content-Type': doc.mime,
          'Content-Disposition': 'attachment; filename="' + doc.filename + '"',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    if (url.searchParams.has('photo')) {
      check(me)
      const a = await findAnimal(required(url.searchParams.get('photo')))
      check(a?.photo)
      const photo = await env.BUCKET.get(a.photo)
      check(photo)
      return new Response(photo.body as any, {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    if (!me || !session) return json({ plans })
    if (url.searchParams.has('roster')) {
      check(farmer, 'Sign in to the original farmer account to sync.')
      const farm = await first('SELECT name FROM farms WHERE owner=?', uid)
      return json({
        me: { id: uid, actor, role },
        farm,
        animals: await all('SELECT id,tag,name FROM animals WHERE owner=? ORDER BY tag', uid),
      })
    }
    const roles = await all(
      'SELECT id,name,' +
        sessionRole +
        ' AS role,state,scope FROM users WHERE (scope=? OR id=?) AND state<>? AND (role<>? OR ?<>?) ORDER BY rowid',
      session.principal,
      session.principal,
      'Suspended',
      'admin',
      session.rootScope,
      '',
    )
    const data: Row = {
      me,
      isOwner: uid === env.HERDORA_ADMIN_ID,
      plans,
      roles,
      root: session.principal,
      animals: [],
      records: [],
      reviews: [],
      pilot: [],
      aiReady: !!env.OPENAI_API_KEY && !scope,
      documents: [],
      activity: [],
      archivedGroups: [],
      appointments: [],
      vets: [],
      notices: [],
      messages: [],
      staff: [],
      groups: [],
      transactions: [],
      users: [],
      audit: [],
      reports: [],
    }
    const query = farmer
      ? 'a.farmer=?'
      : vet
        ? 'a.vet=?'
        : practice
          ? "a.id IN (SELECT l.appointment FROM appointment_practices l JOIN staff s ON s.practice=l.practice WHERE s.vet=a.vet AND s.practice=? AND s.permission IN ('Scheduling','Viewer'))"
          : 'v.scope=?'
    const access = admin ? scope : uid
    data.appointments =
      supplier || (vet && !clinician)
        ? []
        : await all(
            `SELECT a.id,a.farmer,a.vet,a.animal,a.start,a.status,(EXISTS(SELECT 1 FROM access_withdrawals w WHERE w.appointment=a.id) OR EXISTS(SELECT 1 FROM consent_limits t WHERE t.appointment=a.id AND t.until_day<date('now'))) AS withdrawn,(SELECT until_day FROM consent_limits t WHERE t.appointment=a.id) untilDay,a.service,a.price,a.commission,a.created,a.updated,(SELECT json_extract(u.profile,'$.practice') FROM appointment_practices l JOIN users u ON u.id=l.practice WHERE l.appointment=a.id) AS office,${farmer || vet ? 'a.concern,' : ''}v.name vetName,v.scope demo,f.name farmerName,b.name animalName,b.tag,t.status payment FROM appointments a JOIN users v ON v.id=a.vet JOIN users f ON f.id=a.farmer JOIN animals b ON b.id=a.animal LEFT JOIN transactions_ t ON t.appointment=a.id WHERE ${query} ORDER BY a.start`,
            access,
          )
    if (farmer || clinician) {
      const animals = farmer
        ? 'owner=?'
        : `id IN (SELECT animal FROM appointments WHERE vet=? AND ${permitted})`
      data.animals = (await all(`SELECT * FROM animals WHERE ${animals} ORDER BY rowid`, uid)).map(
        (a) => ({ ...a, photo: !!a.photo, details: JSON.parse(a.details) }),
      )
      data.records = (
        await all(
          `SELECT r.*,u.name authorName,u.role,u.scope demo,b.name animalName,b.tag FROM records r JOIN users u ON u.id=r.author JOIN animals b ON b.id=r.animal WHERE b.id IN (SELECT id FROM animals WHERE ${animals}) ORDER BY r.day DESC,r.rowid DESC`,
          uid,
        )
      ).map((r) => ({ ...r, notes: JSON.parse(r.notes) }))
      data.documents = await all(
        `SELECT d.id,d.filename,d.bytes,d.record,r.animal FROM attachments d JOIN records r ON r.id=d.record WHERE r.animal IN (SELECT id FROM animals WHERE ${animals}) ORDER BY d.rowid DESC`,
        uid,
      )
      const answers = await all(
        `SELECT t.record,t.question,t.answer FROM intake_answers t JOIN records r ON r.id=t.record WHERE r.animal IN (SELECT id FROM animals WHERE ${animals}) ORDER BY t.position`,
        uid,
      )
      for (const r of data.records)
        if (r.kind === 'Intake') r.answers = answers.filter((t) => t.record === r.id)
      data.activity = await all(
        `SELECT a.id,a.target,a.action,a.created,u.name FROM audit a JOIN users u ON u.id=a.author WHERE a.target IN (SELECT id FROM animals WHERE ${animals}) AND a.action IN ('Animal updated','Animal registered') ORDER BY a.rowid DESC`,
        uid,
      )
      data.reviews = await all(
        `SELECT rr.*,v.name vetName,v.scope demo,f.name farmName FROM review_requests rr JOIN users v ON rr.vet=v.id JOIN farms f ON f.owner=rr.farmer WHERE rr.${farmer ? 'farmer' : 'vet'}=? ${farmer ? '' : "AND rr.state<>'Withdrawn'"} ORDER BY rr.rowid DESC`,
        uid,
      )
      const evidence = await all(
        `SELECT e.request,r.id,r.description,r.day,b.name,b.tag FROM review_evidence e JOIN review_requests rr ON e.request=rr.id JOIN records r ON e.record=r.id JOIN animals b ON b.id=r.animal WHERE rr.${farmer ? 'farmer' : 'vet'}=? AND rr.state<>'Withdrawn' ORDER BY r.day DESC`,
        uid,
      )
      for (const review of data.reviews)
        review.items = evidence.filter((x) => x.request === review.id)
      if (farmer) {
        data.patterns = patterns(data.records, data.animals)
        for (const signal of data.patterns.filter((s: Row) => s.flag)) {
          const fingerprint = await digest(
            signal.evidence
              .map((r: Row) => r.id)
              .sort()
              .join(','),
          )
          signal.fingerprint = fingerprint
        }
      }
      data.messages = await all(
        `SELECT m.*,u.name FROM messages m JOIN users u ON u.id=m.author JOIN appointments a ON a.id=m.appointment WHERE ${query} ORDER BY m.rowid`,
        uid,
      )
      data.notices = await all('SELECT * FROM notices WHERE recipient=? ORDER BY rowid DESC', uid)
      const read = new Set(
        (await all('SELECT notice FROM receipts WHERE recipient=?', uid)).map((r) => r.notice),
      )
      for (const r of dueRecords(data.records).filter(
        (r) =>
          r.due <= today(farmer ? me.profile.reminderDays || 30 : 30) &&
          (farmer || r.author === uid),
      )) {
        data.notices.unshift({
          id: r.id + (r.due < today() ? '-late' : ''),
          link: (farmer ? 'animals/' : 'patients/') + r.animal,
          body:
            r.animalName +
            ' · ' +
            (r.kind === 'Vaccination' ? r.description : 'Follow-up') +
            (r.due < today() ? ' overdue · ' : ' due · ') +
            r.due,
          created: r.created,
        })
      }
      for (const p of data.patterns || [])
        if (p.flag)
          data.notices.unshift({
            id: p.fingerprint,
            link: 'intelligence',
            body:
              p.herd +
              ' · ' +
              p.count +
              ' animals with ' +
              p.category.toLowerCase() +
              ' changes in three days',
            created: p.evidence[0].day,
          })
      data.notices.forEach((n: Row) => (n.read = read.has(n.id)))
    }
    if (farmer) {
      if (level !== 'Worker')
        data.resources = await resourceData(
          { uid, scope, first, all },
          farmDay(me.profile.zone || 'UTC'),
        )
      if (!scope) Object.assign(data, await farmsFor({ uid, actor, access: level, all }))
      data.thread = await all(
        'SELECT id,question,answer,animal,expires FROM one_turns WHERE session=? AND owner=? AND actor=? AND expires>? ORDER BY rowid DESC LIMIT 8',
        token,
        uid,
        actor,
        Date.now(),
      )
      const provider = inference(env)
      data.provider = provider ? { name: provider.name, model: provider.model } : null
      data.farm = await first('SELECT * FROM farms WHERE owner=?', uid)
      Object.assign(data.farm, {
        currency: me.profile.currency || 'USD',
        zone: me.profile.zone || 'UTC',
        reminderDays: me.profile.reminderDays || 30,
      })
      if (level !== 'Worker')
        Object.assign(
          data,
          await advancedData({ uid, actor, all, first, scope }, farmDay(data.farm.zone)),
        )
      data.tasks = await all(
        'SELECT t.*,a.name animalName FROM farm_tasks t LEFT JOIN animals a ON a.id=t.animal AND a.owner=t.owner WHERE t.owner=? ORDER BY t.done IS NOT NULL,t.due',
        uid,
      )
      data.cash = await all(
        'SELECT * FROM cashbook WHERE owner=? ORDER BY day DESC,rowid DESC',
        uid,
      )
      const taskReads = new Set(
        (await all('SELECT notice FROM receipts WHERE recipient=?', uid)).map((r) => r.notice),
      )
      for (const task of data.tasks.filter(
        (t: Row) => !t.done && t.due <= farmDay(data.farm.zone, data.farm.reminderDays),
      )) {
        const nid = task.id + (task.due < farmDay(data.farm.zone) ? '-late' : '')
        data.notices.unshift({
          id: nid,
          link: 'tasks',
          body: task.title + ' · ' + task.due,
          created: task.created,
          read: taskReads.has(nid),
        })
      }
      data.groups = (
        await all('SELECT name FROM groups_ WHERE owner=? AND archived=0 ORDER BY rowid', uid)
      ).map((g) => g.name)
      data.archivedGroups = (
        await all('SELECT name FROM groups_ WHERE owner=? AND archived=1 ORDER BY rowid', uid)
      ).map((g) => g.name)
      const offices = await all(
        `SELECT s.vet,p.id,json_extract(p.profile,'$.practice') name FROM users p JOIN staff s ON p.id=s.practice JOIN users v ON v.id=s.vet WHERE s.permission IN ('Scheduling','Viewer') AND p.state IN ('Active','Demo') AND ((v.scope=? AND v.state='Demo') OR (v.scope='' AND v.state='Verified' AND ?=''))`,
        sandbox,
        scope,
      )
      const vets = (
        await all(
          `SELECT ${basic} FROM users WHERE role='vet' AND ((scope=? AND state='Demo') OR (scope='' AND state='Verified' AND ?='')) ORDER BY scope,rowid`,
          sandbox,
          scope,
        )
      ).map(parse)
      const taken = await all(
        `SELECT vet,start FROM appointments WHERE ${active} AND start>=? AND vet IN (SELECT id FROM users WHERE scope=? OR scope='')`,
        today(),
        sandbox,
      )
      data.vets = vets.map((v) => {
        delete v.profile.license
        if (v.scope) {
          delete v.profile.qualifications
          delete v.profile.experience
        }
        v.offices = offices.filter((o) => o.vet === v.id)
        return {
          ...v,
          slots: slots(
            v,
            taken.filter((t) => t.vet === v.id).map((t) => t.start),
          ),
        }
      })
    }
    if (practice || (vet && clinician)) {
      const officeRows = await all('SELECT a.id appointment ' + officeVisits, uid, uid)
      const officeHistory = await all(
        "SELECT c.appointment,c.revision,c.owner,c.due,c.outcome,c.created,CASE WHEN c.actor=a.vet THEN 'Vet' ELSE 'Desk' END changedBy FROM clinic_callbacks c JOIN appointments a ON a.id=c.appointment WHERE c.appointment IN (SELECT a.id " +
          officeVisits +
          ') ORDER BY c.revision DESC',
        uid,
        uid,
      )
      data.officeRows = officeRows
      data.officeHistory = officeHistory
    }
    if (vet || practice) {
      data.staff = await all(
        `SELECT s.*,v.name,v.state,v.profile,p.name manager,json_extract(p.profile,'$.practice') practiceName FROM staff s JOIN users v ON v.id=s.vet JOIN users p ON p.id=s.practice WHERE s.${vet ? 'vet' : 'practice'}=?`,
        uid,
      )
      data.staff = data.staff.map((s: Row) => {
        const { hours, days, capacity, blocked } = JSON.parse(s.profile)
        return { ...s, profile: { hours, days, capacity, blocked } }
      })
    }
    if ((farmer && !focus) || practice) {
      data.stripeMode = !scope ? stripeMode(env) : ''
      if (data.stripeMode) {
        data.stripe = await first('SELECT plan,state FROM stripe_accounts WHERE owner=?', uid)
        data.invoices = await all(
          "SELECT e.id,e.kind,e.amount,e.currency,e.created FROM stripe_events e JOIN stripe_accounts a ON a.customer=e.customer WHERE a.owner=? AND e.kind LIKE 'invoice.%' ORDER BY e.created DESC LIMIT 50",
          uid,
        )
      }
      data.subscription = await first('SELECT * FROM subscriptions WHERE subscriber=?', uid)
      data.transactions = await all(
        'SELECT * FROM transactions_ WHERE subscriber=? ORDER BY rowid DESC',
        uid,
      )
    }
    if (level === 'Worker')
      Object.assign(data, {
        cash: [],
        transactions: [],
        listings: [],
        enquiries: [],
        messages: [],
        reviews: [],
        vets: [],
        appointments: [],
        notices: [],
        thread: [],
        provider: null,
      })
    else await marketData({ role, scope, uid, first, all }, data)
    if (farmer && level !== 'Worker')
      data.farmLinks = await all('SELECT * FROM farm_links WHERE owner=?', uid)
    data.deletion = await first('SELECT state,created FROM data_requests WHERE owner=?', uid)
    if (admin) {
      data.oneStats = await all(
        "SELECT e.stage,count(*) total,count(DISTINCT e.owner) farms,avg(e.elapsed) elapsed FROM one_events e JOIN users u ON u.id=e.owner WHERE u.scope=? AND e.created>=datetime('now','-30 days') GROUP BY e.stage",
        scope,
      )
      data.requests = await all(
        'SELECT r.*,u.name FROM data_requests r JOIN users u ON r.owner=u.id WHERE u.scope=?',
        scope,
      )
      data.users = (await all(`SELECT ${basic},email,created FROM users WHERE scope=?`, scope)).map(
        parse,
      )
      data.audit = await all(
        'SELECT a.*,u.name FROM audit a JOIN users u ON u.id=a.author WHERE u.scope=? ORDER BY a.rowid DESC LIMIT 100',
        scope,
      )
      data.farms = await all(
        'SELECT f.*,u.name farmer FROM farms f JOIN users u ON u.id=f.owner WHERE u.scope=?',
        scope,
      )
      data.usage = await all(
        `SELECT a.action,count(*) total FROM audit a JOIN users u ON a.author=u.id WHERE u.scope=? AND a.action IN ('Account created','Farm created','Animal registered','Observation recorded','Intake recorded','Vet selected','Appointment requested','Confirmed','Completed','Follow-up recorded','Demo subscription') GROUP BY a.action ORDER BY a.action`,
        scope,
      )
      data.counts = await first(
        'SELECT count(*) animals,count(DISTINCT owner) stocked FROM animals WHERE owner IN (SELECT id FROM users WHERE scope=?)',
        scope,
      )
      data.metrics=await first("SELECT count(*) AS farms,count(DISTINCT CASE WHEN x.monthly_cents>0 AND x.cancelled IS NULL THEN f.owner END) AS paid,coalesce(sum(CASE WHEN x.cancelled IS NULL THEN x.monthly_cents ELSE 0 END),0) AS mrr,count(x.cancelled) AS cancelled FROM farms f JOIN users u ON u.id=f.owner LEFT JOIN v11_contracts x ON x.owner=f.owner WHERE u.scope=?",scope)
      data.adoption=await first("SELECT count(DISTINCT b.owner) AS active,count(DISTINCT a.owner) AS mapped FROM v11_briefs b JOIN users u ON u.id=b.owner LEFT JOIN (SELECT DISTINCT owner FROM v11_atlas) a ON a.owner=b.owner WHERE u.scope=? AND b.day>=?",scope,today(-29))
      data.serviceUsage=await all("SELECT x.service,sum(x.total) AS total FROM v11_usage x JOIN users u ON u.id=x.owner WHERE u.scope=? AND x.day>=? GROUP BY x.service",scope,today().slice(0,7)+'-01')
      data.subscriptions = await all(
        'SELECT s.*,u.name FROM subscriptions s JOIN users u ON u.id=s.subscriber WHERE u.scope=?',
        scope,
      )
      if (!scope)
        data.pilot = await all('SELECT * FROM pilot_interests ORDER BY rowid DESC LIMIT 300')
      if (!scope) data.reports = await all('SELECT * FROM inbox ORDER BY rowid DESC LIMIT 100')
    }
    if (farmer && level !== 'Worker' && me) {
      const z = await whole({ uid, scope, me, all, first }, data)
      data.v11=await atlasData({uid,scope,me,all,first},data.farm,z.day)
      const brief=briefing(z,data.v11.atlas,data.v11.life,data.records,data.appointments,data.v11.weather)
      data.v11.brief=brief
      if(level==='Owner')await q('INSERT OR IGNORE INTO v11_briefs(owner,day,body) VALUES(?,?,?)',uid,z.day,JSON.stringify(brief.counts)).run()
      const checks=level==='Owner'?await checkHistory({uid,all},z.day):[]
      data.whole = {
        history:checks,
        journal:level==='Owner'?await journal({uid,all},checks):[],
        day: z.day,
        items: z.items.map(({ photo, ...v }: Row) => ({ ...v, hasPhoto: !!photo })),
        gaps: z.gaps,
        owner: level === 'Owner',
      }
    }
    return json(data)
  }
  check(
    req.method === 'POST' &&
      req.headers.get('content-type')?.startsWith('application/json') &&
      (!req.headers.get('origin') || req.headers.get('origin') === url.origin),
    'Invalid request origin.',
  )
  const body = await boundedText(req, 1799999)
  check(body !== null, 'Image or text is too large.')
  let p: Row
  try {
    p = JSON.parse(body)
    check(p && typeof p === 'object' && !Array.isArray(p))
  } catch {
    throw new Invalid('Invalid request.')
  }
  let action = required(p.action)
  if (rehearsal) {
    check(
      ![
        'recover',
        'recoveryCode',
        'login',
        'register',
        'contact',
        'pilot',
        'stripe',
        'adminAccess',
      ].includes(action),
      'Exit the practice farm first.',
    )
    check(
      (session && scope === session.rootScope) || action === 'demo' || action === 'logout',
      'Open a fresh practice farm in the demo.',
    )
  }
  const teamActionsList = ['farmCreate', 'farmInvite', 'farmSelect', 'farmAccept', 'farmChange']
  if ((focus || p.activeFarm) && farmer && !['logout', 'login'].includes(action))
    check(
      p.activeFarm === uid || (action === 'record' && p.draft && p.owner === uid),
      'Your farm changed. Reload before continuing.',
    )
  if (focus && !['logout', 'farmSelect', 'farmAccept'].includes(action)) {
    check(
      ![
        'adminAccess',
        'settings',
        'stripe',
        'subscribe',
        'deleteRequest',
        'switch',
        'demo',
        'register',
        'login',
      ].includes(action),
      'Switch to your personal farm for account settings.',
    )
    if (level !== 'Owner')
      check(
        [
          'finishTask',
          'record',
          'read',
          'correction',
          ...(level === 'Manager'
            ? [
                'animal',
                'group',
                'planAction',
                'one',
                'cancelOne',
                'confirmOne',
                'clearOne',
                'setPreferences',
                'forgetPreferences',
                'saveScenario',
                'removeScenario',
              ]
            : []),
        ].includes(action),
        'Only the farm owner can do that.',
      )
    if (level === 'Worker' && action === 'record')
      check(p.kind === 'Observation' && !p.closes, 'Workers can add observations.')
  }
  const pending: PreparedQuery[] = []
  const add = (...s: PreparedQuery[]) => pending.push(...s)
  const commit = async (extra: Row = {}) => {
    if (pending.length) await db.batch(pending)
    return json({ ok: true, ...extra })
  }
  if (action === 'logout') {
    await q('DELETE FROM sessions WHERE id=?', token).run()
    return json({ ok: true }, header(''))
  }
  if (
    [
      'register',
      'login',
      'contact',
      'demo',
      'pilot',
      'farmInvite',
      'farmCreate',
      'createDevice',
      'removeDevice',
      'resourcePlan',
      'prepareOne',
      'one',
      'planAction',
      'sendQuote',
      'listProduct',
      'reportListing',
      'recover',
      'recoveryCode',
      ...actions11,
      'farmHealth',
      'farmExplain',
      'farmApprove','trackOutlook',
      'setupStock','morningCheck','finishWork',
      'farmItem',
      'providerTag',
      'sendReview',
      'stripe',
    ].includes(action)
  ) {
    const key = await digest(
      [visitor, req.headers.get('x-herdora-ip'), action, Math.floor(Date.now() / 600000)].join('|'),
    )
    const limit = await first(
      'INSERT INTO attempts VALUES(?,1) ON CONFLICT(key) DO UPDATE SET attempts=attempts+1 RETURNING attempts',
      key,
    )
    check(limit && limit.attempts <= 30, 'Please wait ten minutes before trying again.')
  }
  if (action === 'pilot') {
    check(p.consent === 'on', 'Confirm that the team may contact you.')
    const address = email(p.email)
    add(
      q(
        'INSERT OR IGNORE INTO pilot_interests(id,role,email,region,challenge,budget,contact) VALUES(?,?,?,?,?,?,1)',
        id(),
        one(p.role, ['Farmer', 'Veterinarian', 'Practice manager', 'Supplier']),
        address,
        required(p.region, 100),
        required(p.challenge, 800),
        one(p.budget, ['Unsure', 'No budget', 'Under $20', '$20–49', '$50–99', '$100+']),
      ),
    )
    return commit()
  }
  if (action === 'contact') {
    add(
      q(
        'INSERT INTO inbox(id,email,body) VALUES(?,?,?)',
        id(),
        email(p.email),
        required(p.body, 2500),
      ),
    )
    return commit()
  }
  if (action === 'recover') {
    check(
      !me &&
        !session &&
        !rehearsal &&
        typeof p.password === 'string' &&
        p.password.length >= 10 &&
        p.password.length <= 128 &&
        typeof p.code === 'string' &&
        p.confirm === true,
      'Sign out first. Use a new password of 10 to 128 characters.',
    )
    const key = await digest(p.code.trim())
    const hash = await passwordHash(p.password, id())
    const used = await first(
      "DELETE FROM recovery_tokens WHERE fingerprint=? AND owner IN (SELECT id FROM users WHERE email=? AND scope='' AND state<>'Suspended') RETURNING owner",
      key,
      email(p.email),
    )
    check(used, 'Check your email address and unused recovery code.')
    const binding=await first('SELECT identity_id FROM v11_logins WHERE owner=?',used.owner)
    if(binding){if(!env.AUTH)throw Error('Auth unavailable');await env.AUTH.reset(binding.identity_id,p.password)}
    add(
      q('UPDATE users SET hash=? WHERE id=?', binding?null:hash, used.owner),
      q('DELETE FROM sessions WHERE principal=? OR current_user_id=?', used.owner, used.owner),
      q(
        'INSERT INTO audit(id,author,action,target) VALUES(?,?,?,?)',
        id(),
        used.owner,
        'Password recovered',
        used.owner,
      ),
    )
    return commit()
  }
  if (action === 'recoveryCode') {
    check(
      me &&
        session &&
        !scope &&
        !focus &&
        session.principal === actor &&
        p.confirm === true &&
        typeof p.password === 'string' &&
        p.password.length <= 128,
    )
    const current = await first('SELECT hash FROM users WHERE id=?', actor)
    const link=await first('SELECT identity_id FROM v11_logins WHERE owner=?',actor)
    check(
      link?env.AUTH&&await env.AUTH.verify(actor,link.identity_id,p.password):current?.hash && current.hash === (await passwordHash(p.password, current.hash.split('.')[0])),
      'Check your current password.',
    )
    const code = id() + id()
    add(
      q(
        'INSERT INTO recovery_tokens(owner,fingerprint) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET fingerprint=excluded.fingerprint,created=CURRENT_TIMESTAMP',
        actor,
        await digest(code),
      ),
      event('Replaced recovery code', actor),
    )
    return commit({ code })
  }
  if (action === 'login') {
    const user = await first('SELECT * FROM users WHERE email=?', email(p.email))
    check(typeof p.password === 'string' && p.password.length <= 128, 'Check your password.')
    const link=user&&await first('SELECT identity_id FROM v11_logins WHERE owner=?',user.id)
    if(link){
      check(env.AUTH&&user&&user.state!=='Suspended'&&await env.AUTH.verify(user.id,link.identity_id,p.password),'Unable to sign in. Check your details or account status.')
      return enter(user.id)
    }
    const hash = await passwordHash(p.password, user?.hash?.split('.')[0] || id())
    check(
      user && user.hash === hash && user.state !== 'Suspended',
      'Unable to sign in. Check your details or account status.',
    )
    if(env.AUTH&&!user.scope){
      const ref=await env.AUTH.create(user.id,p.password)
      await db.batch([q('INSERT INTO v11_logins(owner,identity_id,created) VALUES(?,?,?)',user.id,ref,new Date().toISOString()),q('UPDATE users SET hash=NULL WHERE id=?',user.id)])
    }
    return enter(user.id)
  }
  const farmData = () => [
    required(p.farm),
    required(p.location),
    required(p.country),
    one(p.species, ['Cattle', 'Sheep', 'Cattle & Sheep', 'Goats', 'Poultry', 'Mixed']),
    number(p.size, 10000000),
  ]
  const userInsert = (
    key: string,
    r: string,
    name: string,
    sc: string,
    state: string,
    profile: Row = {},
    mail: string | null = null,
    hash: string | null = null,
  ) =>
    q(
      'INSERT INTO users(id,role,name,scope,state,profile,email,hash) VALUES(?,?,?,?,?,?,?,?)',
      key,
      r,
      name,
      sc,
      state,
      stringify(profile),
      mail,
      hash,
    )
  const sampleSupplier = (root: string, merchant: string) => [
    userInsert(merchant, 'practice', 'Sam Green', root, 'Demo', {
      businessType: 'supplier',
      company: 'Clover Mill Supply',
      country: 'United States',
      location: 'Vermont',
      registration: 'Fictional business',
      bio: 'Hay, equipment and local farm services for the sample farm.',
    }),
    ...[
      ['Pasture hay', 'Feed', '20 kg bale', 1450, 'Grass hay in small square bales.'],
      [
        'Galvanized trough',
        'Equipment',
        '120 L trough',
        8400,
        'A livestock water trough with a drain plug.',
      ],
      [
        'Fence repairs',
        'Services',
        'hour',
        2900,
        'Fence inspections and repairs in the demo area.',
      ],
      ['Straw bedding', 'Farm supplies', 'bale', 820, 'Dry straw bedding for livestock sheds.'],
    ].map((row) =>
      q(
        "INSERT INTO listings(id,supplier,title,category,unit,price,details,currency) VALUES(?,?,?,?,?,?,?,'USD')",
        id(),
        merchant,
        ...row,
      ),
    ),
  ]
  if (action === 'sampleMarket' || (action === 'demo' && session?.rootScope && !p.reset)) {
    check(session?.rootScope && session.rootScope === session.principal)
    const owner = session.principal
    const exists = await first(
      'SELECT 1 FROM users WHERE scope=? AND ' + sessionRole + "='supplier'",
      owner,
    )
    if (!exists) await db.batch(sampleSupplier(owner, 'sample-supplier-' + owner))
    if (action === 'sampleMarket') return json({ ok: true })
  }
  if (action === 'demo' && p.reset)
    check(session?.rootScope && p.confirm === true && p.role === 'farmer')
  if (action === 'demo' && session?.rootScope && !p.reset) {
    const r = one(p.role, ['farmer', 'vet', 'practice', 'admin', 'supplier'])
    const target = await first(
      'SELECT id FROM users WHERE scope=? AND ' +
        sessionRole +
        "=? AND state='Demo' ORDER BY rowid LIMIT 1",
      session.principal,
      r,
    )
    check(target, 'This sample profile is suspended. Choose another role.')
    return enter(session.principal, target.id)
  }
  if (action === 'register' || action === 'demo') {
    const demo = action === 'demo',
      root = id(),
      r = demo ? 'farmer' : one(p.role, ['farmer', 'vet', 'practice', 'supplier'])
    const groupNames = demo ? ['Dairy herd', 'South pasture', 'Hill flock'] : ['Main herd']
    if (!demo) {
      check(
        typeof p.password === 'string' && p.password.length >= 10 && p.password.length <= 128,
        'Use 10 to 128 characters for your password.',
      )
      const prof = profile(r, p)
      if (r === 'vet') Object.assign(prof, hours(p))
      add(
        userInsert(
          root,
          r === 'supplier' ? 'practice' : r,
          required(p.name),
          '',
          ['vet', 'supplier'].includes(r) ? 'Pending' : 'Active',
          prof,
          email(p.email),
          env.AUTH?null:await passwordHash(p.password, id()),
        ),
      )
      add(
        q(
          "INSERT INTO audit(id,author,action,target) VALUES(?,?,'Account created',?)",
          id(),
          root,
          root,
        ),
      )
    } else add(userInsert(root, 'farmer', 'James Miller', root, 'Demo'))
    let actor = root
    if (r === 'farmer') {
      add(
        q(
          'INSERT INTO farms VALUES(?,?,?,?,?,?)',
          root,
          ...(demo
            ? ['Green Valley Livestock Farm', 'Vermont', 'United States', 'Cattle & Sheep', 73]
            : farmData()),
        ),
      )
      if (!demo)
        add(
          q(
            "INSERT INTO audit(id,author,action,target) VALUES(?,?,'Farm created',?)",
            id(),
            root,
            root,
          ),
        )
      for (const name of groupNames)
        add(q('INSERT INTO groups_(owner,name) VALUES(?,?)', root, name))
      const vids = [id(), id(), id()],
        pr = id(),
        merchant = id(),
        ad = id()
      ;['Dr. Maya Chen', 'Dr. James Bennett', 'Dr. Amara Ellis'].forEach((name, i) =>
        add(
          userInsert(vids[i], 'vet', name, root, 'Demo', {
            ...defaultHours,
            days: '0,1,2,3,4,5,6',
            avatar: i + 6,
            license: 'Fictional profile',
            qualifications: 'Demo only',
            location: ['Vermont', 'New York', 'Vermont'][i],
            country: 'United States',
            services: i === 1 ? 'Virtual' : 'Virtual & In-person',
            experience: 0,
            specialty: ['Herd health', 'Dairy medicine', 'Sheep health'][i],
            species: ['Cattle & Sheep', 'Cattle', 'Sheep'][i],
            languages: ['English, Mandarin', 'English', 'English, French'][i],
            fee: [65, 55, 60][i],
            bio: [
              'I help cattle and sheep farmers coordinate routine care and follow-up visits.',
              'I work with dairy producers on cattle health and record keeping.',
              'I support small flocks throughout the lambing season.',
            ][i],
          }),
        ),
      )
      if (demo) {
        add(
          userInsert(pr, 'practice', 'Olivia Reed', root, 'Demo', {
            practice: 'Valley Veterinary Group',
            address: 'Vermont',
            contact: 'office@example.test',
            size: 3,
            services: 'Livestock care',
            staff: '',
          }),
          userInsert(ad, 'admin', 'Demo administrator', root, 'Demo'),
          ...sampleSupplier(root, merchant),
          q(
            "INSERT INTO cashbook(id,owner,direction,category,amount,currency,day,memo) VALUES(?,?,'Expense','Feed',8640,'USD',?,'Hay delivery')",
            id(),
            root,
            today(),
          ),
          q(
            "INSERT INTO farm_tasks(id,owner,title,due) VALUES(?,?,'Check the water troughs',?)",
            id(),
            root,
            today(1),
          ),
        )
        for (const vid of vids) add(q("INSERT INTO staff VALUES(?,?,'Scheduling')", pr, vid))
        actor = (
          { vet: vids[0], practice: pr, farmer: root, admin: ad, supplier: merchant } as Row
        )[one(p.role, ['farmer', 'vet', 'practice', 'admin', 'supplier'])]
        const names =
          'Bella Daisy Clover Maple Poppy Hazel Rosie Willow Molly Maisie Ruby Pearl Buttercup June Olive Fern Penny Lily Bonnie Amber Mabel Dot Honey Elsa Dolly Tess Annie April Edith Millie Nora Belle Josie Grace Luna Pepper Maggie Ivy Charlotte Rose Sadie Winnie Violet Peach Ginger'.split(
            ' ',
          )
        const sheepNames =
          'Pip Flora Clover Finn Ella Bailey Misty Ash Moss Cotton Lola Dawn Jasper Sage Snowdrop Pippa Lou Hazel Orla Flo Bee Sky Lark Storm Tess Hazelbud Sunny Joy'.split(
            ' ',
          )
        const roster8: Row[] = []
        for (let i = 0; i < 73; i++) {
          const aid = id(),
            cow = i < 45,
            tag = (cow ? 'COW-' : 'SHP-') + String(cow ? i + 1 : i - 44).padStart(3, '0'),
            weight = cow ? 610 + (i % 10) * 7 : 60 + (i % 12)
          roster8.push({ id: aid, tag })
          const details = {
            sex: i % 7 === 4 ? 'Male' : 'Female',
            dob: today(-Math.ceil(365.25 * (i === 0 ? 4 : 2 + (i % 5)))),
            weight,
            ear: tag,
            acquired: today(-460),
            notes: '',
            avatar: cow ? (i % 3 === 2 ? 5 : 3) : 4,
          }
          add(
            q(
              'INSERT INTO animals(id,owner,name,tag,species,breed,herd,status,details,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
              aid,
              root,
              cow ? names[i] : sheepNames[i - 45],
              tag,
              cow ? 'Cattle' : 'Sheep',
              cow ? (i % 3 === 2 ? 'Hereford' : 'Holstein Friesian') : i % 2 ? 'Suffolk' : 'Merino',
              groupNames[cow ? (i < 30 ? 0 : 1) : 2],
              [0, 4, 6, 45, 51].includes(i)
                ? 'Needs attention'
                : i % 13 === 0
                  ? 'Monitoring'
                  : 'Healthy',
              stringify(details),
              today(-460),
            ),
          )
          if (i < 7 || i === 45) {
            const rec = (
              kind: string,
              day: number,
              desc: string,
              due: number | null,
              notes: Row = {},
              ap: string | null = null,
            ) =>
              q(
                'INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?,?)',
                id(),
                aid,
                ap ? vids[0] : root,
                kind,
                today(day),
                desc,
                due === null ? null : today(due),
                stringify(notes),
                ap,
                today(day),
              )
            add(
              rec('Vaccination', -160, 'Clostridial vaccine', i === 45 ? -3 : i * 3 + 2, {
                professional: 'Dr. Maya Chen',
                given: true,
              }),
            )
            if ([0, 4, 6, 2].includes(i))
              add(
                rec(
                  'Observation',
                  i === 0 ? 0 : i === 4 ? -1 : i === 6 ? -2 : -5,
                  i === 0
                    ? 'Left some feed in the trough at the morning check.'
                    : i === 4
                      ? 'Ate less hay than usual at the afternoon feed.'
                      : i === 6
                        ? 'Skipped the first feed in the dairy shed.'
                        : 'Left part of the evening feed.',
                  null,
                  { category: 'Appetite', sample: true },
                ),
              )
            if (i === 0) {
              const ap = id()
              add(
                q(
                  'INSERT INTO appointments VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                  ap,
                  root,
                  vids[0],
                  aid,
                  today(-16) + 'T09:00:00.000Z',
                  'Virtual',
                  'Routine herd review',
                  'Completed',
                  65,
                  10,
                  today(-19),
                  today(-16),
                ),
                q(
                  "INSERT INTO clinic_callbacks(appointment,revision,actor,owner,due,outcome) VALUES(?,1,?,'Desk',?,'Planned')",
                  ap,
                  pr,
                  today(),
                ),
                rec(
                  'Consultation',
                  -16,
                  'Routine herd review',
                  10,
                  {
                    observations: 'Reviewed the farmer’s weight log.',
                    assessment: 'Routine monitoring visit',
                    next: 'Bring the updated log to the next visit.',
                  },
                  ap,
                ),
                rec('Weight', -100, '565 kg', null, { weight: 565 }),
                rec('Weight', -60, '593 kg', null, { weight: 593 }),
                rec('Weight', -8, '610 kg', null, { weight: 610 }),
                rec('Observation', -1, 'Less active than usual at morning feeding.', null),
              )
            }
            if ([4, 6, 45].includes(i))
              add(
                q(
                  'INSERT INTO appointments VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                  id(),
                  root,
                  vids[i === 45 ? 2 : 0],
                  aid,
                  today(i === 4 ? 1 : i === 6 ? 3 : 2) + 'T09:00:00.000Z',
                  'Virtual',
                  i === 4 ? 'Change in appetite' : 'Routine follow-up',
                  i === 4 ? 'Requested' : 'Confirmed',
                  i === 45 ? 60 : 65,
                  10,
                  today(-1),
                  today(-1),
                ),
              )
          }
        }
        seedHistory({ uid: root, id, add, q }, roster8)
        add(
          q(
            'INSERT INTO appointment_practices(appointment,practice) SELECT id,? FROM appointments WHERE farmer=?',
            pr,
            root,
          ),
        )
      }
    }
    await db.batch(pending)
    if(!demo&&env.AUTH){
      const ref=await env.AUTH.create(root,p.password)
      await q('INSERT INTO v11_logins(owner,identity_id,created) VALUES(?,?,?)',root,ref,new Date().toISOString()).run()
    }
    return enter(root, actor)
  }
  check(me && session, 'Sign in to continue.')
  const context: Actions = {
    actor,
    sessionId: token,
    access: level,
    env,
    uid,
    role,
    scope,
    me,
    plans,
    first,
    all,
    q,
    add,
    commit,
    event,
    check,
    required,
    date,
    one,
    number,
    id,
    json,
  }
  if(actions11.includes(action))return action11(context,p,digest)
  if (['farmItem', 'farmApprove','trackOutlook', 'farmHealth', 'farmExplain','setupStock','morningCheck','finishWork'].includes(action))
    return wholeAction(context, p, digest)
  if (['resourcePlan', 'createDevice', 'removeDevice'].includes(action))
    return resourceAction(context, p, action, digest)
  if (advancedActions.includes(action)) return advancedAction(context, p, action)
  if (teamActionsList.includes(action))
    return teamActions(context, p, (farm) => enter(actor, actor, farm))
  if (action === 'callback') {
    check(practice || (vet && clinician))
    const ap = required(p.appointment)
    const version = number(p.revision, 100000)
    const outcome = one(p.outcome, ['Planned', 'Retry', 'Reached', 'Closed'])
    const last = await first(
      'SELECT revision,outcome,owner,due FROM clinic_callbacks WHERE appointment=? AND appointment IN (SELECT a.id ' +
        officeVisits +
        ') ORDER BY revision DESC LIMIT 1',
      ap,
      uid,
      uid,
    )
    check(
      (last?.revision || 0) === version,
      'The callback changed. Refresh the desk and review it again.',
    )
    const active = last && ['Planned', 'Retry'].includes(last.outcome)
    check(active || outcome === 'Planned', 'Plan the callback first.')
    const closing = outcome === 'Reached' || outcome === 'Closed'
    const owner = closing ? last!.owner : one(p.owner, ['Desk', 'Vet'])
    const due = closing ? last!.due : date(p.due)
    check(
      closing || (due >= today() && due <= today(365)),
      'Choose today or a day within the next year.',
    )
    check(
      !active || outcome !== 'Planned' || owner !== last!.owner || due !== last!.due,
      'Choose a new owner or date.',
    )
    const res = await q(
      'INSERT INTO clinic_callbacks(appointment,revision,actor,owner,due,outcome) SELECT a.id,?,?,?,?,? ' +
        officeVisits +
        ' AND a.id=? AND (SELECT COALESCE(MAX(c.revision),0) FROM clinic_callbacks c WHERE c.appointment=a.id)=?',
      version + 1,
      uid,
      owner,
      due,
      outcome,
      uid,
      uid,
      ap,
      version,
    ).run()
    check(res.meta.changes === 1, 'The visit or team access changed. Refresh the desk.')
    return json({ ok: true })
  }
  if (action === 'demoOffers') {
    check(farmer && uid === scope && session.principal === uid, 'Only available on a sample farm.')
    const old = await first(
      "SELECT l.* FROM listings l JOIN users u ON l.supplier=u.id WHERE u.scope=? AND l.title='Pasture hay' AND l.state='Listed' AND u.state='Demo' ORDER BY l.rowid LIMIT 1",
      uid,
    )
    check(old, 'Reset the sample farm to restore its listings.')
    const merchant = 'hay-' + uid,
      listing = id()
    if (await first('SELECT id FROM users WHERE id=?', merchant)) return json({ ok: true })
    add(
      userInsert(merchant, 'practice', 'Sample merchant', uid, 'Demo', {
        businessType: 'supplier',
        company: 'Maple Field Supply',
        country: 'United States',
        location: 'Vermont',
        bio: 'Fictional demonstration supplier.',
      }),
      q(
        "INSERT INTO listings(id,supplier,title,category,unit,price,details,currency,delivery,stock) VALUES(?,?,'Pasture hay','Feed','20 kg bale',1500,'Grass hay for the sample farm.','USD','Local route','Available')",
        listing,
        merchant,
      ),
    )
    for (const [i, l] of [old.id, listing].entries()) {
      const request = id()
      add(
        q(
          "INSERT INTO enquiries(id,listing,farmer,qty,message,reply,amount,rate,state,shipping,expires,eta,terms) VALUES(?,?,?,10,'Sample request for delivered hay','Fictional offer for demonstration',?,?,'Quoted',?,?,?,'Delivery included. Confirm access for unloading.')",
          request,
          l,
          uid,
          i ? 15500 : 16500,
          plans.MarketFee,
          i ? 500 : 2000,
          today(7),
          i ? '3 days' : 'Tomorrow',
        ),
        q(
          "INSERT INTO request_events(id,request,actor,state) VALUES(?,?,?,'Requested')",
          id(),
          request,
          uid,
        ),
        q(
          "INSERT INTO request_events(id,request,actor,state) VALUES(?,?,?,'Quoted')",
          id(),
          request,
          i ? merchant : old.supplier,
        ),
      )
    }
    return commit()
  }
  if (action === 'prepareOne') return prepare(context, p)
  if (farmer && action === 'confirmOne') {
    const stored = await approved(context, p)
    if (stored) {
      p = stored
      action = stored.action
    }
  }
  if (marketActions.includes(action)) return marketAction(context, action, p)
  if (['one', 'planAction', 'confirmOne', 'cancelOne', 'clearOne'].includes(action))
    return farmAction(context, action, p)
  if (action === 'deleteRequest') {
    check(!scope && !admin && p.confirm === true)
    add(
      q('INSERT OR IGNORE INTO data_requests(id,owner) VALUES(?,?)', id(), uid),
      event('Erasure requested', uid),
    )
    return commit()
  }
  if (action === 'processRequest') {
    check(admin)
    const request = await first(
      'SELECT r.id FROM data_requests r JOIN users u ON u.id=r.owner WHERE r.id=? AND u.scope=?',
      required(p.id),
      scope,
    )
    check(request)
    add(
      q("UPDATE data_requests SET state='Under review' WHERE id=?", request.id),
      event('Erasure review opened', request.id),
    )
    return commit()
  }
  if (action === 'finishTask') {
    check(farmer)
    const t = await first(
      'SELECT id FROM farm_tasks WHERE id=? AND owner=? AND done IS NULL',
      required(p.id),
      uid,
    )
    check(t, 'This reminder is no longer open.')
    add(
      q('UPDATE farm_tasks SET done=CURRENT_TIMESTAMP WHERE owner=? AND id=?', uid, t.id),
      event('Reminder completed', t.id),
    )
    return commit()
  }
  if (action === 'stripe') {
    check(
      !scope &&
        (farmer || practice) &&
        stripeMode(env) &&
        p.consent === true &&
        url.protocol === 'https:',
    )
    const mode = one(p.mode, ['checkout', 'portal'])
    const plan =
      mode === 'portal'
        ? ''
        : one(p.plan, farmer ? ['Starter', 'Growth', 'Professional'] : ['Practice'])
    if (plan) check(p.price === plans[plan], 'The price changed. Refresh and review the new price.')
    try {
      return json({
        url: await paymentPage(env, me, url.origin, plan, plan ? Math.round(plans[plan] * 100) : 0),
      })
    } catch {
      throw new Invalid(
        'Could not open billing. Check for an existing subscription or open checkout before trying again.',
      )
    }
  }
  if (action === 'call') {
    check(farmer || clinician)
    const ref = required(p.id)
    const a = await first(
      "SELECT a.* FROM appointments a JOIN users v ON v.id=a.vet JOIN users f ON f.id=a.farmer WHERE a.id=? AND a.status='Confirmed' AND a.service='Virtual' AND v.state='Verified' AND v.scope='' AND f.state='Active' AND f.scope='' AND NOT EXISTS(SELECT 1 FROM access_withdrawals WHERE appointment=a.id)",
      ref,
    )
    check(
      a && ((farmer && a.farmer === uid) || (clinician && a.vet === uid)),
      'A confirmed virtual appointment is required.',
    )
    const now = Date.now()
    const iceServers: Row[] = []
    if (env.STUN_URL) iceServers.push({ urls: env.STUN_URL })
    if (env.TURN_URL && env.TURN_USERNAME && env.TURN_CREDENTIAL)
      iceServers.push({
        urls: env.TURN_URL,
        username: env.TURN_USERNAME,
        credential: env.TURN_CREDENTIAL,
      })
    if (p.mode === 'config') {
      await q('DELETE FROM call_rooms WHERE expires<=?', now).run()
      return json({ iceServers })
    }
    if (p.mode === 'end') {
      add(q('DELETE FROM call_rooms WHERE appointment=? AND room=?', ref, required(p.room)))
      return commit()
    }
    if (p.mode === 'poll') {
      const room = await first(
        'SELECT * FROM call_rooms WHERE appointment=? AND expires>?',
        ref,
        now,
      )
      if (!room) return json({ room: null })
      return json({
        room: room.room,
        offer: clinician && !room.answer ? room.offer : null,
        answer: farmer ? room.answer : null,
      })
    }
    check(typeof p.sdp === 'string' && p.sdp.startsWith('v=0') && p.sdp.length < 50000)
    if (p.mode === 'offer') {
      check(farmer)
      const room = id()
      add(
        q(
          'INSERT OR REPLACE INTO call_rooms(appointment,room,offer,expires) VALUES(?,?,?,?)',
          ref,
          room,
          p.sdp,
          now + 3600000,
        ),
      )
      return commit({ room })
    }
    check(p.mode === 'answer' && clinician)
    const row = await first(
      'UPDATE call_rooms SET answer=? WHERE appointment=? AND room=? AND answer IS NULL AND expires>? RETURNING room',
      p.sdp,
      ref,
      required(p.room),
      now,
    )
    check(row, 'This call has closed.')
    return json({ ok: true })
  }
  if (action === 'providerTag') {
    check(farmer && env.OPENAI_API_KEY && !scope && p.consent === true)
    const note = required(p.description, 500)
    try {
      return json({ category: await providerTag(env.OPENAI_API_KEY, note) })
    } catch {
      throw new Invalid('Cloud categorization is unavailable. Choose a category manually.')
    }
  }
  if (action === 'pilotStage') {
    check(admin && !scope)
    const ref = required(p.id),
      stage = one(p.stage, ['New', 'Contacted', 'Interviewed', 'Pilot agreed', 'Closed'])
    check(await first('SELECT id FROM pilot_interests WHERE id=?', ref))
    add(
      q('UPDATE pilot_interests SET stage=? WHERE id=?', stage, ref),
      event('Pilot enquiry · ' + stage, ref),
    )
    return commit()
  }
  if (action === 'example') {
    check(farmer && scope === uid && session.rootScope === uid)
    const examples = await all(
      "SELECT id FROM animals WHERE owner=? AND tag IN ('COW-001','COW-005','COW-007','COW-003') ORDER BY CASE WHEN tag='COW-003' THEN 1 ELSE 0 END,rowid",
      uid,
    )
    check(examples.length === 4, 'The example needs the original demo animals.')
    for (const [i, a] of examples.entries()) {
      add(
        q(
          "INSERT OR IGNORE INTO records(id,animal,author,kind,day,description,notes) VALUES(?,?,?,'Observation',?,?,?)",
          uid + '-sample-' + i + '-' + today(),
          a.id,
          uid,
          today(i === 3 ? -5 : -i),
          [
            'Left feed in the trough.',
            'Ate less hay than usual.',
            'Skipped the first feed.',
            'Left part of the evening feed.',
          ][i],
          stringify({ category: 'Appetite', sample: true }),
        ),
        q("UPDATE animals SET status='Needs attention' WHERE id=? AND ?<3", a.id, i),
      )
    }
    return commit()
  }
  if (action === 'sendReview') {
    check(farmer)
    const vid = required(p.vet)
    const v = await first(
      "SELECT * FROM users WHERE id=? AND role='vet' AND ((scope=? AND state='Demo') OR (scope='' AND state='Verified' AND ?=''))",
      vid,
      sandbox,
      scope,
    )
    check(v && p.consent === 'on', 'Confirm the selected veterinarian and sharing permission.')
    check(
      Array.isArray(p.ids) && p.ids.length >= 3 && p.ids.length <= 50,
      'Select 3 to 50 observations.',
    )
    const ids: string[] = p.ids.map((x: unknown) => required(x))
    const animals = await all('SELECT id,herd,species FROM animals WHERE owner=?', uid)
    const recs = (
      await all(
        "SELECT r.* FROM records r JOIN animals a ON r.animal=a.id WHERE a.owner=? AND r.kind IN ('Observation','Correction') AND r.day>=?",
        uid,
        today(-13),
      )
    ).map((r) => ({ ...r, notes: JSON.parse(r.notes) }))
    const signal = patterns(recs, animals).find(
      (s) => s.flag && ids.every((rid) => s.evidence.some((r) => r.id === rid)),
    )
    check(
      signal &&
        new Set(ids).size === ids.length &&
        parse(v).profile.species.includes(signal.species),
      'These records have changed. Refresh and review the pattern.',
    )
    const ref = id(),
      fingerprint = await digest(ids.sort().join(','))
    check(
      !(await first(
        'SELECT id FROM review_requests WHERE farmer=? AND vet=? AND fingerprint=?',
        uid,
        vid,
        fingerprint,
      )),
      'Already sent to this veterinarian.',
    )
    add(
      q(
        'INSERT INTO review_requests(id,farmer,vet,category,herd,message,fingerprint) VALUES(?,?,?,?,?,?,?)',
        ref,
        uid,
        vid,
        signal.category,
        signal.herd,
        clean(p.message, 800),
        fingerprint,
      ),
    )
    for (const rid of ids) add(q('INSERT INTO review_evidence VALUES(?,?)', ref, rid))
    add(
      notice(vid, 'New herd review · ' + ids.length + ' observations', 'intelligence'),
      event('Herd review shared', ref),
    )
    return commit({ id: ref })
  }
  if (action === 'respondReview' || action === 'withdrawReview') {
    const request = await first('SELECT * FROM review_requests WHERE id=?', required(p.id))
    check(request && request.state !== 'Withdrawn')
    if (action === 'withdrawReview') {
      check(farmer && request.farmer === uid)
      add(
        q(
          "UPDATE review_requests SET state='Withdrawn',updated=CURRENT_TIMESTAMP WHERE id=?",
          request.id,
        ),
        event('Herd review withdrawn', request.id),
      )
    } else {
      check(clinician && request.vet === uid && request.state === 'Sent')
      const ref = id()
      add(
        q(
          "UPDATE review_requests SET state='Reviewed',response=?,updated=CURRENT_TIMESTAMP WHERE id=? AND state='Sent'",
          required(p.response, 1500),
          request.id,
        ),
        q(
          "INSERT INTO audit(id,author,action,target) SELECT ?,?,'Herd review answered',? WHERE changes()=1",
          ref,
          uid,
          request.id,
        ),
        q(
          "INSERT INTO notices(id,recipient,body,link) SELECT ?,?,'Your herd review has a reply','intelligence' WHERE EXISTS(SELECT 1 FROM audit WHERE id=?)",
          id(),
          request.farmer,
          ref,
        ),
      )
    }
    return commit()
  }
  if (action === 'switch') {
    const target = await first(
      "SELECT id FROM users WHERE id=? AND (scope=? OR id=?) AND state<>'Suspended' AND (role<>'admin' OR ?<>'')",
      required(p.id),
      session.principal,
      session.principal,
      session.rootScope,
    )
    check(target)
    return enter(session.principal, target.id)
  }
  if (action === 'adminAccess') {
    check(!scope && uid === env.HERDORA_ADMIN_ID && uid === session.principal)
    const target = 'admin-' + uid
    await q(
      "INSERT OR IGNORE INTO users(id,role,name) VALUES(?,'admin','Platform administrator')",
      target,
    ).run()
    return enter(uid, target)
  }
  if (action === 'read') {
    check(Array.isArray(p.ids))
    for (const n of p.ids.slice(0, 100))
      add(q('INSERT OR IGNORE INTO receipts VALUES(?,?)', uid, required(n)))
    return commit()
  }
  if (action === 'settings') {
    check(!admin)
    if (farmer)
      add(
        q(
          'UPDATE farms SET name=?,location=?,country=?,species=?,size=? WHERE owner=?',
          ...farmData(),
          uid,
        ),
      )
    const prof = { ...me.profile, ...profile(role, p) }
    const reset =
      (supplier && !scope && (stringify(prof) !== stringify(me.profile) || me.name !== p.name)) ||
      (vet &&
        !scope &&
        (prof.license !== me.profile.license ||
          prof.country !== me.profile.country ||
          prof.qualifications !== me.profile.qualifications ||
          me.name !== p.name ||
          me.state === 'Rejected'))
    add(
      q(
        'UPDATE users SET name=?,profile=?,state=? WHERE id=?',
        required(p.name),
        stringify(prof),
        reset ? 'Pending' : me.state,
        uid,
      ),
      event('Profile updated', uid),
    )
    return commit()
  }
  if (action === 'hours') {
    check(vet)
    add(
      q('UPDATE users SET profile=? WHERE id=?', stringify({ ...me.profile, ...hours(p) }), uid),
      event('Availability changed', uid),
    )
    return commit()
  }
  if (action === 'group') {
    check(farmer)
    const name = required(p.name)
    const old = clean(p.previous)
    if (!old) {
      add(
        q('INSERT INTO groups_(owner,name) VALUES(?,?)', uid, name),
        event('Herd group created', name),
      )
    } else {
      const group = await first('SELECT * FROM groups_ WHERE owner=? AND name=?', uid, old)
      check(group)
      if (p.mode === 'archive' || p.mode === 'restore') {
        const archive = p.mode === 'archive'
        if (archive) {
          check(
            !(await first(
              'SELECT id FROM animals WHERE owner=? AND herd=? COLLATE NOCASE',
              uid,
              old,
            )),
            'Move all animals to another group first.',
          )
          check(
            await first(
              'SELECT name FROM groups_ WHERE owner=? AND archived=0 AND name<>?',
              uid,
              old,
            ),
            'Keep at least one active group.',
          )
        }
        add(
          q('UPDATE groups_ SET archived=? WHERE owner=? AND name=?', Number(archive), uid, old),
          event(archive ? 'Herd group archived' : 'Herd group restored', old),
        )
      } else {
        check(!group.archived && old !== name, 'Enter a different name.')
        if (old.toLowerCase() === name.toLowerCase())
          add(q('UPDATE groups_ SET name=? WHERE owner=? AND name=?', name, uid, old))
        else add(q('INSERT INTO groups_(owner,name) VALUES(?,?)', uid, name))
        add(q('UPDATE animals SET herd=? WHERE owner=? AND herd=? COLLATE NOCASE', name, uid, old))
        if (old.toLowerCase() !== name.toLowerCase())
          add(q('DELETE FROM groups_ WHERE owner=? AND name=?', uid, old))
        add(event('Herd group renamed', old + ' to ' + name))
      }
    }
    return commit()
  }
  if (action === 'animal') {
    check(farmer)
    const old = p.id ? await findAnimal(required(p.id)) : null
    check(!p.id || old)
    const aid = old?.id || id(),
      tag = required(p.tag, 60),
      species = one(p.species, ['Cattle', 'Sheep', 'Goats', 'Poultry']),
      name = clean(p.name) || tag,
      breed = clean(p.breed) || 'Unknown',
      herd = required(p.herd),
      status = one(p.status, statuses)
    check(
      await first('SELECT name FROM groups_ WHERE owner=? AND name=? AND archived=0', uid, herd),
    )
    check(
      !(await first('SELECT id FROM animals WHERE owner=? AND tag=? AND id<>?', uid, tag, aid)),
      'Animal ID already exists on this farm.',
    )
    const details = {
      sex: one(p.sex || 'Unknown', ['Female', 'Male', 'Unknown']),
      dob: p.dob ? date(p.dob) : '',
      weight: p.weight == null || p.weight === '' ? null : number(p.weight, 5000, 1),
      ear: clean(p.ear),
      acquired: p.acquired ? date(p.acquired) : '',
      notes: clean(p.notes, 1000),
      avatar: species === 'Sheep' ? 4 : breed.toLowerCase().includes('hereford') ? 5 : 3,
    }
    check(
      details.dob <= today() &&
        details.acquired <= today() &&
        (!details.acquired || details.acquired >= details.dob),
      'Check birth and acquisition dates.',
    )
    let photo = old?.photo || null
    if (p.photo) {
      check(
        typeof p.photo === 'string' && p.photo.startsWith('data:image/jpeg;base64,/9j/'),
        'Choose a JPEG image.',
      )
      const image = decodeDocument({ encoded: p.photo, name: 'profile.jpg' })
      check(image, 'Use a JPEG up to 1.2 MB.')
      const file = image.body
      photo = uid + '/' + id()
      await env.BUCKET.put(photo, file)
    }
    const values = [name, tag, species, breed, herd, status, stringify(details), photo]
    add(
      old
        ? q(
            'UPDATE animals SET name=?,tag=?,species=?,breed=?,herd=?,status=?,details=?,photo=? WHERE id=? AND owner=?',
            ...values,
            aid,
            uid,
          )
        : q(
            'INSERT INTO animals(name,tag,species,breed,herd,status,details,photo,id,owner) VALUES(?,?,?,?,?,?,?,?,?,?)',
            ...values,
            aid,
            uid,
          ),
    )
    if (details.weight && (!old || JSON.parse(old.details).weight !== details.weight))
      add(
        q(
          "INSERT INTO records(id,animal,author,kind,day,description,notes) VALUES(?,?,?,'Weight',?,?,?)",
          id(),
          aid,
          uid,
          today(),
          details.weight + ' kg',
          stringify({ weight: details.weight }),
        ),
      )
    add(event(old ? 'Animal updated' : 'Animal registered', aid))
    await commit()
    if (old?.photo && photo !== old.photo) await env.BUCKET.delete(old.photo)
    return json({ ok: true, id: aid })
  }
  if (action === 'correction') {
    const r = await first(
      'SELECT * FROM records WHERE id=? AND author=?',
      required(p.record),
      actor,
    )
    check(
      r &&
        (await findAnimal(r.animal)) &&
        (farmer || (vet && ['Verified', 'Demo'].includes(me.state))),
    )
    const rid = id()
    add(
      q(
        "INSERT INTO records(id,animal,author,kind,day,description,notes) VALUES(?,?,?,'Correction',?,?,?)",
        rid,
        r.animal,
        actor,
        today(),
        required(p.description, 2000),
        stringify({ original: r.id, source: r.kind + ' · ' + r.day }),
      ),
      q("INSERT INTO record_links VALUES(?,?,'Correction')", rid, r.id),
      event('Correction recorded', rid),
    )
    return commit({ id: rid })
  }
  if (action === 'discover') {
    check(farmer)
    const v = await first(
      "SELECT id FROM users WHERE id=? AND role='vet' AND ((scope=? AND state='Demo') OR (scope='' AND state='Verified' AND ?=''))",
      required(p.vet),
      sandbox,
      scope,
    )
    check(v)
    add(event('Vet selected', v.id))
    return commit()
  }
  if (action === 'record') {
    check(farmer)
    const aid = required(p.animal),
      a = await findAnimal(aid)
    check(a)
    const kind = one(p.kind, types),
      day = date(p.day),
      due = p.due ? date(p.due) : null,
      rid = id()
    check(day <= today() && (!due || due >= day), 'Check the event and due dates.')
    const notes: Row = {
      text: clean(p.text, 2000),
      professional: clean(p.professional),
      given: !p.scheduled,
    }
    if (p.closes) {
      check(
        await first(
          'SELECT id FROM records WHERE animal=? AND id=? AND due IS NOT NULL',
          aid,
          required(p.closes),
        ),
      )
      check(
        !(await first(
          "SELECT id FROM records WHERE animal=? AND json_extract(notes,'$.closes')=?",
          aid,
          p.closes,
        )),
        'This task is already complete.',
      )
      notes.closes = p.closes
    }
    if (kind === 'Observation' && !p.closes) {
      notes.category = one(p.category || 'Other', categories)
      if (p.draft) {
        check(typeof p.draft === 'string' && /^[a-f0-9-]{36}$/.test(p.draft) && uid === p.owner)
        check(!p.fieldActor || p.fieldActor === actor, 'Sign in with the original field account.')
        if (p.fieldTag)
          check(p.fieldTag === a.tag, 'The tag changed. Check this animal before resubmitting.')
        const prior = await first(
          'SELECT record FROM field_submissions WHERE owner=? AND draft=?',
          uid,
          p.draft,
        )
        if (prior) return json({ ok: true, id: prior.record })
        notes.field = true
      }
    }
    let desc = kind === 'Intake' ? '' : required(p.description, 4000)
    let answers: string[] = []
    if (kind === 'Intake') {
      check(
        Array.isArray(p.answers) && p.answers.length === intakeQuestions.length,
        'Complete all intake questions.',
      )
      answers = p.answers.map((s: unknown) => required(s, 500))
      desc = intakeSummary(a, answers)
    }
    if (kind === 'Treatment') {
      notes.reason = required(p.reason, 1000)
      notes.status = one(p.treatmentState, ['Planned', 'In progress', 'Completed', 'Stopped'])
      notes.end = p.end ? date(p.end) : ''
      check(!notes.end || notes.end >= day, 'The end date must follow the start date.')
      check(notes.professional, 'Enter the responsible professional.')
    }
    if (kind === 'Weight') {
      notes.weight = number(p.description, 5000, 1)
      desc = notes.weight + ' kg'
      add(
        q(
          "UPDATE animals SET details=json_set(details,'$.weight',?) WHERE id=? AND NOT EXISTS (SELECT 1 FROM records WHERE animal=? AND kind='Weight' AND day>?)",
          notes.weight,
          aid,
          aid,
          day,
        ),
      )
    }
    if (kind === 'Vaccination') {
      if (p.scheduled) check(due && due >= today(), 'Choose a current or future vaccination date.')
      else check(notes.professional, 'Enter who administered the vaccination.')
    }
    if (!p.closes && (kind === 'Observation' || kind === 'Intake'))
      add(q("UPDATE animals SET status='Needs attention' WHERE id=?", aid))
    add(
      q(
        'INSERT INTO records(id,animal,author,kind,day,description,due,notes) VALUES(?,?,?,?,?,?,?,?)',
        rid,
        aid,
        actor,
        kind,
        day,
        desc,
        due,
        stringify(notes),
      ),
      event(kind + ' recorded', rid),
    )
    if (notes.field) add(q('INSERT INTO field_submissions VALUES(?,?,?)', uid, p.draft, rid))
    answers.forEach((answer, i) =>
      add(q('INSERT INTO intake_answers VALUES(?,?,?,?)', rid, i, intakeQuestions[i], answer)),
    )
    if (notes.closes)
      add(
        q("INSERT INTO record_links VALUES(?,?,'Follow-up')", rid, notes.closes),
        event('Follow-up recorded', rid),
      )
    if (p.attachment) {
      const file = decodeDocument(p.attachment)
      check(file, 'Attach a PDF, PNG or JPEG up to 1.2 MB.')
      const key = uid + '/' + id()
      await env.BUCKET.put(key, file.body)
      add(
        q(
          'INSERT INTO attachments(id,record,object_key,filename,mime,bytes) VALUES(?,?,?,?,?,?)',
          id(),
          rid,
          key,
          file.filename,
          file.mime,
          file.body.length,
        ),
      )
      try {
        return await commit({ id: rid })
      } catch (e) {
        await env.BUCKET.delete(key)
        throw e
      }
    }
    return commit({ id: rid })
  }
  if (action === 'book') {
    check(farmer)
    const aid = required(p.animal),
      vid = required(p.vet),
      a = await findAnimal(aid),
      v = await first("SELECT * FROM users WHERE id=? AND role='vet'", vid)
    check(
      a &&
        v &&
        ((v.scope === sandbox && v.state === 'Demo') ||
          (!scope && !v.scope && v.state === 'Verified')),
    )
    const doc = parse(v),
      service = one(p.service, ['Virtual', 'In-person']),
      start = required(p.start),
      ap = id()
    check(
      doc.profile.species.includes(a.species) && doc.profile.services.includes(service),
      'Choose a matching species and service.',
    )
    check(
      slots(doc, await busy(vid)).includes(start),
      'This slot is unavailable. Choose another time.',
    )
    if (pending.length) check(p.fee === doc.profile.fee, 'The visit fee changed. Review it again.')
    const office = clean(p.office)
    if (office)
      check(
        await first(
          "SELECT s.practice FROM staff s JOIN users u ON u.id=s.practice WHERE s.vet=? AND s.practice=? AND s.permission IN ('Viewer','Scheduling') AND u.state IN ('Active','Demo')",
          vid,
          office,
        ),
        'That practice is unavailable.',
      )
    const reservation = q(
      `INSERT INTO appointments(id,farmer,vet,animal,start,service,concern,status,price,commission) SELECT ?,?,?,?,?,?,?,'Requested',?,? WHERE (SELECT COUNT(*) FROM appointments WHERE vet=? AND substr(start,1,10)=? AND ${active})<?`,
      ap,
      uid,
      vid,
      aid,
      start,
      service,
      required(p.concern, 5000),
      doc.profile.fee,
      plans.Commission,
      vid,
      start.slice(0, 10),
      doc.profile.capacity,
    )
    const confirmedNotice = (to: string, text: string) =>
      q(
        "INSERT INTO notices(id,recipient,body,link) SELECT ?,?,?,'appointments' WHERE EXISTS(SELECT id FROM appointments WHERE id=?)",
        id(),
        to,
        text,
        ap,
      )
    const result = await db.batch([
      reservation,
      q(
        "INSERT INTO consent_limits SELECT id,date(start,'+30 days') FROM appointments WHERE id=?",
        ap,
      ),
      ...pending,
      ...(office
        ? [
            q(
              'INSERT INTO appointment_practices SELECT id,? FROM appointments WHERE id=?',
              office,
              ap,
            ),
          ]
        : []),
      q(
        "INSERT INTO audit(id,author,action,target) SELECT ?,?,'Appointment requested',? WHERE EXISTS(SELECT id FROM appointments WHERE id=?)",
        id(),
        uid,
        ap,
        ap,
      ),
      confirmedNotice(vid, 'New request for ' + a.name),
      confirmedNotice(uid, 'Request sent to ' + v.name + ' for ' + a.name),
    ])
    check(result[0].meta.changes, 'This day is fully booked.')
    return json({ ok: true, id: ap })
  }
  if (action === 'withdraw') {
    check(farmer)
    const ap = await first(
      "SELECT * FROM appointments WHERE id=? AND farmer=? AND status='Completed'",
      required(p.id),
      uid,
    )
    check(ap)
    add(
      q('INSERT INTO access_withdrawals(appointment,farmer) VALUES(?,?)', ap.id, uid),
      event('Record access withdrawn', ap.id),
      notice(ap.vet, 'The farmer ended record sharing for a completed visit.'),
    )
    return commit()
  }
  if (['status', 'message', 'complete', 'pay', 'refund'].includes(action)) {
    const ap = required(p.id),
      a = await first('SELECT * FROM appointments WHERE id=?', ap)
    check(a)
    const staff =
      practice &&
      (await first(
        "SELECT vet FROM staff s JOIN appointment_practices l ON l.practice=s.practice WHERE l.appointment=? AND vet=? AND s.practice=? AND permission='Scheduling'",
        ap,
        a.vet,
        uid,
      ))
    check((clinician && a.vet === uid) || a.farmer === uid || staff)
    const open = ['Confirmed', 'Rescheduled', 'Requested'].includes(a.status)
    if (action === 'pay' || action === 'refund') {
      check(farmer && a.status === 'Completed')
      if (action === 'pay')
        add(
          q(
            "INSERT INTO transactions_(id,subscriber,label,price,appointment,status) VALUES(?,?,'Consultation',?,?,'Demo checkout')",
            id(),
            uid,
            a.price,
            ap,
          ),
        )
      else
        add(
          q(
            "UPDATE transactions_ SET status='Demo refund' WHERE appointment=? AND subscriber=?",
            ap,
            uid,
          ),
        )
      add(event(action === 'pay' ? 'Demo checkout' : 'Demo refund', ap))
      return commit()
    }
    if (action === 'message') {
      check((farmer || clinician) && open)
      add(
        q(
          'INSERT INTO messages(id,appointment,author,body) VALUES(?,?,?,?)',
          id(),
          ap,
          uid,
          required(p.body, 2000),
        ),
        notice(vet ? a.farmer : a.vet, 'New message from ' + me.name, 'consultations/' + ap),
      )
      return commit()
    }
    check(open && (!vet || ['Verified', 'Demo'].includes(me.state)))
    let status = 'Completed',
      start = a.start,
      capacity = 10000
    if (action === 'complete') {
      check(vet && a.status === 'Confirmed')
      const notes = {
        history: clean(p.history, 2000),
        findings: clean(p.findings, 2000),
        observations: required(p.observations, 2000),
        assessment: required(p.assessment, 2000),
        next: required(p.next, 2000),
        treatment: clean(p.treatment, 2000),
        follow: clean(p.follow, 1000),
      }
      const due = p.due ? date(p.due) : null
      check(!due || due >= today(), 'Choose a current or future follow-up.')
      add(
        q(
          "INSERT INTO records(id,animal,author,kind,day,description,due,notes,appointment) SELECT ?,?,?,'Consultation',?,?,?,?,? WHERE EXISTS (SELECT id FROM appointments WHERE id=? AND start=? AND status=? AND status='Confirmed')",
          id(),
          a.animal,
          uid,
          today(),
          required(p.description, 5000),
          due,
          stringify(notes),
          ap,
          ap,
          a.start,
          a.status,
        ),
      )
    } else {
      status = one(
        p.status,
        farmer
          ? a.status === 'Rescheduled'
            ? ['Cancelled', 'Confirmed']
            : ['Cancelled']
          : a.status === 'Requested'
            ? ['Declined', 'Confirmed', 'Rescheduled']
            : a.status === 'Rescheduled'
              ? ['Cancelled', 'Rescheduled']
              : ['Cancelled', 'No-show', 'Rescheduled'],
      )
      if (farmer && status === 'Confirmed')
        check(p.start === a.start, 'The suggested time has changed. Refresh and review it again.')
      if (status === 'Rescheduled') {
        start = required(p.start)
        const v = await first('SELECT * FROM users WHERE id=?', a.vet)
        check(
          v &&
            slots(
              parse(v),
              (await busy(a.vet)).filter((s) => s !== a.start),
            ).includes(start) &&
            start !== a.start,
          'This slot is unavailable.',
        )
        capacity = parse(v).profile.capacity
      }
    }
    const resultIndex = pending.length
    const changeId = id()
    add(
      q(
        "UPDATE appointments SET status=?,start=?,updated=CURRENT_TIMESTAMP WHERE id=? AND status=? AND start=? AND (SELECT COUNT(*) FROM appointments WHERE vet=? AND id<>? AND substr(start,1,10)=? AND status NOT IN ('Cancelled','Declined','No-show'))<?",
        status,
        start,
        ap,
        a.status,
        a.start,
        a.vet,
        ap,
        start.slice(0, 10),
        capacity,
      ),
      q(
        'INSERT INTO audit(id,author,action,target) SELECT ?,?,?,? WHERE changes()=1',
        changeId,
        uid,
        status,
        ap,
      ),
    )
    for (const dest of [a.farmer, a.vet])
      add(
        q(
          'INSERT INTO notices(id,recipient,body,link) SELECT ?,?,?,? WHERE EXISTS(SELECT id FROM audit WHERE id=?)',
          id(),
          dest,
          status === 'Completed'
            ? 'Consultation complete. New observations are available.'
            : status === 'Rescheduled'
              ? 'New visit time proposed · Awaiting farmer approval'
              : 'Appointment ' + status.toLowerCase(),
          status === 'Completed'
            ? (dest === a.farmer ? 'animals/' : 'patients/') + a.animal
            : 'appointments',
          changeId,
        ),
      )
    if (['Rescheduled', 'Completed'].includes(status))
      add(
        q(
          "UPDATE consent_limits SET until_day=date(?,'+30 days') WHERE appointment=? AND EXISTS (SELECT id FROM audit WHERE id=?)",
          status === 'Completed' ? today() : start,
          ap,
          changeId,
        ),
      )
    const changed = await db.batch(pending)
    check(
      changed[resultIndex].meta.changes,
      'The visit changed or the date is full. Refresh your appointments.',
    )
    return json({ ok: true })
  }
  if (action === 'subscribe') {
    check(farmer || practice || supplier || vet)
    const plan = one(
      p.plan,
      farmer
        ? ['Starter', 'Growth', 'Professional']
        : supplier
          ? ['Supplier']
          : vet
            ? ['Vet']
            : ['Practice'],
    )
    if (p.fail === true) {
      add(
        q(
          "INSERT INTO transactions_(id,subscriber,label,price,status) VALUES(?,?,?,?,'Demo failure')",
          id(),
          uid,
          plan + ' subscription',
          plans[plan],
        ),
        event('Simulated payment failed', plan),
      )
      return commit()
    }
    if (p.cancel)
      add(
        q(
          "UPDATE subscriptions SET status='Cancelled',updated=CURRENT_TIMESTAMP WHERE subscriber=?",
          uid,
        ),
      )
    else
      add(
        q(
          "INSERT INTO subscriptions(subscriber,plan,status) VALUES(?,?,'Demo active') ON CONFLICT(subscriber) DO UPDATE SET plan=excluded.plan,status=excluded.status,updated=CURRENT_TIMESTAMP",
          uid,
          plan,
        ),
        q(
          "INSERT INTO transactions_(id,subscriber,label,price,status) VALUES(?,?,?,?,'Demo checkout')",
          id(),
          uid,
          plan + ' subscription',
          plans[plan],
        ),
      )
    add(event(p.cancel ? 'Subscription cancelled' : 'Demo subscription', plan))
    return commit()
  }
  if (action === 'invite') {
    check(practice && !scope)
    const u = await first(
      "SELECT id FROM users WHERE email=? AND role='vet' AND state='Verified' AND scope=''",
      email(p.email),
    )
    check(u, 'No approved professional matches this address.')
    add(
      q("INSERT INTO staff VALUES(?,?,'Invited')", uid, u.id),
      notice(u.id, 'Practice invitation from ' + me.profile.practice, 'profile'),
      event('Practice invitation', u.id),
    )
    return commit()
  }
  if (action === 'staff') {
    const pr = practice ? uid : required(p.practice),
      vid = vet ? uid : required(p.vet)
    check(practice || vet)
    const old = await first('SELECT * FROM staff WHERE vet=? AND practice=?', vid, pr)
    check(old)
    if (p.permission === 'Remove') add(q('DELETE FROM staff WHERE vet=? AND practice=?', vid, pr))
    else {
      check(
        vet
          ? old.permission === 'Invited' && p.permission === 'Viewer'
          : old.permission !== 'Invited',
      )
      add(
        q(
          'UPDATE staff SET permission=? WHERE vet=? AND practice=?',
          one(p.permission, ['Viewer', 'Scheduling']),
          vid,
          pr,
        ),
      )
    }
    add(event('Team access changed', vid))
    return commit()
  }
  if (action === 'review') {
    check(admin)
    const u = await first('SELECT * FROM users WHERE id=? AND scope=?', required(p.id), scope)
    check(u && u.role !== 'admin' && u.id !== session.principal)
    const state = one(
      p.state,
      scope
        ? ['Demo', 'Suspended']
        : ['vet', 'supplier'].includes(parse(u).role)
          ? ['Verified', 'Under review', 'Expired', 'Rejected', 'Pending', 'Suspended']
          : ['Suspended', 'Active'],
    )
    if (state === 'Verified')
      check(p.reviewed === true, 'Confirm the professional or company registration check first.')
    add(
      q('UPDATE users SET state=? WHERE id=?', state, u.id),
      event(state + ' · ' + required(p.reason), u.id),
    )
    if (state === 'Suspended')
      add(q('DELETE FROM sessions WHERE principal=? OR current_user_id=?', u.id, u.id))
    return commit()
  }
  if (action === 'prices') {
    check(admin)
    for (const name of Object.keys(prices))
      add(
        q(
          'INSERT INTO plans VALUES(?,?,?) ON CONFLICT(scope,name) DO UPDATE SET price=excluded.price',
          scope,
          name,
          number(p[name] ?? plans[name], ['Commission', 'MarketFee'].includes(name) ? 100 : 100000),
        ),
      )
    add(event('Prices changed', scope || 'Platform'))
    return commit()
  }
  throw new Invalid('Unknown action.')
}
