import type { Actions } from './one.ts'
import type { Row } from './common.ts'
import type { Snapshot } from './whole.ts'
import { applyCounts, readings, type Check } from './daily.ts'
import { cleanRows, validResources, type Resource, moveDay } from './resources.ts'
import { queuePlan } from './resource-api.ts'

type Write = (kind: string, value: Row, id?: string, revision?: number) => string

export async function checkHistory(c: Pick<Actions, 'uid' | 'all'>, day: string): Promise<Check[]> {
  const rows = await c.all(
    "SELECT i.body FROM farm_items i JOIN (SELECT id,max(revision) revision FROM farm_items WHERE owner=? AND kind='morning' AND id>=? GROUP BY id) j ON i.id=j.id AND i.revision=j.revision WHERE i.owner=? AND i.kind='morning' ORDER BY i.id DESC LIMIT 31",
    c.uid,
    'morning:' + moveDay(day, -30),
    c.uid,
  )
  return rows.map((x) => JSON.parse(x.body))
}

export async function dailyAction(c: Actions, p: Row, s: Snapshot, write: Write) {
  const check: Actions['check'] = c.check
  check(
    c.access === 'Owner' && c.role === 'farmer' && p.confirm === true,
    'Owner confirmation required.',
  )
  check(p.day === s.day, 'The farm day changed. Reload the farm before saving.')
  const note = p.note ? c.required(p.note, 400) : ''
  if (p.action === 'finishWork') {
    const w = s.items.find((x) => x.kind === 'work' && x.id === p.id)
    check(
      w && w.revision === p.revision && w.state !== 'Done',
      'Assignment changed. Refresh and review it again.',
    )
    check(note, 'Describe what happened.')
    const state = c.one(p.state, ['Done', 'In progress'])
    if (state === 'Done' && w.before)
      check(
        s.items.some((x) => x.kind === 'work' && x.id === w.before && x.state === 'Done'),
        'Finish the prerequisite first.',
      )
    const { id, revision, kind, ...body } = w
    write(kind, { ...body, state }, id, revision + 1)
    write('log', {
      name: w.name,
      assignment: id,
      day: s.day,
      field: w.field || '',
      asset: w.asset || '',
      type: 'Other',
      amount: 0,
      unit: 'units',
      note: state + ' · ' + note,
      state: 'Recorded',
    })
    return c.commit({ id })
  }
  const revision = s.resourceRevision ?? 0
  check(p.revision === revision, 'Counts changed. Reload the latest inventory before saving.')
  let rows: Resource[] = cleanRows(s.resources)
  const items = [...s.items],
    verified: string[] = []
  const received = new Set<string>()
  if (p.action === 'setupStock') {
    check(
      Array.isArray(p.entries) && p.entries.length >= 1 && p.entries.length <= 2,
      'Add a tank or feed stock.',
    )
    for (const entry of p.entries) {
      check(entry && typeof entry === 'object')
      const unit = c.one(entry.unit, ['L', 'kg'])
      const name = c.required(entry.name, 48)
      const id = c.id(),
        water = unit === 'L'
      check(
        Number.isFinite(entry.price) && entry.price >= 0 && entry.price <= 1e8,
        'Check your unit price.',
      )
      if (water)
        check(
          Number.isFinite(entry.limit) && entry.limit >= 0 && entry.limit <= 80,
          'Set a heat flag between 0 and 80 °C.',
        )
      rows.push({
        id,
        name,
        unit,
        date: s.day,
        stock: entry.stock,
        daily: entry.daily,
        reserve: entry.reserve,
        lead: entry.lead,
        loads: [],
      })
      const kind = water ? 'water' : 'feeding'
      const link = {
        name,
        resource: id,
        price: entry.price,
        note: '',
        ...(water ? { limit: entry.limit, asset: '' } : { group: '' }),
      }
      items.push({ ...link, kind, id: write(kind, link), revision: 1 })
      verified.push(id)
    }
  } else {
    check(
      p.action === 'morningCheck' &&
        Array.isArray(p.counts) &&
        p.counts.length > 0 &&
        p.counts.length <= rows.length,
      'Enter at least one opening count.',
    )
    for (const count of p.counts) {
      const row = rows.find((r) => r.id === count?.resource)
      check(
        row &&
          ['L', 'kg'].includes(row.unit) &&
          !verified.includes(row.id) &&
          Number.isFinite(count.amount) &&
          count.amount >= 0 &&
          count.amount <= 1e8,
        'Check the resource, unit and measured amount.',
      )
      if (row.loads.some((l) => l.date === s.day))
        check(
          typeof count.included === 'boolean',
          'Confirm whether today’s deliveries are included.',
        )
      if (row.loads.some((l) => l.date < s.day || (l.date === s.day && count.included)))
        received.add(row.id)
      verified.push(row.id)
    }
    rows = applyCounts(rows, p.counts, s.day)
  }
  check(
    validResources(rows, s.day),
    'Check unique names, stock, daily usage and whole days of reserve and lead time. Maximum 12 resources.',
  )
  const prior = (await checkHistory(c, s.day)).find((x) => x.day === s.day)
  const next: Check = {
    day: s.day,
    at: new Date().toISOString(),
    note: note || prior?.note || '',
    revision: revision + 1,
    readings: [
      ...(prior?.readings || []).filter(
        (x) =>
          !verified.includes(x.resource) &&
          rows.some((r) => r.id === x.resource && r.unit === x.unit && r.name === x.name),
      ),
      ...readings({ ...s, items, resources: rows }, verified).map((r) => ({
        ...r,
        received:
          received.has(r.resource) ||
          !!prior?.readings.some((x) => x.resource === r.resource && x.received),
      })),
    ],
  }
  queuePlan(c, rows, revision)
  write('morning', next, 'morning:' + s.day, revision + 1)
  return c.commit({ revision: revision + 1 })
}
