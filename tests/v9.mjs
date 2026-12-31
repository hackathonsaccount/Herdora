import assert from 'node:assert/strict'
import { adjust, planV9 } from '../lib/brief.ts'
import {
  examples,
  validResources,
  moveDay,
  project,
  ranked,
  baseVariant,
} from '../lib/resources.ts'
import { adaptive } from '../lib/models.ts'
import { handoffs } from '../lib/outcomes.ts'
import { flushQueue, queuedStatus, sameAccount, retryDelay } from '../public/queue.mjs'
const scenarios = [
  ['Case review for COW-001', 'review9'],
  ['What changed for Bella?', 'review9'],
  ['Case brief for her', 'review9'],
  ['Review the case for Rosie', 'review9'],
  ['ملخص الحالة بيلا', 'review9'],
  ['Who needs attention first?', 'review9'],
  ['Why is Bella flagged?', 'review9'],
  ['Compare her with the herd', 'review9'],
  ['Why?', 'review9', 'review9'],
  ['Show the evidence', 'review9', 'review9'],
  ['Which supplies run out first?', 'resources'],
  ['All deliveries 10 days late', 'resources'],
  ['Compare supplies', 'resources'],
  ['All shipments on time', 'resources'],
  ['What runs out first?', 'resources'],
  ['مخاطر المخزون', 'resources'],
  ['What if usage goes up 20%?', 'resources', 'resources'],
  ['And if demand falls 5%?', 'resources', 'resources'],
  ['Reset to baseline', 'resources', 'resources'],
  ['ماذا لو ارتفع الاستهلاك 20%', 'resources', 'resources'],
  ['Buy more supplies', ''],
  ['Add a resource', ''],
  ['Log a case review', ''],
  ['What if feed prices rise 20%?', '', 'twin'],
  ['Find a vet for Bella', ''],
  ['Compare two quotes', ''],
  ['Plan my day', ''],
  ['What is my herd forecast?', ''],
  ['Show my reminders', ''],
  ['Record a new observation', ''],
]
const failed = scenarios.filter(([q, want, topic]) => planV9(q, { topic }) !== want)
console.log(
  'V9 routing regression examples passed',
  scenarios.length - failed.length,
  '/',
  scenarios.length,
)
assert.deepEqual(failed, [])
const first = adjust('All deliveries 10 days late')
assert.deepEqual(first, { ...baseVariant, delay: 10 })
const second = adjust('And if usage rises 20%?', first)
assert.deepEqual(second, { ...first, change: 20 })
assert.deepEqual(adjust('Reset to baseline', second), baseVariant)
assert.equal(adjust('All resources 5 days late and use drops 50%').change, -50)
assert.equal(adjust('All deliveries 91 days late'), null)
assert.equal(adjust('All resources +400%'), null)
assert.equal(adjust('All resources -2 days late'), null)
assert.equal(adjust('All deliveries 2.5 days late'), null)
assert.equal(adjust('All resources on time', first).delay, 0)
assert.equal(adjust('All resources over 45 days').days, 45)
const d = '2026-12-28',
  r = examples(d)
assert.ok(validResources(r, d))
assert.ok(!validResources([r[0], r[0]], d))
assert.ok(!validResources([{ ...r[0], date: '2026-02-30' }], d))
assert.ok(!validResources([{ ...r[0], daily: -1 }], d))
assert.ok(!validResources([{ ...r[0], unit: 'cases' }], d))
assert.ok(!validResources([{ ...r[0], stock: '40' }], d))
assert.equal(project(r[0], d, first).bridge, 720)
assert.equal(project(r[0], d, first).first, moveDay(d, 12))
assert.equal(project(r[0], d).missing, 0)
assert.equal(
  project(
    {
      ...r[0],
      stock: 0,
      loads: [
        { date: d, amount: 500 },
        { date: d, amount: 400 },
      ],
    },
    d,
  ).days[0].onHand,
  660,
)
assert.equal(project(r[0], moveDay(d, 6)).unconfirmed, 1)
assert.equal(ranked(r, d, first)[0].id, 'hay')
for (const delay of [0, 4, 10, 30, 90])
  for (const change of [-90, 0, 20, 100, 300])
    for (const days of [7, 30, 60, 90]) {
      for (const p of ranked(r, d, { delay, change, days })) {
        const received = p.days.reduce((sum, x) => sum + x.incoming, 0)
        assert.ok(Math.abs(p.opening + received + p.missing - p.daily * days - p.onHand) < 0.001)
        assert.ok(p.bridge <= p.missing && p.days.every((x) => x.onHand >= 0 && x.gap >= 0))
      }
    }
