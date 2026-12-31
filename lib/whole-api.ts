import { recordPrediction } from './decision-api.ts'
import { readScenario } from './scenario.ts'
import { dailyAction } from './daily-api.ts'
import { selected, areas } from './insights.ts'
import { budget, atlasData, rankEvidence } from './v11-api.ts'
import type { Actions } from './one.ts'
import { coverage } from './coverage.ts'
import { resourceData } from './resource-api.ts'
import { farmDay } from './farm.ts'
import { today, type Row } from './common.ts'
import {
  calculate,
  radar,
  suggestions,
  validScenario,
  presets,
  finance,
  descriptor,
  catalog,
  demoItems,
  fmt,
  type Snapshot,
} from './whole.ts'
import { freeHealth, interpret } from './gateway.ts'
import { decodeDocument } from './documents.ts'
type Read = Pick<Actions, 'uid' | 'scope' | 'me' | 'first' | 'all'>
export async function whole(c: Read, data?: Row): Promise<Snapshot> {
  const day = farmDay(c.me.profile.zone || 'UTC')
  const items: Row[] = (
    await c.all(
      "SELECT i.* FROM farm_items i JOIN (SELECT owner,id,max(revision) revision FROM farm_items WHERE owner=? AND kind NOT IN ('morning','outlook') GROUP BY owner,id) j ON i.id=j.id AND i.owner=j.owner AND i.revision=j.revision ORDER BY i.rowid DESC",
      c.uid,
    )
  ).map((i) => ({ ...JSON.parse(i.body), id: i.id, kind: i.kind, revision: i.revision }))
  if (c.scope) items.push(...demoItems(day).filter((x) => !items.some((y) => x.id === y.id)))
  const animals =
    data?.animals ||
    (await c.all('SELECT id,name,tag,species,herd FROM animals WHERE owner=?', c.uid))
  const tasks = data?.tasks || (await c.all('SELECT * FROM farm_tasks WHERE owner=?', c.uid))
  const cash =
    data?.cash ||
    (await c.all('SELECT * FROM cashbook WHERE owner=? ORDER BY day DESC,rowid DESC', c.uid))
  const inventory = data?.resources || (await resourceData(c, day))
  const gaps = (await coverage(c as Actions, animals, false)).members
  return {
    items,
    animals,
    tasks,
    cash,
    resources: inventory.rows,
    resourceRevision: inventory.revision,
    gaps,
    day,
    currency: c.me.profile.currency || 'USD',
    demo: !!c.scope,
  }
}
async function limit(c: Actions) {
  return budget(c, 'ai')
}
async function explain(
  c: Actions,
  s: Snapshot,
  v: Row,
  strategy: number,
  digest?: (value: string) => Promise<string>,
  regional = false,
) {
  const f = calculate(s, v, strategy)
  const choices = [...new Set<string>(radar(s, v, strategy).map((x) => x.type))]
  if (!choices.length) return { status: 'no_alerts', focus: [] }
  const summary: Row = {
    blockedLitres: f.flows.filter((x) => x.unit === 'L').reduce((n, x) => n + x.blocked, 0),
    supplyGapLitres: f.flows.filter((x) => x.unit === 'L').reduce((n, x) => n + x.supplyGap, 0),
    waterLitres: f.water,
    unmetLitres: f.short,
    feedKg: f.feedKg,
    unmetKg: f.feedGap,
    modelledCost: f.operating,
    unconfirmedInputs: f.missing.length,
    hours: f.work,
    capacity: f.capacity,
    scenario: v,
  }
  if (regional) {
    const extra = await atlasData(c, c.me.profile, s.day)
    const site = selected(extra.atlas)
    summary.farmGoal = extra.atlas.goal
    summary.regionalFocus = site ? areas[site.region][5] : 'unknown'
    summary.forecastHighC = extra.weather?.max
  }
  if (digest) return rankEvidence(c, digest, s.day, choices, summary)
  if (!(await limit(c))) return { status: 'daily_limit', focus: [] }
  return interpret(c.env, summary, choices)
}
export async function wholeAction(c: Actions, p: Row, digest: (s: string) => Promise<string>) {
  const check: Actions['check'] = c.check
  check(
    c.role === 'farmer' && c.access === 'Owner' && p.confirm === true,
    'Only the farm owner can confirm this change.',
  )
  if (p.action === 'farmHealth') {
    check(!c.scope, 'Use your own farm to test connectivity.')
    return c.json((await limit(c)) ? await freeHealth(c.env, true) : { status: 'daily_limit' })
  }
  const s = await whole(c)
  if(p.action==='trackOutlook')return recordPrediction(c,p,s)
  function write(k: string, v: Row, id = c.id(), revision = 1) {
    c.add(
      c.q(
        'INSERT INTO farm_items(owner,id,revision,kind,body,author) VALUES(?,?,?,?,?,?)',
        c.uid,
        id,
        revision,
        k,
        JSON.stringify(v),
        c.actor,
      ),
      c.event('Farm entry confirmed', id),
    )
    return id
  }
  if (['setupStock', 'morningCheck', 'finishWork'].includes(p.action))
    return dailyAction(c, p, s, write)
  if (p.action === 'farmItem') {
    const k = p.kind
    check(typeof k === 'string' && Object.hasOwn(catalog, k) && p.entry)
    const old = s.items.find((i) => i.id === p.id)
    check(
      p.id ? old && old.kind === k && p.revision === old.revision : !p.revision,
      'This record changed. Refresh and review it again.',
    )
    const v: Row = {}
    for (const [key, spec] of Object.entries(catalog[k][1])) {
      const { mode, options } = descriptor(spec),
        x = p.entry[key] ?? ''
      if (mode === '@') v[key] = c.date(x)
      else if (mode === '!') v[key] = c.one(x, options.split(','))
      else if (mode === '#' || mode === '~') {
        const n = Number(x)
        check(
          (typeof x === 'number' || (typeof x === 'string' && x.trim())) &&
            Number.isFinite(n) &&
            n >= (mode === '~' ? -80 : 0) &&
            n <= (mode === '~' ? 80 : 100000000) &&
            (!['interval', 'newHeads'].includes(key) || Number.isInteger(n)) &&
            (!['acres', 'interval', 'quantity'].includes(key) || n > 0) &&
            (!(key === 'capacity') || n <= 24),
          'Check quantities, intervals and units.',
        )
        v[key] = n
      } else if (mode === '%') {
        const optional =
          ['person', 'field', 'asset', 'before', 'group'].includes(key) &&
          !(key === 'field' && k === 'lot')
        check(
          (!x && optional) ||
            (options === 'herd'
              ? s.animals.some((a) => a.herd === x) && !!x
              : ['L', 'kg', 'any'].includes(options)
                ? s.resources.some((r) => r.id === x && (options === 'any' || options === r.unit))
                : s.items.some((i) => i.kind === options && i.id === x)),
          'Choose a matching record from this farm first.',
        )
        v[key] = x || ''
      } else v[key] = mode === '?' && !x ? '' : c.required(x, key === 'note' ? 650 : 90)
    }
    if (k === 'field') check(v.harvest >= v.planted, 'Harvest cannot precede planting.')
    if (['feeding', 'water', 'budget'].includes(k))
      check(
        !s.items.some(
          (x) => x.kind === k && x.id !== old?.id && (k === 'budget' || x.resource === v.resource),
        ),
        'Edit the existing budget or linked stock instead.',
      )
    if (k === 'work') {
      let dep = v.before
      const seen = new Set([old?.id])
      while (dep) {
        check(!seen.has(dep), 'Choose a different dependency.')
        seen.add(dep)
        const before = s.items.find((i) => i.id === dep)
        check(
          v.state !== 'Done' || before?.state === 'Done',
          'Complete dependent assignments first.',
        )
        dep = before?.before
      }
      if (v.state !== 'Done')
        check(
          !s.items.some((i) => i.before === old?.id && old && i.state === 'Done'),
          'Reopen the dependent assignment first.',
        )
    }
    if (old?.assignment) v.assignment = old.assignment
    if (old?.photo) v.photo = old.photo
    let key = ''
    if (p.image) {
      const file = decodeDocument(p.image)
      check(
        k === 'log' && file && file.mime.startsWith('image/'),
        'Choose a JPEG or PNG up to 1.2 MB.',
      )
      key = 'inspect/' + c.uid + '/' + c.id()
      await c.env.BUCKET.put(key, file.body)
      v.photo = { key, mime: file.mime }
    }
    try {
      return await c.commit({ id: write(k, v, old?.id, (old?.revision || 0) + 1) })
    } catch (e) {
      if (key) await c.env.BUCKET.delete(key)
      throw e
    }
  }
  const { scenario: v, strategy } = p
  check(validScenario(v) && [0, 1, 2].includes(strategy), 'Review the assumptions.')
  if (p.action === 'farmExplain')
    return c.commit(await explain(c, s, v, strategy, digest, p.regional === true))
  check(
    p.action === 'farmApprove' &&
      Array.isArray(p.keys) &&
      p.keys.length > 0 &&
      p.keys.length <= 12 &&
      new Set(p.keys).size === p.keys.length,
    'Select up to 12 actions.',
  )
  const options: Row[] = suggestions(s, v, strategy)
  for (const key of p.keys) {
    const a = options.find((i) => i.key === key)
    check(
      a && JSON.stringify(a) === JSON.stringify(p.preview?.[key]),
      'Evidence changed. Review the updated plan.',
    )
    const fingerprint = await digest(JSON.stringify([s.day, key]))
    check(
      !(await c.first(
        'SELECT actor FROM farm_approvals WHERE owner=? AND fingerprint=?',
        c.uid,
        fingerprint,
      )),
      'Already approved today. Check assignments and drafts.',
    )
    c.add(
      c.q(
        'INSERT INTO farm_approvals(owner,fingerprint,actor,body) VALUES(?,?,?,?)',
        c.uid,
        fingerprint,
        c.actor,
        JSON.stringify({ v, strategy, a }),
      ),
    )
    const note = 'Plan ' + s.day + ' · ' + a.evidence
    if (a.buy)
      write('purchase', {
        name: a.name,
        day: a.due,
        resource: a.resource,
        quantity: a.quantity,
        price: 0,
        state: 'Draft',
        supplier: '',
        note,
      })
    else if (a.animal) {
      const id = c.id()
      c.add(
        c.q(
          'INSERT INTO farm_tasks(id,owner,title,due,animal) VALUES(?,?,?,?,?)',
          id,
          c.uid,
          a.title,
          a.due,
          a.animal,
        ),
        c.event('One reminder approved', id),
      )
    } else
      write('work', {
        name: a.title,
        day: a.due,
        person: a.person,
        field: a.field,
        asset: a.asset,
        hours: 0,
        before: '',
        state: 'Planned',
        note,
      })
  }
  return c.commit({ count: p.keys.length })
}
export const isWhole =
  /whole farm|entire farm|farm (status|operations|brief|report|risk)|weekly (operational |farm )?(plan|report)|tomorrow.{0,22}(plan|operations|schedule)|plan (for )?tomorrow|heatwave|drought|expand my farm|water (demand|use|consumption|storage|supply)|irrigat|crop stress|which fields|equipment .*(maintenance|service)|which part .*cost|this month.*last month|feed should I (purchase|buy)|outstanding veterinary follow|مياه|الماء|المزرعة بالكامل|مزرعتي|الحقل|الحقول|خطة الغد|الري |الصيانة|موجة حر|الجفاف|أرباح|النفقات/i
