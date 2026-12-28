import { today, type Row } from './common.ts'
import { farmDay, currencies } from './farm.ts'
import {
  sample,
  simulate,
  defaults,
  valid,
  parseScenario,
  summary,
  outlook,
  keys,
} from './models.ts'
import { planRead } from './plans.ts'
import { coverage } from './coverage.ts'
import type { Actions as C } from './one.ts'
import type { Tool } from './provider.ts'
export const advancedActions = [
  'setPreferences',
  'forgetPreferences',
  'recordStock',
  'saveScenario',
  'removeScenario',
  'seedOutlook',
]
export const prefQuery =
  'SELECT vet_cap,supply_cap,watch FROM one_preferences WHERE owner=? AND actor=?'
const stockQuery = 'SELECT * FROM feed_counts WHERE owner=? ORDER BY revision DESC'
export async function advancedData(
  c: Pick<C, 'uid' | 'actor' | 'all' | 'first' | 'scope'>,
  day: string,
) {
  const [prefs, stock, saves] = await Promise.all([
    c.first(prefQuery, c.uid, c.actor),
    c.all(stockQuery + ' LIMIT 6', c.uid),
    c.all(
      'SELECT id,title,body FROM twin_plans WHERE owner=? AND actor=? ORDER BY rowid DESC LIMIT 8',
      c.uid,
      c.actor,
    ),
  ])
  return {
    prefs: prefs || null,
    feed: stock[0] || (c.scope ? sample(day) : null),
    stockHistory: stock,
    saves: saves.map((x) => ({ ...x, body: JSON.parse(x.body) })),
  }
}
async function feedNow(c: C) {
  return (
    (await c.first(stockQuery + ' LIMIT 1', c.uid)) ||
    (c.scope ? sample(farmDay(c.me.profile.zone)) : null)
  )
}
export function seedHistory(
  { uid, q, add, id }: Pick<C, 'uid' | 'q' | 'add' | 'id'>,
  roster: Row[],
) {
  for (let w = 1; w <= 8; w++)
    for (let j = 0; j < (w % 3 ? 1 : 2); j++) {
      const a = roster.find((x) => x.tag === 'COW-' + String(8 + w + j).padStart(3, '0'))
      if (a)
        add(
          q(
            "INSERT INTO records(id,animal,author,kind,day,description,notes) VALUES(?,?,?,'Observation',?,?,?)",
            id(),
            a.id,
            uid,
            today(-w * 7 - 2 - j),
            j ? 'Left part of the afternoon feed.' : 'Some hay remained after feeding.',
            JSON.stringify({ category: 'Appetite', sample: true, v8: true }),
          ),
        )
    }
}
export async function preferences(c: C, p: Row) {
  const check: C['check'] = c.check
  function amount(v: any) {
    if (v == null || v === '') return null
    check(/^\d{1,6}(\.\d{1,2})?$/.test(String(v)) && Number(v) > 0, 'Use a positive USD budget.')
    return Math.round(Number(v) * 100)
  }
  const vet = amount(p.vet),
    supply = amount(p.supply),
    watch = p.watch || null
  if (watch)
    check(
      await c.first('SELECT 1 FROM animals WHERE owner=? AND id=?', c.uid, watch),
      'Choose a current animal.',
    )
  check(vet || supply || watch, 'Set a preference or use Forget all.')
  c.add(
    c.q(
      'INSERT INTO one_preferences(owner,actor,vet_cap,supply_cap,watch) VALUES(?,?,?,?,?) ON CONFLICT(owner,actor) DO UPDATE SET vet_cap=excluded.vet_cap,supply_cap=excluded.supply_cap,watch=excluded.watch',
      c.uid,
      c.actor,
      vet,
      supply,
      watch,
    ),
    c.event('One preferences saved', c.actor),
  )
}
export async function advancedAction(c: C, p: Row, action: string) {
  const {
    uid,
    actor,
    scope,
    role,
    access,
    add,
    first,
    all,
    q,
    commit,
    number,
    id,
    event,
    required,
  } = c
  const check: C['check'] = c.check
  check(role === 'farmer' && access !== 'Worker')
  const day = farmDay(c.me.profile.zone)
  if (action === 'seedOutlook') {
    check(scope === uid && access === 'Owner')
    check(
      !(await first(
        "SELECT 1 FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND json_extract(r.notes,'$.v8')=1",
        uid,
      )),
      'History already loaded.',
    )
    seedHistory(c, await all('SELECT id,tag FROM animals WHERE owner=?', uid))
    return commit()
  }
  if (action === 'forgetPreferences') {
    add(
      q('DELETE FROM one_preferences WHERE owner=? AND actor=?', uid, actor),
      q(
        "DELETE FROM action_drafts WHERE owner=? AND actor=? AND intent='remember_settings'",
        uid,
        actor,
      ),
      q('DELETE FROM one_turns WHERE owner=? AND actor=?', uid, actor),
      event('One preferences cleared', actor),
    )
    return commit()
  }
  if (action === 'setPreferences') {
    check(p.consent === true)
    await preferences(c, p)
    return commit()
  }
  if (action === 'removeScenario') {
    add(q('DELETE FROM twin_plans WHERE id=? AND owner=? AND actor=?', required(p.id), uid, actor))
    return commit()
  }
  const heads = (await first('SELECT count(*) n FROM animals WHERE owner=?', uid))!.n
  check(heads > 0, 'Add an animal first.')
  const existing = await feedNow(c)
  check(
    number(p.revision, 1e9) === (existing?.revision || 0),
    'Inventory changed. Refresh and review the latest count.',
  )
  if (action === 'recordStock') {
    check(access === 'Owner' && p.confirm === true)
    const product = required(p.product, 60),
      key = id(),
      revision = (existing?.revision || 0) + 1
    check(
      /^\d{1,5}(\.\d{1,2})?$/.test(String(p.price)) && Number(p.price) > 0,
      'Use a positive price per kg.',
    )
    add(
      q(
        'INSERT INTO feed_counts(id,owner,actor,revision,day,product,stock,daily,lead,buffer,cost,currency,heads) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
        key,
        uid,
        actor,
        revision,
        day,
        product,
        number(p.stock, 10000000),
        number(p.daily, 100000, 1),
        number(p.lead, 90),
        number(p.buffer, 60),
        Math.round(Number(p.price) * 100),
        c.one(p.currency, currencies),
        heads,
      ),
      event('Stock count recorded', key),
    )
    return commit()
  }
  check(
    existing && action === 'saveScenario' && valid(p.scenario, heads),
    'Check the inventory and scenario.',
  )
  const scenario = { ...defaults }
  for (const k of keys) scenario[k] = p.scenario[k]
  const sim = simulate(existing, heads, day, scenario)
  check(
    (await first('SELECT count(*) n FROM twin_plans WHERE owner=? AND actor=?', uid, actor))!.n < 8,
    'Remove one of the eight saved plans first.',
  )
  add(
    q(
      'INSERT INTO twin_plans(id,owner,actor,title,body) VALUES(?,?,?,?,?)',
      id(),
      uid,
      actor,
      required(p.title, 55),
      JSON.stringify({
        scenario,
        day,
        heads,
        product: existing.product,
        currency: existing.currency,
        revision: existing.revision,
        cost: sim.cost,
        unserved: sim.unserved,
        cover: sim.cover,
      }),
    ),
  )
  return commit()
}
export async function roundTasks(c: C, herd: Row[]) {
  const day = farmDay(c.me.profile.zone)
  const [work, feed] = await Promise.all([coverage(c, herd, false), feedNow(c)])
  const entries: Row[] = work.members
    .slice(0, 10)
    .map((m) => ({
      animal: m.id,
      title: 'Check ' + m.name + ' · ' + m.tag + ' · Weekly review',
      due: day,
    }))
  const sim = feed && herd.length ? simulate(feed, herd.length, day) : null
  if (sim && sim.safe <= 7) {
    const title = 'Review supply · ' + feed!.product
    if (
      !(await c.first(
        'SELECT 1 FROM farm_tasks WHERE owner=? AND title=? AND done IS NULL',
        c.uid,
        title,
      ))
    )
      entries.push({ animal: null, title, due: sim.safe <= 0 ? day : sim.orderDay })
  }
  return { work, feed, sim, entries, day, revision: feed?.revision || 0 }
}
export function samePlan(r: Row, b: Row) {
  return (
    r.entries.length &&
    r.day === b.day &&
    r.revision === b.revision &&
    JSON.stringify(r.entries) === JSON.stringify(b.entries)
  )
}
export async function applyRound(c: C, b: Row, key: string) {
  const check: C['check'] = c.check
  const herd = await c.all('SELECT id,name,tag,herd FROM animals WHERE owner=? ORDER BY tag', c.uid)
  const now = await roundTasks(c, herd)
  check(samePlan(now, b), 'The schedule or stock changed. Rebuild the plan.')
  c.add(
    c.q(
      'INSERT INTO one_rounds(id,owner,actor,day,summary) VALUES(?,?,?,?,?)',
      key,
      c.uid,
      c.actor,
      b.day,
      JSON.stringify(b.entries),
    ),
  )
  for (const item of now.entries) {
    const task = c.id()
    c.add(
      c.q(
        'INSERT INTO farm_tasks(id,owner,animal,title,due) VALUES(?,?,?,?,?)',
        task,
        c.uid,
        item.animal,
        item.title,
        item.due,
      ),
      c.event('Round reminder created', task),
    )
  }
}
export const isRound =
  /\b(?:plan (?:my |the )?(?:day|rounds?|farm work)|action plan|plan for today|run my farm|coordinate (?:my |the )?rounds?)\b|خطة اليوم|خطط ليومي/i
