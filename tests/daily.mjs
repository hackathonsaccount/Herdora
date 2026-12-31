import assert from 'node:assert/strict'
import { demoItems, calculate, suggestions, presets, report } from '../lib/whole.ts'
import { applyCounts, variances, readings } from '../lib/daily.ts'
import { examples, moveDay } from '../lib/resources.ts'
import { readScenario } from '../lib/scenario.ts'
const day = '2026-12-30'
const s = {
  day,
  items: demoItems(day),
  resources: examples(day),
  animals: Array(73),
  currency: 'USD',
  tasks: [],
  cash: [],
  gaps: [],
  demo: true,
}
const { normal, heat, repair } = presets
const hot = calculate(s, heat)
assert.deepEqual([hot.water, hot.short, hot.operating], [24480, 480, 646.08])
assert.equal(calculate(s, { ...normal, heat: 10 }).water, 22440)
const efficiency = calculate(s, heat, 0)
assert.deepEqual([efficiency.water, efficiency.days[6].stock, efficiency.short], [23544, 456, 0])
const draft = suggestions(s, heat).find((d) => d.buy)
assert.deepEqual([draft.quantity, draft.due, draft.order], [480, '2027-01-05', '2027-01-03'])
const outage = calculate(s, repair)
assert.deepEqual([outage.short, outage.days[0].blocked, outage.flows[0].supplyGap], [450, 450, 0])
assert.ok(!suggestions(s, repair).some((d) => d.buy))
assert.ok(suggestions(s, repair).some((d) => d.type === 'access'))
const fault = {
  ...s,
  items: s.items.map((i) => (i.id === 'pump' ? { ...i, state: 'Offline' } : i)),
}
assert.equal(calculate(fault, normal).short, 450)
assert.equal(calculate(fault, repair).operating, outage.operating)
const fieldFault = {
  ...fault,
  items: fault.items.map((x) => (x.id === 'tank' ? { ...x, asset: '' } : x)),
}
assert.equal(calculate(fieldFault, normal).short, 0)
const mixed = calculate(s, { ...heat, down: true })
assert.equal(mixed.short, 540)
assert.equal(mixed.flows[0].supplyGap, 0)
const broken = {
  ...s,
  resources: s.resources.map((r) => (r.id === 'water' ? { ...r, unit: 'kg' } : r)),
}
assert.equal(calculate(broken, normal).water, 0)
assert.ok(calculate(broken, normal).missing.some((m) => m.includes('unit')))
const shipment = {
  ...s.resources[2],
  loads: [
    { date: day, amount: 80 },
    { date: moveDay(day, 1), amount: 90 },
  ],
}
for (const included of [true, false]) {
  const rows = applyCounts([shipment], [{ resource: 'water', amount: 90, included }], day)
  assert.equal(rows[0].loads.length, included ? 1 : 2)
  assert.equal(rows[0].stock, 90)
}
const a = readings(s, ['water'])[0]
const earlier = { day, readings: [a] },
  latest = { day: moveDay(day, 1), readings: [{ ...a, amount: 22100 }] }
assert.equal(variances([earlier, latest])[0].difference, -100)
assert.deepEqual(variances([earlier, { ...latest, day: moveDay(day, 2) }]), [])
assert.deepEqual(variances([{ ...earlier, readings: [{ ...a, incoming: 1 }] }, latest]), [])
assert.match(report(s, repair, 1), /blocked 450 L/)
for (let n = 0; n <= 100; n++) {
  const sim = calculate(s, { ...normal, down: n % 2 === 0, drought: n, heat: 100 - n }, n % 3)
  for (const flow of sim.flows) {
    let amount = flow.opening
    for (const row of flow.daily) {
      assert.ok(Math.abs(row.delivered + row.shortage + row.blocked - row.demand) < 0.011)
      assert.ok(Math.abs(amount + row.incoming - row.delivered - row.stock) < 0.011)
      assert.ok(row.stock >= 0 && row.shortage >= 0 && row.blocked >= 0)
      amount = row.stock
    }
  }
}
assert.deepEqual(
  readScenario('water consumption increases by 20% and feed prices rise by 15%', normal),
  heat,
)
assert.equal(readScenario('water consumption decreases by 20%', normal), null)
assert.equal(readScenario('water supply falls by 20%', normal).drought, 20)
assert.equal(readScenario('water consumption rises by 120%', normal), null)
assert.equal(readScenario('water demand increases by 2.5%', normal), null)
assert.equal(readScenario('water demand +10% and +20%', normal), null)
assert.equal(readScenario('water demand and feed prices rise by 20%', normal), null)
console.log(
  'PASS morning balances, pump outages, deliveries, variance, planning language and 101 water scenarios',
)
const open = {
  ...s,
  items: [
    ...s.items,
    {
      id: 'new-draft',
      kind: 'purchase',
      name: 'Water request',
      resource: 'water',
      state: 'Draft',
      quantity: 480,
      day: '2027-01-05',
    },
  ],
}
assert.equal(calculate(open, heat).short, 480)
assert.ok(!suggestions(open, heat).some((x) => x.buy))
assert.ok(suggestions(open, heat).some((x) => x.key === 'verify-new-draft'))
assert.deepEqual(variances([earlier, { ...latest, readings: [{ ...a, received: true }] }]), [])
console.log('PASS pending purchase reviews and receipt exclusions')