export async function wholeAnswer(c: Actions, p: Row, q: string, ar: boolean, previous: Row) {
  const tr = (en: string, a: string) => (ar ? a : en)
  const s = await whole(c)
  const initial = {
    ...presets.normal,
    ...(previous.topic === 'whole' && !isWhole.test(q) ? previous.v : {}),
    ...(/heatwave|موجة حر/i.test(q)
      ? presets.heat
      : /drought|الجفاف/i.test(q)
        ? presets.dry
        : /expand|توسع/i.test(q)
          ? presets.grow
          : {}),
  }
  const v = readScenario(q, initial)
  if (!v)
    return {
      answer: tr(
        'I could not model that change reliably. Specify a whole percentage from 0 to 100 for each change, such as “water demand +20% and feed prices +15%”. The model supports higher demand, reduced water supply and higher feed prices.',
        'تعذر تفسير التغيير بدقة. أدخل نسبة صحيحة من ٠ إلى ١٠٠ لكل تغيير. يدعم النموذج زيادة طلب الماء ونقص الإمدادات وارتفاع أسعار العلف.',
      ),
      source: 'Local',
      topic: 'clarify',
      focus: {},
      link: 'dashboard?view=lab',
    }
  const f = calculate(s, v),
    cash = finance(s),
    rs = radar(s, v)
  const match = /cost|month|أرباح|النفقات/i.test(q)
    ? ['budget', 'price']
    : /maintenance|الصيانة/i.test(q)
      ? ['service']
      : /field|حقل|حقول/i.test(q)
        ? ['observation', 'irrigation', 'soil', 'crop']
        : /veterinary/i.test(q)
          ? ['care']
          : /water|feed|مياه/i.test(q)
            ? ['shortage', 'access', 'reserve', 'heat']
            : []
  const ai = p.cloud === true ? await explain(c, s, v, 1) : null
  const focus = [...match, ...(ai?.focus || [])]
  const ordered = rs.sort((a, b) => Number(focus.includes(b.type)) - Number(focus.includes(a.type)))
  const lines = [
    ...(match.length && !rs.some((a) => match.includes(a.type))
      ? [
          tr(
            'No matching risk was found in the linked records.',
            'لم يظهر تنبيه مطابق في السجلات المرتبطة.',
          ),
        ]
      : []),
    ...(/tomorrow|خطة الغد/i.test(q)
      ? s.items
          .filter((x) => x.kind === 'work' && x.state !== 'Done' && x.day <= f.days[1].day)
          .map(
            (x) =>
              x.day +
              ' · ' +
              x.name +
              ' · ' +
              (s.items.find((p) => p.id === x.person)?.name || tr('Unassigned', 'غير مسند')),
          )
      : []),
    tr('Seven days from ', 'سبعة أيام من ') +
      s.day +
      ' · ' +
      s.animals.length +
      tr(' animals · ', ' حيوان · ') +
      f.fields.length +
      tr(' fields · ', ' حقل · ') +
      s.tasks.filter((x) => !x.done).length +
      tr(' open herd tasks', ' مهام قطيع'),
    tr('Inventory + irrigation', 'المخزون والري') +
      ' (+' +
      v.heat +
      '%, −' +
      v.drought +
      '%) · ' +
      fmt(f.water) +
      ' L · ' +
      tr('gap ', 'العجز ') +
      fmt(f.short) +
      ' L',
    tr('Feed', 'العلف') +
      ' (+' +
      v.feed +
      '%) · ' +
      fmt(f.feedKg) +
      ' kg · ' +
      tr('gap ', 'العجز ') +
      fmt(f.feedGap) +
      ' kg',
    ...f.flows.map(
      (x) =>
        x.name +
        ' · ' +
        fmt(x.need) +
        ' ' +
        x.unit +
        ' · ' +
        tr('stock shortfall ', 'عجز المخزون ') +
        fmt(x.supplyGap) +
        ' ' +
        x.unit +
        (x.blocked ? tr(' · blocked ', ' · متعذر الوصول ') + fmt(x.blocked) + ' ' + x.unit : ''),
    ),
    tr('Linked inputs estimate', 'تكاليف متوقعة') +
      ' ' +
      s.currency +
      ' ' +
      fmt(f.operating) +
      tr(' with a 5% feed discount target.', ' بخصم مفترض ٥٪ على العلف.'),
    ...(v.expansion
      ? [
          tr('Half expansion', 'نصف التوسع') +
            ' · +' +
            f.extraHeads +
            tr(' animals · +', ' حيوان · +') +
            f.extraArea +
            tr(' acres · expected additional revenue ', ' فدان · دخل إضافي ') +
            fmt(f.revenue),
        ]
      : []),
    tr('Cashbook expenses this month / previous month', 'مصروفات الشهر الحالي / السابق') +
      ' · ' +
      s.currency +
      ' ' +
      fmt(cash.now.spent) +
      ' / ' +
      fmt(cash.then.spent) +
      (cash.now.largest ? ' · ' + cash.now.largest.join(' ') : ''),
    tr('Gaps in recorded follow-up', 'المتابعات الناقصة') +
      ' · ' +
      s.gaps.map((g) => g.tag).join(', '),
    ...ordered.slice(0, 5).map((x) => x.action + ' — ' + x.evidence),
    ...(f.missing.length ? [tr('Missing', 'ينقص') + ' · ' + f.missing.join(', ')] : []),
  ]
  return {
    answer: lines.join('\n'),
    source:
      ai?.status === 'ready'
        ? 'FreeAI + local calculations'
        : ai
          ? 'Local · ' + ai.status
          : 'Local',
    topic: 'whole',
    focus: { v },
    link:
      'dashboard?view=lab&' +
      new URLSearchParams(Object.entries(v).map(([k, x]) => [k, String(x)])).toString(),
  }
}
