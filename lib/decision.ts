import { deliveryWindow, farmFit } from './rescue.ts'
import type { Row } from './common.ts'
import { moveDay } from './resources.ts'
import { type Check } from './daily.ts'
import { calculate, fmt, presets, r2, validScenario, type Snapshot } from './whole.ts'
import { readScenario } from './scenario.ts'
import { assess, tryDelivery } from './learning.ts'

export const startPlan =
  /(?:can (?:our|the|my) tank|will we run out of water|will the water last|how much (?:extra )?water (?:will|do) (?:i|we) need|water (?:plan|options|strateg|budget)|compare .*water|plan (?:my )?water|how (?:long|far) will .*water|cheapest .*water|do (?:i|we) have enough water|will (?:my |the )?(?:water|tank) last|water .*last (?:a|the|this) week|how much water (?:should|do) (?:i|we) (?:order|buy)|خطة المياه|قارن خطط المياه)/i
export const continuePlan =
  /^(minimum|cheapest|what.s the min|what is the min|how much (?:would|should|does|will|do)|what.s the cheapest|what is the cheapest|how little|the (?:truck|tanker|pump|delivery)|truck |tanker |delivery |i (?:can|have|only)|under |في الموعد|ما أقل|cap it|spend at|up to |remove the |start over|what is the last|what is the latest|what's the last|what's the latest|on-time|why |and |what if |what happens if |what would |what needs |what has |can i |when |how soon|how late|how early|latest|last day|fix this|rescue|deadline|on time|compare costs|undo|go back|what changed|make it |budget|limit |no limit|restore|reset|same plan|متى|آخر موعد|لماذا|تراجع|how about |why\b|can we |what about |which is |protect |ignore reserve|gap only|keep |add |try |reset plan|show (?:the )?(?:risk|uncertainty|odds)|وماذا|وإذا|احم|أضف|بدون)/i