export const isTwin =
  /\b(?:digital twin|stockout|run out|stock lasts?|feed last|inventory|reorder|stock levels?|feed supply|feed stock|more (?:animals|sheep|cows|cattle)|delivery (?:is )?(?:delayed|late|\d+ days late)|simulate)\b|التوأم|المخزون|ينفد/i
export const followTwin =
  /^(?:and |what (?:if|about)|how about|instead|with |now |make it|on time|ماذا لو|ماذا عن)/i
const isForecast =
  /\b(?:herd forecast|predict(?:ive)? (?:the )?(?:herd|changes|observations|trends)|early warnings?|unusual|anomalies|outliers?|forecast (?:my |the )?(?:herd|observations|appetite|trends)|who else is eating less)\b|توقعات القطيع|غير عادي/i
export async function advancedRead(
  c: C,
  herd: Row[],
  a: Row | null,
  s: string,
  ar: boolean,
  prior: Row,
  plan: Tool[],
  prefs: Row | null,
): Promise<Row | undefined> {
  const t = (e: string, b: string) => (ar ? b : e)
  const follow =
    prior.topic === 'twin' &&
    followTwin.test(s) &&
    /delay|late|delivery|kg|days|%|٪|animals|on time|cattle|cows|أيام|كغ|instead|التوريد/i.test(s)
  const round = isRound.test(s) || plan.includes('plan_round')
  const forecast = isForecast.test(s) || plan.includes('forecast_herd')
  const twin = isTwin.test(s) || follow || plan.includes('simulate_farm')
  const watch = herd.find((x) => x.id === prefs?.watch)
  if (
    !round &&
    !forecast &&
    !twin &&
    /my (?:watched|pinned|saved) animal|حيواني المحفوظ/i.test(s)
  ) {
    if (!watch)
      return {
        answer: t('Choose an animal in One memory first.', 'اختر حيواناً في الذاكرة أولاً.'),
        intent: 'investigate_animal',
        link: 'herd',
      }
    return {
      ...(await planRead(
        c,
        herd,
        watch,
        [watch],
        'Review ' + watch.tag,
        'investigate_animal',
        [],
        {},
        ar,
      )),
      animal: watch.id,
    }
  }
  if (!round && !forecast && !twin) return
  const day = farmDay(c.me.profile.zone)
  if (twin && !round) {
    const f = await feedNow(c)
    if (!f || !herd.length)
      return {
        intent: 'simulate_farm',
        link: 'twin',
        answer: t('Add your herd and a feed count to start.', 'أدخل القطيع وكمية العلف أولاً.'),
      }
    const scenario = parseScenario(s, follow ? prior.scenario : undefined)
    if (!valid(scenario, herd.length))
      return {
        intent: 'simulate_farm',
        link: 'twin',
        answer: t('Check inputs. Try 7–90 days and at least one animal.', 'تحقق من القيم.'),
      }
    const sim = simulate(f, herd.length, day, scenario)
    const base = simulate(
      f,
      herd.length,
      day,
      follow && valid(prior.scenario, herd.length)
        ? { ...prior.scenario, horizon: scenario.horizon }
        : { ...defaults, horizon: scenario.horizon },
    )
    const difference = Math.round((base.unserved - sim.unserved) * 100) / 100
    const delta = difference
      ? (difference > 0
          ? t('Shortage reduced by ', 'انخفض العجز بمقدار ')
          : t('Shortage increased by ', 'زاد العجز بمقدار ')) +
        Math.abs(difference) +
        ' kg ' +
        (follow
          ? t('vs. the previous scenario.', 'مقارنة بالمحاكاة السابقة.')
          : t('vs. no delivery at current usage.', 'مقارنة بعدم التوريد مع الاستهلاك الحالي.'))
      : ''
    return {
      answer: [summary(f, sim, ar), delta].filter(Boolean).join('\n'),
      link: 'twin',
      intent: 'simulate_farm',
      topic: 'twin',
      focus: { scenario },
      twin: { sim, scenario, feed: f },
      steps: [t('Stock', 'المخزون'), t('Demand', 'الاستهلاك'), t('Delivery', 'التوريد')],
    }
  }
  const notes = await c.all(
    "SELECT r.id,r.animal,r.kind,r.day,r.notes,r.description FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.kind='Observation' AND r.day BETWEEN ? AND ? AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction')",
    c.uid,
    today(-62),
    today(),
  )
  const signals = outlook(
    herd,
    notes.map((n) => ({ ...n, notes: JSON.parse(n.notes) })),
  )
  const signal = signals.find(
    (x) =>
      (!a || (x.herd === a.herd && x.species === a.species)) &&
      (!/appetite|eating less/i.test(s) || x.category === 'Appetite'),
  )
  const members = signal?.peers || []
  if (!round)
    return {
      answer: signal
        ? signal.herd + ' · ' + signal.category + '\n' + members.map((p: Row) => p.name).join(', ')
        : t('No matching observation history.', 'لا توجد ملاحظات مطابقة.'),
      prediction: signal,
      members,
      focus: { group: members.map((x: Row) => x.id), category: signal?.category },
      link: 'forecast',
      topic: 'case',
      intent: 'forecast_herd',
    }
  const r = await roundTasks(c, herd)
  const focus =
    a ||
    watch ||
    herd.find((h) => h.id === r.work.members[0]?.id) ||
    herd.find((h) => h.id === members[0]?.id) ||
    herd.find((h) => h.status === 'Needs attention')
  const prompt =
    (focus ? 'Investigate and ' : '') +
    'find the earliest vet and compare feed quotes' +
    (r.sim?.firstGap ? ' by ' + r.sim.firstGap : '')
  const linked = await planRead(
    c,
    herd,
    focus || null,
    focus ? [focus] : [],
    prompt,
    'find_vet',
    [],
    {},
    ar,
    prefs,
  )
  const prediction = focus
    ? signals.find((x) => x.herd === focus.herd && x.species === focus.species)
    : signal
  const reason = a
    ? t('Selected', 'الحيوان المختار')
    : watch
      ? t('From One memory', 'من الذاكرة')
      : t('From this week’s records', 'من سجلات الأسبوع')
  const answer = [
    focus ? reason + ' · ' + focus.name + ' · ' + focus.tag : '',
    r.entries.length + t(' reminders ready for review.', ' تذكيرات للمراجعة.'),
    linked?.answer,
  ]
    .filter(Boolean)
    .join('\n')
  const schedule = { entries: r.entries, day, revision: r.revision }
  return {
    ...linked,
    answer,
    round: { ...schedule, pending: r.work.coverage.pending },
    intent: 'plan_round',
    topic: 'round',
    prediction,
    twin: r.sim ? { sim: r.sim, scenario: defaults, feed: r.feed } : null,
    steps: [
      t('Herd', 'القطيع'),
      t('Gaps', 'المتابعة'),
      t('Visits', 'المواعيد'),
      t('Stock', 'المخزون'),
      t('Quotes', 'العروض'),
    ],
    animal: focus?.id,
    focus: { ...linked?.focus, round: schedule },
  }
}
