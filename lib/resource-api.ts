import { boundedText } from './request-body.ts'
import { cleanRows, examples, validResources, compareCounts, type Resource } from './resources.ts'
import { farmDay } from './farm.ts'
import type { Row } from './common.ts'
import type { Actions } from './one.ts'
type ReadCtx = Pick<Actions, 'uid' | 'scope' | 'first' | 'all'>
const query =
  'SELECT revision,body FROM resource_plans WHERE owner=? ORDER BY revision DESC LIMIT 1'
export async function resourceData(c: ReadCtx, day: string) {
  const [plans, devices] = await Promise.all([
    c.all(query.replace('LIMIT 1', 'LIMIT 12'), c.uid),
    c.all(
      'SELECT d.resource,d.id,r.amount,r.measured,r.received FROM resource_devices d LEFT JOIN resource_readings r ON r.device=d.id AND r.measured=(SELECT max(measured) FROM resource_readings WHERE device=d.id) WHERE d.owner=?',
      c.uid,
    ),
  ])
  const history = plans.map((x) => JSON.parse(x.body) as Resource[])
  const rows: Resource[] = history[0] || (c.scope ? examples(day) : [])
  return { rows, revision: plans[0]?.revision || 0, devices, rates: compareCounts(history) }
}
export function queuePlan(c: Actions, rows: Resource[], revision: number) {
  c.add(
    c.q(
      'INSERT INTO resource_plans(owner,revision,body) VALUES(?,?,?)',
      c.uid,
      revision + 1,
      JSON.stringify(rows),
    ),
    c.q('DELETE FROM resource_plans WHERE owner=? AND revision<=?', c.uid, revision - 24),
    c.event('Resource plan updated', String(revision + 1)),
  )
}

type Hash = (s: string) => Promise<string>
export async function resourceAction(c: Actions, p: Row, action: string, digest: Hash) {
  const check: Actions['check'] = c.check
  check(
    c.role === 'farmer' && c.access === 'Owner' && p.confirm === true,
    'Only the farm owner can confirm this change.',
  )
  const day = farmDay(c.me.profile.zone || 'UTC')
  const { rows, revision, devices } = await resourceData(c, day)
  check(revision === p.revision, 'The plan changed. Reload and compare the latest counts.')
  if (action === 'resourcePlan') {
    check(
      validResources(p.rows, day),
      'Check dates, unique names, amounts and planned deliveries. Use up to 12 resources and 12 shipments each.',
    )
    const next = cleanRows(p.rows)
    const attached = new Set(devices.map((d) => d.resource))
    for (const row of rows)
      if (attached.has(row.id)) {
        const after = next.find((n) => n.id === row.id)
        check(
          after && row.unit === after.unit && row.name === after.name,
          'Disconnect the device before renaming, changing units or removing this resource.',
        )
      }
    const bindings = await c.all(
      "SELECT i.body,i.kind FROM farm_items i JOIN (SELECT id,max(revision) revision FROM farm_items WHERE owner=? AND kind IN ('water','feeding','purchase') GROUP BY id) j ON i.id=j.id AND i.revision=j.revision WHERE i.owner=?",
      c.uid,
      c.uid,
    )
    for (const link of bindings) {
      const bound = JSON.parse(link.body)
      if (link.kind === 'purchase' && ['Cancelled', 'Received'].includes(bound.state)) continue
      const old = rows.find((r) => r.id === bound.resource)
      if (old)
        check(
          next.some((r) => r.id === old.id && r.unit === old.unit),
          'Reassign linked water systems, rations and open purchases before removing stock or changing units.',
        )
    }
    queuePlan(c, next, revision)
    return c.commit()
  }
  check(
    !c.scope && revision > 0 && rows.some((r) => r.id === p.resource),
    'Save a real farm resource before connecting a device.',
  )
  const device = devices.find((d) => d.resource === p.resource)
  check((device?.id || '') === p.device, 'Connection changed. Refresh the planner.')
  if (action === 'removeDevice') {
    check(device)
    c.add(
      c.q('DELETE FROM resource_devices WHERE owner=? AND id=?', c.uid, device.id),
      c.event('Sensor disconnected', p.resource),
    )
    return c.commit()
  }
  check(!device, 'Disconnect the existing device first.')
  const secret = 'hrd9_' + c.id().replaceAll('-', '') + c.id().replaceAll('-', '')
  c.add(
    c.q(
      'INSERT INTO resource_devices(owner,resource,id,fingerprint,issued) VALUES(?,?,?,?,?)',
      c.uid,
      p.resource,
      c.id(),
      await digest(secret),
      Date.now(),
    ),
    c.event('Sensor paired', p.resource),
  )
  return c.commit({ secret })
}

// A device can only append observations. A signed-in owner reviews them separately.
export async function reading(req: Request, db: FarmStore, digest: Hash) {
  const send = (status: number, message: string) =>
    Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } })
  const auth = req.headers.get('authorization') || ''
  if (req.method !== 'POST' || !/^Bearer hrd9_[a-f0-9]{64}$/.test(auth))
    return send(401, 'Device credential required')
  if (
    req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json' ||
    Number(req.headers.get('content-length')) > 1024
  )
    return send(400, 'Expected a JSON reading')
  const fp = await digest(auth.slice(7))
  const d = await db
    .prepare(
      "SELECT d.id,d.owner,d.resource FROM resource_devices d JOIN users u ON d.owner=u.id WHERE d.fingerprint=? AND u.state='Active' AND u.scope=''",
    )
    .bind(fp)
    .first<Row>()
  if (!d) return send(401, 'Device credential invalid')
  let p
  try {
    const raw = await boundedText(req, 1024)
    if (raw === null) throw Error()
    p = JSON.parse(raw)
  } catch {
    return send(400, 'Invalid JSON')
  }
  const now = Date.now()
  if (
    !p ||
    typeof p.amount !== 'number' ||
    !Number.isFinite(p.amount) ||
    p.amount < 0 ||
    p.amount > 1e8 ||
    !Number.isSafeInteger(p.measured) ||
    p.measured > now + 60000 ||
    p.measured < now - 86400000
  )
    return send(400, 'Check amount and UTC timestamp in milliseconds')
  const plan = await db.prepare(query).bind(d.owner).first<Row>()
  const resource = plan && JSON.parse(plan.body).find((r: Resource) => r.id === d.resource)
  if (!resource || resource.unit !== p.unit) return send(400, 'Unit mismatch')
  const result = await db
    .prepare(
      'INSERT INTO resource_readings(device,measured,received,amount) SELECT id,?,?,? FROM resource_devices WHERE id=? AND fingerprint=? AND NOT EXISTS (SELECT 1 FROM resource_readings WHERE device=? AND (measured>=? OR received>?)) RETURNING measured',
    )
    .bind(p.measured, now, p.amount, d.id, fp, d.id, p.measured, now - 60000)
    .first()
  if (!result) return send(409, 'Wait one minute and send a newer measurement')
  await db
    .prepare(
      'DELETE FROM resource_readings WHERE device=? AND measured NOT IN (SELECT measured FROM resource_readings WHERE device=? ORDER BY measured DESC LIMIT 96)',
    )
    .bind(d.id, d.id)
    .run()
  return send(201, 'Received for review')
}
