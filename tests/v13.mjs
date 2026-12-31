import assert from 'node:assert/strict'
import { comparePlans, parsePlan, economics13, validRequest } from '../lib/decision.ts'
import { calculate, demoItems, presets } from '../lib/whole.ts'
import { examples } from '../lib/resources.ts'
import { illustration } from '../lib/learning.ts'
const day = '2026-12-30',
  s = {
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
const first = parsePlan('Compare water plans for a heatwave')
const compare = (x, history = []) => comparePlans(s, x, history)
const plan = compare(first)
assert.equal(plan.choices[0].quote, 1.15)
assert.equal(plan.choices[0].operating, 646.08)
assert.equal(plan.choices[1].operating, 674.75)
assert.equal(plan.risk.band, null)
assert.equal(compare(parsePlan('Protect the reserve', first)).choices[0].litres, 4080)
assert.equal(compare(parsePlan('What if the pump fails?', first)).recommended, null)
assert.equal(compare(parsePlan('What if the budget is 1?', first)).recommended, 0)
assert.equal(compare(parsePlan('What if delivery is 6 days late?', first)).recommended, 0)
assert.equal(
  compare(parsePlan('What if delivery is 3 days late with a budget of 20?', first)).input.delay,
  3,
)
assert.equal(compare(parsePlan('قارن خطط المياه في موجة حر')).short, 480)
assert.equal(parsePlan('What if delivery is late?', first), null)
assert.equal(parsePlan('What if water rises 140%?', first), null)
assert.equal(validRequest({ ...first, cap: -2 }), false)
const history = illustration(calculate(s, presets.normal).flows[0], day, 'Water tank')
const b = compare(first, history).risk.band
assert.ok(b.p10 <= b.p50 && b.p90 >= b.p50 && b.out === 512)
assert.deepEqual(compare(first, history.reverse()).risk.band, b)
assert.equal(compare(first, history.slice(1)).risk.band, null)
assert.equal(economics13(25, 79, 2, 1, 500, 12, 3, 2).breakEven, 9)
assert.equal(economics13(25, 10, 2, 1, 500, 12, 3, 2).breakEven, null)
assert.equal(economics13(25, 10, 2, 1, 500, 12, 50, 61), null)
console.log('PASS V13 water budgets, timing, reserves, uncertainty and business stress tests')
