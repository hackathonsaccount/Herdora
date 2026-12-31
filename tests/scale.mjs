import assert from 'node:assert/strict'
import { outlook, simulate, defaults, sample, valid, parseScenario } from '../lib/models.ts'
import { roi, runway } from '../lib/economics.ts'
import { today } from '../lib/common.ts'
const now = today(),
  date = Array.from({ length: 63 }, (_, i) => today(-i))
const animals = Array.from({ length: 2000 }, (_, i) => ({
  id: String(i),
  herd: 'Farm-' + (i % 20),
  species: 'Cattle',
}))
const notes = animals.flatMap((a, i) =>
  Array.from({ length: 9 }, (_, w) => ({
    id: a.id + '-' + w,
    animal: a.id,
    kind: 'Observation',
    day: date[w * 7 + (i % 7)],
    notes: { category: (i + w) % 4 ? 'Appetite' : 'Movement' },
  })),
)
const rows = outlook(animals, notes, now)
assert.equal(rows.length, 40)
assert.ok(rows.every((r) => r.checks === 5 && Number.isFinite(r.error) && r.estimate !== null))
assert.deepEqual(outlook(animals, [...notes, ...notes], now), rows)
assert.equal(outlook(animals, [notes[0]], now)[0].estimate, null)
assert.equal(
  outlook(animals, [notes[0], { kind: 'Correction', notes: { original: notes[0].id } }], now)
    .length,
  0,
)
assert.equal(
  outlook(
    animals,
    notes.filter((n) => n.day < date[14]),
    now,
  )[0].estimate,
  null,
)
const feed = sample(now)
for (let i = 0; i < 5000; i++) {
  const p = {
    delay: i % 33,
    horizon: 7 + (i % 84),
    extra: (i % 500) - 70,
    delivery: i % 5 ? i * 2 : 0,
    demand: (i % 220) - 70,
    price: (i % 140) - 89,
  }
  assert.ok(valid(p, 73))
  const r = simulate(feed, 73, now, p)
  assert.ok(r.points.every((x) => x.kg >= 0 && x.gap >= 0))
  assert.ok(
    Math.abs(
      r.stock + (r.lead < r.days ? p.delivery : 0) - (r.days * r.daily - r.unserved) - r.end,
    ) < 0.011,
  )
  assert.equal(r.points.length, r.days + 1)
}
assert.equal(simulate({ ...feed, day: today(-14) }, 73, now).cover, 0)
assert.equal(simulate(feed, 73, now, { ...defaults, delivery: 5040 }).unserved, 0)
assert.equal(parseScenario('delivery 10 days late with 3600 kg').delay, 10)
const costs = { fee: 49, cases: 12, minutes: 10, hour: 15, orders: 3, difference: 5 }
assert.equal(roi(costs).net, -400)
assert.equal(roi(costs).breakEven, 12)
assert.equal(roi({ ...costs, fee: 0 }).percent, null)
const model = {
  start: 5,
  acquired: 1,
  churn: 0,
  monthly: 79,
  service: 9,
  acquisition: 10,
  overhead: 110,
}
assert.equal(runway(model).at(-1).active, 17)
assert.equal(runway({ ...model, churn: 100 }).at(-1).cumulative, -60000)
console.log(
  'PASS 2,000 animals, 18,000 reports, 5,000 simulations, financial cases and historical checks.',
)
