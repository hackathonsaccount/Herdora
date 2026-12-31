import assert from 'node:assert/strict'
import {
  validPolygon,
  hectares,
  validPoint,
  modelMoney,
  profit,
  declines,
  profileFor,
  selected,
} from '../lib/insights.ts'
import { mapbox, weather } from '../lib/location.ts'
const field = [
  [25, 55],
  [25.002, 55],
  [25.002, 55.002],
  [25, 55.002],
]
assert.ok(validPolygon(field) && hectares(field) > 4 && hectares(field) < 5)
assert.ok(!validPolygon([field[0], field[2], field[1], field[3]]))
assert.ok(!validPoint([87, 22]))
assert.equal(selected(profileFor({})), undefined)
const rows = [
  { id: '1', kind: 'Production', animal: 'x', day: '2026-01-01', amount: 10, unit: 'L' },
  { id: '2', kind: 'Production', animal: 'x', day: '2026-01-02', amount: 8, unit: 'L' },
]
assert.equal(declines(rows)[0].before, 10)
assert.equal(declines([rows[0], { ...rows[1], unit: 'kg' }]).length, 0)
const f = {
  day: '2026-01-10',
  currency: 'AED',
  animals: [{ id: 'x', herd: 'Main' }],
  cash: [
    ['Expense', 100, 'AED'],
    ['Income', 250, 'AED'],
    ['Expense', 340, 'USD'],
  ].map(([direction, amount, currency]) => ({
    amount: amount * 100,
    direction,
    currency,
    animal: 'x',
    day: '2026-01-01',
    category: 'Feed',
  })),
}
assert.equal(profit(f).groups[0].net, 150)
assert.equal(
  modelMoney(f, { growth: 0, price: 0, feed: 20, waste: 0, labour: 10, capital: 30 })[1].delta,
  -60,
)
const original = global.fetch
try {
  const fake = ['pk', 'fake'].join('.')
  global.fetch = async () => new Response(null, { status: 429 })
  assert.equal((await mapbox(fake, { service: 'find', query: 'York' }, field[0])).status, 'quota')
  assert.equal(
    (await mapbox(fake, { service: 'directions', to: [1000, 4000] }, field[0])).status,
    'invalid',
  )
  global.fetch = async (u) => {
    assert.match(u, /lat=25.00&lon=55.00/)
    return Response.json({
      properties: {
        meta: { updated_at: new Date().toISOString() },
        timeseries: [
          {
            time: new Date().toISOString(),
            data: {
              next_1_hours: { details: { precipitation_amount: 2.5 } },
              instant: { details: { air_temperature: 31 } },
            },
          },
        ],
      },
    })
  }
  assert.equal((await weather([25.002, 55.002])).max, 31)
} finally {
  global.fetch = original
}
console.log(
  'PASS Atlas measurements, area rounding, output trends, prices, routes and quota handling',
)
