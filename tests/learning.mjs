import assert from 'node:assert/strict'
import { assess, illustration, replay, tryDelivery, unitComparison } from '../lib/learning.ts'
import { calculate, demoItems, presets } from '../lib/whole.ts'
import { examples, moveDay } from '../lib/resources.ts'

const day = '2026-12-30'
const s = {
  day,
  items: demoItems(day),
  resources: examples(day),
  animals: [],
  cash: [],
  currency: 'USD',
  tasks: [],
  gaps: [],
  demo: true,
}
const water = (k) => calculate(s, presets[k]).flows[0]
const flow = water('heat'),
  name = 'Water tank',
  original = JSON.stringify(flow)
const h = illustration(flow, day, name)
const check = (x) => assess(x, flow, day, name)
assert.equal(check(h.slice(0, 6)).ready, false)
assert.equal(check(h).better, true)
assert.equal(check(h).trials.length, 4)
assert.equal(check([...h].reverse()).trials[0].rate, 0.1)
assert.deepEqual(check([...h, h[4]]), check(h))
assert.equal(check(h.filter((_, i) => i !== 4)).points.length, 5)
const later = structuredClone(h)
later[7].readings[0].amount = 1
assert.deepEqual(
  check(later).trials.map((x) => x.rate),
  check(h).trials.map((x) => x.rate),
)
for (const patch of [
  { received: true },
  { source: 'different' },
  { name: 'new' },
  { unit: 'kg' },
  { amount: 0 },
  { amount: 1e8 },
]) {
  const changed = structuredClone(h)
  Object.assign(changed[7].readings[0], patch)
  assert.equal(check(changed).points.length, 6)
}
for (const patch of [
  { incoming: 10 },
  { expectedClose: 0 },
  { demand: null },
  { expectedClose: 120 },
]) {
  const changed = structuredClone(h)
  Object.assign(changed[6].readings[0], patch)
  assert.equal(check(changed).points.length, 6)
}
const stale = [...h, { ...h[0], day: moveDay(day, 1) }]
assert.deepEqual(check(stale), check(h))
const steady = h.map((x, i) => ({
  ...x,
  readings: [
    { ...x.readings[0], amount: 9000 - i * 1000, demand: 1000, expectedClose: 8000 - i * 1000 },
  ],
}))
assert.equal(check(steady).better, false)
assert.equal(check(steady).original, 0)
assert.equal(replay(water('repair'), 0.1), null)
assert.equal(replay(flow, 0.28), null)
assert.equal(replay(flow, 0).gap, 480)
assert.equal(replay(flow, 0.1).gap, 2928)
assert.equal(tryDelivery(flow, day, 480, 6).short, 0)
assert.equal(tryDelivery(flow, day, 480, 7).short, 480)
assert.equal(tryDelivery(flow, day, 4080, 2).stock, 3600)
assert.equal(tryDelivery(water('repair'), day, 450, 0).blocked, 450)
assert.equal(tryDelivery(flow, day, -1, 2), null)
assert.equal(JSON.stringify(flow), original)
const a = {
  id: 'old',
  amount: 12000,
  day: moveDay(day, -30),
  category: 'Feed',
  currency: 'USD',
  direction: 'Expense',
}
const b = { ...a, id: 'new', amount: 18000, day }
assert.deepEqual(unitComparison(a, b, 120, 200), { before: 1, after: 0.9, delta: 20, change: -10 })
assert.equal(unitComparison(a, b, 120, 100).delta, -80)
for (const patch of [
  { id: a.id },
  { direction: 'Income' },
  { currency: 'AED' },
  { category: 'Fuel' },
  { amount: -5 },
])
  assert.equal(unitComparison(a, { ...b, ...patch }, 10, 10), null)
assert.equal(unitComparison(b, a, 10, 10), null)
assert.equal(unitComparison(a, b, 0, 10), null)
assert.equal(unitComparison(a, b, 1e-300, 10), null)
console.log(
  'PASS rolling error, isolation of examples, constrained deliveries and invoice comparison',
)
