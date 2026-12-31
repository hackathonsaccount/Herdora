import { type Row, today } from './common.ts'
import { categories } from './intelligence.ts'
import { money } from './farm.ts'
const date = (d: string, n: number) =>
  Math.abs(n) > 36500 ? '' : new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10)
const median = (x: number[]) => {
  const a = x.slice().sort((a, b) => a - b)
  return (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2
}
const next = (x: number[]) => {
  const w = x.map((_, i) => 0.72 ** (x.length - 1 - i))
  return x.reduce((s, n, i) => s + n * w[i], 0) / w.reduce((s, n) => s + n, 0)
}
// Walk-forward evaluation: select using only errors known before that observation.
export function adaptive(sequence: number[]) {
  const methods = [
    next,
    (xs: number[]) => median(xs.slice(-4)),
    (xs: number[]) => xs[xs.length - 1],
  ]
  const scores = [0, 0, 0],
    errors: number[] = []
  const choose = () => (errors.length < 3 ? 0 : scores.indexOf(Math.min(...scores)))
  for (let i = 4; i < sequence.length; i++) {
    const past = sequence.slice(0, i)
    const misses = methods.map((fn) => Math.abs(fn(past) - sequence[i]))
    errors.push(misses[choose()])
    misses.forEach((v, j) => (scores[j] += v))
  }
  const method = choose()
  return {
    method: ['weighted', 'median', 'last'][method],
    prediction: methods[method](sequence),
    errors,
    previousError: errors.length ? Math.round((10 * scores[2]) / errors.length) / 10 : null,
  }
}
const round = (n: number) => Math.round(n * 10) / 10
export function outlook(animals: Row[], records: Row[], now = today()) {
  const roster = new Map(animals.map((a) => [a.id, a]))
  const corrected = new Set(
    records.filter((n) => n.kind === 'Correction').map((n) => n.notes?.original),
  )
  const groups = new Map<
    string,
    { herd: string; species: string; logged: Set<number>; buckets: Map<string, Map<string, Row>[]> }
  >()
  for (const r of records) {
    const a = roster.get(r.animal),
      d = Math.floor((Date.parse(now) - Date.parse(r.day)) / 86400000)
    if (
      !a ||
      !Number.isFinite(d) ||
      d < 0 ||
      d >= 63 ||
      r.kind !== 'Observation' ||
      r.notes?.closes ||
      corrected.has(r.id)
    )
      continue
    const { herd, species } = a,
      key = JSON.stringify([herd, species]),
      i = 8 - Math.floor(d / 7)
    if (!groups.has(key)) groups.set(key, { herd, species, logged: new Set(), buckets: new Map() })
    const g = groups.get(key)!,
      cat = r.notes?.category
    g.logged.add(i)
    if (!categories.slice(0, -1).includes(cat)) continue
    if (!g.buckets.has(cat))
      g.buckets.set(
        cat,
        Array.from({ length: 9 }, () => new Map()),
      )
    const set = g.buckets.get(cat)![i]
    if (!set.has(a.id) || set.get(a.id)!.day < r.day)
      set.set(a.id, {
        id: a.id,
        name: a.name,
        tag: a.tag,
        day: r.day,
        description: r.description?.slice(0, 180),
      })
  }
  const out: Row[] = []
  for (const g of groups.values())
    for (const [category, weeks] of g.buckets) {
      const counts = weeks.map((v, i) => (g.logged.has(i) ? v.size : null))
      const history = counts.slice(0, 8).filter((n): n is number => n !== null)
      const current = counts[8],
        ready = history.length >= 4 && counts[7] !== null && current !== null
      const center = history.length ? median(history) : 0,
        threshold = ready
          ? Math.ceil(center + Math.max(2, 2 * median(history.map((x) => Math.abs(x - center)))))
          : null
      const seq = counts.filter((n): n is number => n != null),
        fit = ready ? adaptive(seq) : null,
        errors = fit?.errors || []
      out.push({
        herd: g.herd,
        species: g.species,
        category,
        counts,
        current,
        center,
        threshold,
        flagged: ready && current! >= threshold!,
        estimate: fit ? round(fit.prediction) : null,
        method: fit?.method || null,
        previousError: fit?.previousError ?? null,
        checks: errors.length,
        error: errors.length ? round(errors.reduce((x, y) => x + y) / errors.length) : null,
        peers: [...weeks[8].values()].slice(0, 12),
        now,
      })
    }
  return out.sort(
    (a, b) =>
      Number(b.flagged) - Number(a.flagged) ||
      Number(b.estimate !== null) - Number(a.estimate !== null) ||
      (b.current || 0) - (a.current || 0),
  )
}
export const defaults = { delay: 0, extra: 0, demand: 0, price: 0, delivery: 0, horizon: 30 }
export type Scenario = typeof defaults
export const limits: Record<keyof Scenario, [number, number]> = {
  delay: [0, 90],
  extra: [-99999, 99999],
  demand: [-90, 500],
  price: [-90, 500],
  delivery: [0, 10000000],
  horizon: [7, 90],
}
export const keys = Object.keys(defaults) as (keyof Scenario)[]
export function valid(p: any, n: number) {
  return (
    p &&
    keys.every((k) => Number.isSafeInteger(p[k]) && p[k] >= limits[k][0] && p[k] <= limits[k][1]) &&
    n + p.extra > 0
  )
}
export function sample(day: string) {
  return {
    day,
    stock: 2880,
    daily: 240,
    lead: 5,
    buffer: 3,
    product: 'Pasture hay',
    heads: 73,
    cost: 75,
    currency: 'USD',
    revision: 0,
    sample: true,
  }
}
export function simulate(f: Row, heads: number, day: string, p: Scenario = defaults) {
  const age = Math.max(0, Math.round((Date.parse(day) - Date.parse(f.day)) / 86400000))
  const stock = Math.max(0, f.stock - age * f.daily),
    daily = Math.max(
      0.01,
      Math.round(((f.daily * (heads + p.extra)) / f.heads) * (100 + p.demand)) / 100,
    )
  const cover = Math.floor(stock / daily + 1e-9),
    lead = f.lead + p.delay,
    safe = cover - lead - f.buffer
  const shortage = Math.max(0, Math.ceil(lead * daily - stock - 1e-8))
  const cost = Math.round(daily * p.horizon * f.cost * (1 + p.price / 100))
  const need = Math.max(
    0,
    Math.ceil((p.horizon + f.buffer) * daily - stock - (lead < p.horizon ? p.delivery : 0) - 1e-8),
  )
  const points = [{ day, kg: stock, gap: 0 }]
  let level = stock,
    unserved = 0,
    firstGap = ''
  for (let i = 0; i < p.horizon; i++) {
    if (i === lead) level += p.delivery
    const gap = Math.round(Math.max(0, daily - level) * 100) / 100
    if (gap && !firstGap) firstGap = date(day, i)
    unserved += gap
    level = Math.round(Math.max(0, level - daily) * 100) / 100
    points.push({ day: date(day, i + 1), kg: level, gap })
  }
  return {
    stock,
    heads: heads + p.extra,
    daily,
    lead,
    cover,
    safe,
    orderDay: date(day, safe),
    shortage,
    cost,
    need,
    needCost: Math.round(need * f.cost * (1 + p.price / 100)),
    days: p.horizon,
    arrival: date(day, lead),
    firstGap,
    unserved: Math.round(unserved * 100) / 100,
    points,
    end: level,
  }
}
export function parseScenario(s: string, prior?: Scenario) {
  s = s.replace(/(\d)[,٬](?=\d{3}(?:\D|$))/g, '$1').replace(/(\d+)-day\b/gi, '$1 day')
  const x = { ...defaults, ...prior }
  const n = (re: RegExp) => {
    let m = s.match(re)
    return m ? Number(m[1]) : undefined
  }
  x.delay =
    n(/(?:late|delay(?:ed)?|تأخير|تأخر)(?: by| لمدة| التوريد)?\s*(\d+)\s*(?:days?|أيام|ايام)/i) ??
    n(/(\d+)[ -]*(?:days?|أيام)\s*(?:late|delay|behind|متأخر)/i) ??
    x.delay
  const extra =
    n(
      /(\d+)\s*(?:more|extra|fewer|additional|less)\s*(?:cattle|cows?|sheep|animals?|heads?|goats?)/i,
    ) ??
    n(/(?:add|remove|إضافة|أضف)\s*(\d+)\s*(?:cattle|cows?|sheep|animals?|heads?|goats?|حيوان)/i)
  if (extra != null)
    x.extra = extra * (/fewer|remove|less (?:cattle|cows|animals)/i.test(s) ? -1 : 1)
  x.horizon = n(/(?:for|over|next|لمدة)\s*(\d+)\s*(?:days?|أيام|ايام)/i) ?? x.horizon
  x.delivery = n(/(\d+)\s*(?:kg|kilos?|كغ)/i) ?? x.delivery
  for (const m of s.matchAll(/(-?\d+)\s*[%٪]/g)) {
    const part =
      s
        .slice(0, m.index)
        .split(/,| and | مع /)
        .at(-1) || ''
    x[/usage|demand|consumption|intake|استهلاك/i.test(part) ? 'demand' : 'price'] =
      Math.abs(+m[1]) *
      (/fall|down|drop|cheaper|lower|decrease|انخفاض|انخفض/i.test(part) || +m[1] < 0 ? -1 : 1)
  }
  if (/on time|no delay|دون تأخير/i.test(s)) x.delay = 0
  if (/no delivery|without delivery/i.test(s)) x.delivery = 0
  return x
}
export function summary(f: Row, r: Row, ar: boolean) {
  const t = (en: string, a: string) => (ar ? a : en)
  return [
    f.product + ' · ' + r.heads + t(' animals', ' حيوان') + ' · ' + r.days + t(' days', ' يوم'),
    t('Estimated on hand', 'المخزون المقدّر') +
      ' · ' +
      r.stock +
      ' kg · ' +
      r.cover +
      t(' full days', ' أيام كاملة'),
    r.safe < 0
      ? t('Review supply now', 'راجع المخزون الآن')
      : t('Order by ', 'اطلب بحلول ') + (r.orderDay || '100y+'),
    r.firstGap
      ? t('First shortage ', 'أول عجز ') +
        r.firstGap +
        ' · ' +
        r.unserved +
        t(' kg unmet', ' كغ عجز')
      : t('Covered through this period', 'المخزون يكفي الفترة'),
    r.shortage
      ? t('To bridge the wait, source ', 'لتغطية التأخير يلزم ') +
        r.shortage +
        t(' kg before ', ' كغ قبل ') +
        r.arrival
      : '',
    t('Usage value', 'قيمة الاستهلاك') + ' · ' + money(r.cost, f.currency),
    t('Additional supply with reserve', 'الكمية الإضافية مع الاحتياطي') +
      ' · ' +
      r.need +
      ' kg · ' +
      money(r.needCost, f.currency),
  ]
    .filter(Boolean)
    .join('\n')
}
