import { answerKind, rescueText, whyPlan, minimumSpend } from './rescue.ts'
import type { Actions } from './one.ts'
import type { Row } from './common.ts'
import type { Snapshot } from './whole.ts'
import { comparePlans, explainPlan, parsePlan, validRequest } from './decision.ts'
import { checkHistory } from './daily-api.ts'
import { atlasData, rankEvidence } from './v11-api.ts'
import { areas, selected } from './insights.ts'
import { projectionLink, type Check } from './daily.ts'

async function hash(v: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))),
    (n) => n.toString(16).padStart(2, '0'),
  ).join('')
}
export async function decisionAnswer(
  c: Actions,
  s: Snapshot,
  p: Row,
  q: string,
  previous: Row,
  ar: boolean,
) {
  const t = (e: string, a: string) => (ar ? a : e)
  const prior = previous.topic === 'water13' ? previous.input : undefined
  const undo = /^(?:undo|go back|تراجع)[ .!?]*$/i.test(q)
  const input = undo ? previous.before : parsePlan(q, prior)
  const keep = prior ? {topic:'water13',focus:{input:prior,before:previous.before}} : {}
  if(undo && !input) return {...keep,answer:t('No earlier comparison in this thread.','لا توجد مقارنة سابقة.')}
  const kind=answerKind(q)
  if (prior && !undo && kind==='plan' && !/get away with|i have|only have|make it|water|drought|reserve|gap only|reset|start over|heat|pump|cost|feed|budget|late|delay|limit|fee|under|arriv|on time|cap it|no more|spend|at most|up to|stock|التوصيل|في الموعد|مياه|الماء|حر|مضخة|تأخير|احتياط|ميزانية|جفاف|رسوم|سعر|علف|مخزون|بدون|إمداد/i.test(q))
    return {...keep,answer:t('Which constraint should change? Give a budget, a delivery delay in days or a reserve goal.','حدد ميزانية أو تأخيراً بالأيام أو هدف الاحتياطي.')}
  const stated = q.toUpperCase().match(/\b(USD|AED|PKR|EUR|GBP|INR|CAD|SAR|AUD|KES|ZAR|EGP|BDT|BRL)\b/)
  if ((stated && stated[1] !== s.currency) || (q.includes('$') && s.currency!=='USD'))
    return {
      ...keep, answer: t('Use the farm currency for this budget. ', 'استخدم عملة المزرعة. ') + s.currency,
      link: 'dashboard?view=morning',
    }
  const link = 'dashboard?view=morning'
  if (!input)
    return {
      ...keep, answer: t(
        'Please give the water change as a percentage, extra delay as whole days, and the delivery budget in your farm currency.',
        'حدد نسبة تغير المياه وأيام التأخير وميزانية التوصيل بعملة المزرعة.',
      ),
      link,
    }
  const history = await checkHistory(c, s.day)
  const plan = comparePlans(s, input, history)
  if (!plan)
    return {
      answer: t(
        'Link a water source to a tank in Morning Rounds first.',
        'اربط الخزان بمصدر المياه في الجولة الصباحية أولاً.',
      ),
      link,
    }
  const labels: string[] = []
  if (!plan.current) labels.push('count')
  if (plan.blocked) labels.push('pump')
  if (plan.choices.some((o) => o.short || (o.below && input.reserve))) labels.push('timing')
  if (plan.choices.some((o) => o.over || o.quote === null)) labels.push('budget')
  if (plan.choices.some((o) => o.litres)) labels.push('quote')
  if (plan.choices.length > 1) labels.push('irrigation')
  if (!plan.risk.band) labels.push('history')
  if (!labels.length) labels.push('monitor')
  const language: Record<string, string> = {
    count: t('Resolve old counts and overdue deliveries.', 'تحقق من الأرصدة المتأخرة.'),
    pump: t('Check pump access and backup supply.', 'تحقق من المضخة والإمداد البديل.'),
    timing: t(
      'Check for an earlier delivery or alternative source.',
      'تحقق من شحنة أبكر أو مصدر آخر.',
    ),
    budget: t(
      'Confirm unit prices, delivery charges and your limit.',
      'تحقق من الأسعار والرسوم والحد.',
    ),
    quote: t(
      'Confirm supplier volume, price and arrival before ordering.',
      'تأكد من الكمية والسعر والوصول قبل الطلب.',
    ),
    irrigation: t(
      'Check field requirements before reducing irrigation.',
      'تحقق من احتياجات الحقول قبل تقليل الري.',
    ),
    history: t(
      'Collect consecutive morning counts to measure uncertainty.',
      'سجّل أرصدة الصباح لقياس عدم اليقين.',
    ),
    monitor: t('Recheck the tank in the morning.', 'تحقق من الخزان صباحاً.'),
  }
  let source = 'Local'
  let priorities = labels
  if (p.cloud === true && labels.length > 1) {
    const data = await atlasData(c, c.me.profile, s.day)
    const site = selected(data.atlas)
    const result = await rankEvidence(c, hash, s.day, labels, {
      goal: data.atlas.goal,
      climate: site ? areas[site.region][5] : undefined,
      highC: data.weather?.max,
      supplyGap: plan.short,
      pumpBlocked: plan.blocked,
      current: plan.current,
      keepReserve: input.reserve,
      delay: input.delay,
      testedPaths: plan.risk.band?.total,
      shortagePaths: plan.risk.band?.out,
      alternatives: plan.choices.map(({ litres, quote, operating, possible, over, short }) => ({
        litres,
        quote,
        operating,
        possible,
        over,
        short,
      })),
    })
    if (result.status === 'ready') {
      source = result.cached ? 'FreeAI · cached' : 'FreeAI + local model'
      priorities = [
        ...new Set([
          ...labels.filter((x) => ['count', 'pump'].includes(x)),
          ...result.focus,
          ...labels,
        ]),
      ]
    } else source = 'Local · ' + result.status
  }
  const strategy = plan.recommended ?? 1
  const before=undo ? undefined : JSON.stringify(plan.input)===JSON.stringify(prior) ? previous.before : prior
  return {
    answer: kind==='minimum' ? minimumSpend(plan,ar) : kind==='deadline' ? rescueText(plan,ar) : kind==='why' ? whyPlan(plan,ar) :
      explainPlan(plan, ar) + (plan.current&&!plan.blocked&&plan.recommended===null?'\n'+rescueText(plan,ar):''),
    undoable: !!before,
    decision: plan,
    signature: await hash(JSON.stringify(plan)),
    source,
    steps: priorities.slice(0, 3).map((x) => language[x]),
    topic: 'water13',
    focus: { input: plan.input, before },
    link: projectionLink('morning', plan.input.scenario, strategy).replace('/farmer/', ''),
  }
}
export async function recordPrediction(c: Actions, p: Row, s: Snapshot) {
  const check: Actions['check'] = c.check
  check(
    c.access === 'Owner' && p.confirm === true && validRequest(p.input),
    'Review your water assumptions.',
  )
  const plan = comparePlans(s, p.input, await checkHistory(c, s.day))
  check(
    plan && plan.current && p.signature === (await hash(JSON.stringify(plan))),
    'This outlook changed. Recount the tank and ask One again.',
  )
  const id = 'outlook:' + s.day + ':' + (await hash(plan.resource))
  check(
    !(await c.first('SELECT id FROM farm_items WHERE owner=? AND id=?', c.uid, id)),
    'An outlook is already tracked for this tank today.',
  )
  c.add(
    c.q(
      "INSERT INTO farm_items(owner,id,revision,kind,body,author) VALUES(?,?,1,'outlook',?,?)",
      c.uid,
      id,
      JSON.stringify(plan),
      c.actor,
    ),
    c.event('Forecast tracked', id),
  )
  return c.commit({ until: plan.until })
}
export async function journal(c: Pick<Actions, 'all' | 'uid'>, history: Check[]) {
  const rows = await c.all(
    "SELECT body FROM farm_items WHERE owner=? AND kind='outlook' ORDER BY rowid DESC LIMIT 60",
    c.uid,
  )
  const recorded = new Map(history.map((h) => [h.day, h]))
  const missing = [
    ...new Set(
      rows
        .map((r) => JSON.parse(r.body).until as string)
        .filter(
          (d) => !recorded.has(d) && (!history.length || d < history[history.length - 1].day),
        ),
    ),
  ]
  if (missing.length) {
    const old = await c.all(
      "SELECT body FROM farm_items WHERE owner=? AND kind='morning' AND id IN (" +
        missing.map(() => '?').join(',') +
        ') ORDER BY revision DESC',
      c.uid,
      ...missing.map((d) => 'morning:' + d),
    )
    for (const r of old) {
      const v = JSON.parse(r.body)
      if (!recorded.has(v.day)) recorded.set(v.day, v)
    }
  }
  return rows.map((row) => {
    const x = JSON.parse(row.body)
    const reading = recorded
      .get(x.until)
      ?.readings.find(
        (r) =>
          r.resource === x.resource &&
          r.name === x.inventory &&
          r.source === x.source &&
          r.unit === 'L',
      )
    return {
      resource: x.resource,
      day: x.day,
      until: x.until,
      name: x.name,
      forecast: x.closing,
      actual: reading?.amount ?? null,
      incoming: !!reading?.received,
      heat: x.input.scenario.heat,
      short: x.short,
    }
  })
}