export function parsePlan(text: string, prior?: Row) {
  const q = text.toLowerCase().replace(/[٠-٩]/g, (n) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
    .replace(/\b(?:on[- ]time|back on schedule)\b/g,'on time')
    .replace(/\b(?:get away with|i have|allow|i can afford|no higher than|keep it under)\s*(?=\$|\d)/g,'budget ')
    .replace(/\b(?:min(?:imum)?|smallest|lowest|least) budget\b/g,'minimum spend')
    .replace(/بدون حد للميزانية/g,'no limit')
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?=days?\b)/g,(_,word)=>String(['zero','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(word))+' ')
    .replace(/\b(?:cap (?:it )?at|costs? at most|up to|no more than|spend at most|maximum of|at most|can only spend|only have|limited to|with a limit of|make it|can spend)\s*(?=\$|\d)/g,'budget ')
    .replace(/\$(\d+(?:\.\d{1,2})?)\s+(?:budget|limit|cap)\b/g,'budget $1')
    .replace(/\b(?:is|are) delayed by (\d+) days?/g,'is $1 days late')
    .replace(/\b(?:delay of|delayed by) (\d+) days?/g,'$1 days late')
    .replace(/\bremove (?:the )?(?:budget|limit|cap)\b/g,'no limit')
    .replace(/\bignore (?:the )?reserve\b/g,'gap only')
    .replace(/([0-9])[.?!]$/,'$1')
  if(/\b(?:on time|no limit)\b.*\b(?:late|delay)\b/.test(q)&&/on time/.test(q))return null
  if(/\b(?:budget|cap|limit|fee)\s*(?:of|is)?\s*(?:\$|[a-z]{3})?\s*[-−]/.test(q))return null
  if((q.match(/(?:budget|under|limit|ميزانية)\s*(?:of|is)?\s*(?:\$|[a-z]{3} )?\d/g)||[]).length>1||(q.match(/\bfee\b|رسوم/g)||[]).length>1)return null
  if(/(?:[a-z]{3})\s*\d/.test(q)&&/\b(?:under|budget|limit|fee)\s*(?:of|is)?\s+(?!usd|aed|eur|gbp|cad|aud|sar|inr|pkr|kes|zar|egp|bdt|brl)[a-z]{3}\s+\d/.test(q))return null
  if (/\b(?:weeks?|months?|hours?|tomorrow|yesterday|tonight)\b/.test(q) && !/this week|the week/.test(q)) return null
  if(/(?:budget|limit|fee|cap)\s*(?:of|is)?\s*[-−]/.test(q)||/\b(?:no limit)\b.*\bbudget\s*\d/.test(q))return null
  if((q.match(/\d+\s*days?\b/g)||[]).length>1 || (q.match(/budget\b/g)||[]).length>1) return null
  if(/\b(?:no more than|up to|make it|at most|cap it at)\s*[-−]/.test(q))return null
  if((q.match(/\b(?:late|delayed|delay)\b/g)||[]).length>1)return null
  if(/\d/.test(q.replace(/\d+\s*(?:%|percent|٪|days?|يوم|أيام)/gi,'').replace(/(?:budget(?: of| is)?|under|limit(?: of| is)?|ميزانية|fee(?: of)?|رسوم)\s*(?:[a-z]{3} |\$)?\d+(?:\.\d{1,2})?/g,''))) return null
  const reset = /^reset$|reset plan|start over|routine|المعتاد/.test(q)
  const last = !reset ? prior : undefined
  if (
    /(?:no|without|avoid) (?:a )?(?:heatwave|drought|pump outage)|\b(?:litres?|gallons?|tanks? \d+)\b|[0-9]\s*(?:weeks?|months?|hours?)|[0-9]l\b/.test(
      q,
    )
  )
    return null
  const initial = /heatwave|heat wave|موجة حر/.test(q)
    ? presets.heat
    : /drought|جفاف/.test(q)
      ? presets.dry
      : last?.scenario || presets.normal
  const v = readScenario(q, { ...initial })
  if (!v) return null
  if (/pump (?:outage|fails|breaks)|تعطل المضخة/.test(q)) v.down = true
  if (/pump (?:fixed|works)|إصلاح المضخة/.test(q)) v.down = false
  const late = q.match(/\b(\d+)\s*(?:extra )?(?:days?|أيام|يومين|يوم)/)
  const budget = q.match(
    /(?:budget(?: of| is)?|under|limit(?: of| is)?|ميزانية)\s*(?:[a-z]{3} |\$)?(\d+(?:\.\d{1,2})?)(?![\d.,])/,
  )
  const fee = q.match(/(?:fee(?: of)?|رسوم)\s*(?:[a-z]{3} |\$)?(\d+(?:\.\d{1,2})?)(?![\d.,])/)
  if (/\b(?:late|delay)\b/.test(q) && /on time/.test(q)) return null
  if (
    (!late && /\blate\b|delay|متأخر|تأخير/.test(q) && !/how late/.test(q)) ||
    (!budget && /budget|under |ميزانية/.test(q)) ||
    (!fee && /fee\b|رسوم/.test(q))
  )
    return null
  if (late && (!/late|delay|extra|متأخر|تأخير/.test(q) || /\d[.,]\d+\s*days?|-\d/.test(q)))
    return null
  const next = {
    scenario: v,
    delay: /on time|في الموعد/.test(q) ? 0 : late ? Number(late[1]) : (last?.delay ?? 0),
    reserve: /gap only|skip reserve|بدون احتياطي/.test(q)
      ? false
      : /reserve|احتياط/.test(q)
        ? true
        : (last?.reserve ?? false),
    cap: /no limit/.test(q) ? null : budget ? Number(budget[1]) : (last?.cap ?? null),
    fee: fee ? Number(fee[1]) : (last?.fee ?? 0),
    source: last?.source || '',
  }
  return validRequest(next) ? next : null
}
export function validRequest(x: Row) {
  return (
    !!x &&
    Object.keys(x).length === 6 &&
    validScenario(x.scenario) &&
    !x.scenario.expansion &&
    !x.scenario.crop &&
    Number.isInteger(x.delay) &&
    x.delay >= 0 &&
    x.delay <= 30 &&
    typeof x.reserve === 'boolean' &&
    [x.fee, x.cap ?? 0].every((n) => Number.isFinite(n) && n >= 0 && n <= 1e8) &&
    x.cap !== undefined &&
    typeof x.source === 'string' &&
    x.source.length <= 128
  )
}

// Moving-block bootstrap. Residual pairs from adjacent dates stay together.
// Seeded for repeatable reports. Frequencies are conditional simulations, not guarantees.
export function uncertainty(
  flow: Row,
  history: Check[],
  day: string,
  name: string,
  current: boolean,
) {
  const a = assess(history, flow, day, name)
  const info = { fit: current && !flow.blocked && a.points.at(-1)?.day && a.points.at(-1)!.day >= moveDay(day,-3) ? farmFit(a.points) : null, n: a.points.length, skipped: a.skipped, mae: a.ready ? a.original : null }
  const blocks = a.points.slice(1).flatMap((p, i) => {
    const prev = a.points[i]
    if (p.day !== moveDay(prev.day, 1)) return []
    return [[prev.error / prev.demand, p.error / p.demand]]
  })
  if (
    !current ||
    flow.blocked ||
    a.points.length < 7 ||
    blocks.length < 4 ||
    a.points.at(-1)!.day < moveDay(day, -3)
  )
    return { ...info, band: null }
  let seed = 17327
  const pick = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return blocks[Math.floor((seed / 4294967296) * blocks.length)]
  }
  const paths = Array.from({ length: 512 }, () => {
    const deltas = [...pick(), ...pick(), ...pick(), ...pick()]
    let stock = flow.opening,
      gap = 0
    flow.daily.forEach((d: Row, i: number) => {
      const need = r2(Math.max(0, d.demand * (1 + deltas[i])))
      stock = r2(stock + d.incoming - need)
      if (stock < 0) {
        gap = r2(gap - stock)
        stock = 0
      }
    })
    return gap
  }).sort((x, y) => x - y)
  return {
    ...info,
    band: {
      p10: paths[51],
      p50: paths[255],
      p90: paths[460],
      out: paths.filter((x) => x > 0).length,
      total: paths.length,
    },
  }
}
export function comparePlans(s: Snapshot, x: Row, history: Check[]) {
  if (!validRequest(x)) return null
  const m = calculate(s, x.scenario)
  const flows = m.flows.filter((f) => f.unit === 'L')
  const f = x.source
    ? flows.find((f) => f.id === x.source)
    : flows.sort(
        (a, b) =>
          b.gap - a.gap ||
          a.available - a.reserve - (b.available - b.reserve) ||
          a.id.localeCompare(b.id),
      )[0]
  if (!f) return null
  const r = s.resources.find((r) => r.id === f.resource)!
  const item = s.items.find((i) => i.id === f.id)!
  const current = r.date === s.day && !r.loads.some((l) => l.date < s.day)
  const risk = uncertainty(f, history, s.day, r.name, current)
  const choices = [1, 0].flatMap((strategy) => {
    const model = strategy ? m : calculate(s, x.scenario, 0)
    const flow = model.flows.find((a) => a.id === f.id)!
    if (!strategy && flow.need === f.need) return []
    const lag = flow.lead + x.delay
    // The first deficit before arrival cannot be repaired by a later delivery.
    let stock = flow.opening,
      minimum = Infinity
    for (const d of flow.daily) {
      stock = r2(stock + d.incoming - d.demand + d.blocked)
      minimum = Math.min(minimum, stock)
    }
    const target = x.reserve ? flow.reserve : 0
    const litres = Math.ceil(Math.max(0, target - minimum))
    const trial = tryDelivery(flow, s.day, litres, lag)!
    const quote =
      litres === 0 ? 0 : item.price > 0 ? r2((litres * item.price) / 1000 + x.fee) : null
    const over = x.cap !== null && (quote === null || quote > x.cap)
    const possible =
      current && !flow.blocked && !trial.short && (!x.reserve || !trial.below) && !over
    return [
      {
        strategy,
        window: deliveryWindow(flow,s.day,litres,x.reserve,current,lag,quote,x.cap),
        litres,
        quote,
        over,
        possible,
        need: flow.need,
        remaining: trial.stock,
        short: trial.short,
        blocked: trial.blocked,
        below: trial.below,
        arrival: trial.arrival,
        operating: r2(model.operating + (litres ? x.fee : 0)),
        first: flow.firstSupply || flow.below || '',
        closing: flow.available,
      },
    ]
  })
  // First satisfy constraints, then compare total operating estimates. The water used
  // is already costed in the base model. Adding its purchase price again would double count.
  const winner = choices
    .filter((c) => c.possible)
    .sort((a, b) => a.operating - b.operating || a.litres - b.litres)[0]
  return {
    daily: f.daily.map((z: Row) => z.stock),
    day: s.day,
    until: moveDay(s.day, 7),
    currency: s.currency,
    source: f.id,
    name: f.name,
    resource: f.resource,
    inventory: r.name,
    revision: s.resourceRevision ?? 0,
    count: flows.length,
    opening: f.opening,
    need: f.need,
    short: f.supplyGap,
    blocked: f.blocked,
    reserve: f.reserve,
    current,
    lead: f.lead,
    closing: f.available,
    choices,
    recommended: winner?.strategy ?? null,
    risk,
    input: { ...x, source: f.id } as Row,
  }
}
export function explainPlan(plan: NonNullable<ReturnType<typeof comparePlans>>, ar = false) {
  const t = (e: string, a: string) => (ar ? a : e)
  const best = plan.choices.find((c) => c.strategy === plan.recommended)
  const first = !plan.current
    ? t('Recount stock and reconcile earlier deliveries first.', 'تحقق من المخزون والشحنات أولاً.')
    : plan.blocked
      ? t(
          'Check pump access first. A delivery cannot restore blocked flow.',
          'تحقق من المضخة أولاً. الشحنة لن تصلح المضخة.',
        )
      : !best
        ? t(
            'No option meets all your conditions. Compare the blocked checks below.',
            'لا يحقق أي بديل جميع الشروط.',
          )
        : (best.strategy
            ? t('Keep irrigation unchanged.', 'أبقِ الري كما هو.')
            : t(
                'Check whether 10% less irrigation is suitable.',
                'تحقق من إمكانية تقليل الري بنسبة ١٠٪.',
              )) +
          ' ' +
          (best.litres
            ? t('Test a delivery of ', 'جرّب شحنة ') +
              fmt(best.litres) +
              ' L ' +
              t('on ', 'في ') +
              best.arrival +
              '.'
            : t(
                'No additional water needed in this scenario.',
                'لا حاجة لمياه إضافية في المحاكاة.',
              ))
  return plan.name + ' · ' + first
}
export function economics13(
  seats: number,
  monthly: number,
  ai: number,
  map: number,
  fixed: number,
  variable: number,
  fees: number,
  refunds: number,
) {
  if (
    ![seats, monthly, ai, map, fixed, variable, fees, refunds].every(
      (n) => Number.isFinite(n) && n >= 0 && n <= 1e7,
    ) ||
    !Number.isInteger(seats) ||
    fees + refunds > 100
  )
    return null
  const margin = monthly * (1 - (fees + refunds) / 100) - ai - map - variable
  return {
    per: r2(margin),
    net: r2(margin * seats - fixed),
    volume: r2(seats * monthly),
    breakEven: margin > 0 ? Math.ceil(fixed / margin) : null,
  }
}