const fit = adaptive([2, 2, 2, 2, 3, 4, 5, 6, 7])
assert.equal(fit.errors.length, 5)
assert.deepEqual(fit.errors.slice(0, -1), adaptive([2, 2, 2, 2, 3, 4, 5, 6]).errors)
const done = {
  done: true,
  owner: 'Vet',
  due: d,
  visit: { status: 'Completed' },
  outcome: 'Reached',
  revision: 2,
  trail: [
    { created: d, outcome: 'Reached' },
    { created: d, outcome: 'Retry' },
  ],
}
assert.deepEqual(handoffs([done], d).all, {
  closed: 1,
  reached: 1,
  recovered: 1,
  timely: 1,
  retry: 1,
})
assert.equal(handoffs([done], moveDay(d, 30)).all.closed, 0)
const session = {
  owner: 'A',
  actor: 'F',
  queue: [
    { draft: 'a', animal: '1', fieldTag: 'old' },
    { draft: 'b', animal: '2', fieldTag: 'current' },
  ],
}
const data = {
  me: { id: 'A', actor: 'F' },
  farm: { name: 'Farm' },
  roster: [
    { id: '1', tag: 'changed' },
    { id: '2', tag: 'current' },
  ],
}
const sent = [],
  stored = []
await flushQueue(
  session,
  data,
  async (p) => {
    sent.push(p)
    return { ok: true, id: 'b' }
  },
  async (v) => stored.push(v),
)
assert.equal(sent.length, 1)
assert.equal(stored.at(-1).queue[0].draft, 'a')
assert.equal(queuedStatus(session.queue[0], []), 'Missing animal')
assert.equal(sameAccount(session, { me: { id: 'A', actor: 'G' } }), false)
await assert.rejects(
  flushQueue(
    session,
    { ...data, me: { id: 'other' } },
    () => {},
    () => {},
  ),
)
await assert.rejects(
  flushQueue(
    session,
    data,
    async () => ({ ok: true }),
    async () => assert.fail('No ack'),
  ),
)
assert.equal(retryDelay(8), 90000)
console.log(
  'PASS multi-turn changes, 300 projections, forecast replay, call metrics and encrypted queue sync logic',
)
const { compareCounts } = await import('../lib/resources.ts')
const sampleA = { ...r[0], loads: [], date: moveDay(d, -3), stock: 3000 }
const sampleB = { ...sampleA, stock: 2400, date: d }
assert.equal(compareCounts([[sampleB], [sampleA]]).hay.observed, 200)
assert.equal(
  compareCounts([[sampleB], [{ ...sampleA, loads: [{ date: d, amount: 60 }] }]]).hay,
  undefined,
)
assert.equal(compareCounts([[sampleB], [{ ...sampleA, unit: 'L' }]]).hay, undefined)
const { boundedText } = await import('../lib/request-body.ts')
const requestFor = (body) => new Request('https://example.test/', { method: 'POST', body })
assert.equal(await boundedText(requestFor('🟢'), 3), null)
assert.equal(await boundedText(requestFor('🟢'), 4), '🟢')
console.log('PASS private count comparison and bounded request streams')
