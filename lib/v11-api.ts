import type { Actions } from './one.ts'
import { today, type Row } from './common.ts'
import {
  areas,
  goals,
  markers,
  events,
  validPoint,
  validPolygon,
  distance,
  profileFor,
  selected,
  tiers,
  briefing,
  profit,
  type Profile,
} from './insights.ts'
import { fmt } from './whole.ts'
import { whole } from './whole-api.ts'
import { moveDay } from './resources.ts'
import { interpret } from './gateway.ts'
import { weather, mapbox } from './location.ts'
type Reader = Pick<Actions, 'first' | 'all' | 'uid' | 'scope' | 'me'>
const now = () => new Date().toISOString()
const last = 'SELECT revision,body FROM v11_atlas WHERE owner=? ORDER BY revision DESC LIMIT 1'
export async function rights(c: Reader) {
  const contract = await c.first(
    'SELECT plan FROM v11_contracts WHERE owner=? AND cancelled IS NULL AND activated<=?',
    c.uid,
    today(),
  )
  const plan = contract?.plan || 'Free'
  return { plan, ...tiers[plan as keyof typeof tiers] }
}
export async function budget(c: Actions, service: string) {
  const day = today(),
    start = day.slice(0, 7) + '-01',
    tier = await rights(c)
  const value = Number(
    service === 'maps' ? (c.env.MAP_MONTHLY_LIMIT ?? 250) : (c.env.AI_MONTHLY_LIMIT ?? 15000),
  )
  if (!Number.isInteger(value) || value < 1) return false
  // The hosted transaction serialises reservations before monthly totals are checked.
  if (c.env.AUTH) {
    const reservation = await c.first(
      'SELECT pg_try_advisory_xact_lock(?) AS reserved',
      service === 'maps' ? 850112 : service === 'weather' ? 850114 : 850113,
    )
    const reject: Actions['check'] = c.check
    if (!reservation?.reserved)
      reject(false, 'Another request is being processed. Try again shortly.')
  }
  const bill = await c.first(
    'SELECT sum(total) AS total FROM v11_usage WHERE service=? AND day>=?',
    service,
    start,
  )
  if (Number(bill?.total || 0) >= value) return false
  const max = service === 'maps' ? tier.map : service === 'weather' ? 10 : tier.ai
  const row = await c.first(
    'INSERT INTO v11_usage(owner,service,day,total) VALUES(?,?,?,1) ON CONFLICT(owner,service,day) DO UPDATE SET total=v11_usage.total+1 WHERE v11_usage.total<? RETURNING total',
    c.uid,
    service,
    day,
    max,
  )
  return !!row
}
export async function atlasData(c: Reader, farm: Row, day: string) {
  const [at, life, feedback, prior, usage, tier] = await Promise.all([
    c.first(last, c.uid),
    c.all('SELECT * FROM v11_life WHERE owner=? ORDER BY day DESC,created DESC LIMIT 600', c.uid),
    c.all('SELECT * FROM v11_decisions WHERE owner=?', c.uid),
    c.first(
      'SELECT body,day FROM v11_briefs WHERE owner=? AND day<? ORDER BY day DESC LIMIT 1',
      c.uid,
      day,
    ),
    c.all('SELECT service,total FROM v11_usage WHERE owner=? AND day=?', c.uid, today()),
    rights(c),
  ])
  const atlas: Profile = at
    ? { ...JSON.parse(at.body), revision: at.revision }
    : profileFor({ ...farm, goal: c.me.profile.goal }, !!c.scope)
  const loc = selected(atlas)
  const wx =
    loc &&
    (await c.first(
      "SELECT body FROM v11_cache WHERE owner=? AND service='weather' AND fingerprint=? AND expires>?",
      c.uid,
      loc.center.map((v) => v.toFixed(2)).join(','),
      Date.now(),
    ))
  return {
    atlas,
    life,
    feedback,
    prior: prior ? { ...JSON.parse(prior.body), day: prior.day } : undefined,
    usage,
    tier,
    weather: wx ? JSON.parse(wx.body) : undefined,
  }
}
async function validate(c: Actions, p: Row) {
  const check: Actions['check'] = c.check
  const v = p.profile
  const old = await c.first(last, c.uid)
  check(v && v.revision === (old?.revision || 0), 'Saved map changed. Reload before editing.')
  check(Array.isArray(v.sites) && v.sites.length <= 8)
  const [groups, items] = await Promise.all([
    c.all('SELECT name FROM groups_ WHERE owner=? AND archived=0', c.uid),
    c.all('SELECT DISTINCT id FROM farm_items WHERE owner=?', c.uid),
  ])
  const refs = new Set(items.map((x) => x.id))
  if (c.scope)
    for (const k of ['store', 'pump', 'east', 'orchard', 'tank', 'ration', 'operator', 'stock'])
      refs.add(k)
  const ids = new Set<string>()
  function key(x: string) {
    check(typeof x === 'string' && /^[\w-]{1,64}$/.test(x) && !ids.has(x))
    ids.add(x)
    return x
  }
  const sites = v.sites.map((x: Row) => {
    check(
      validPoint(x.center) &&
        Object.hasOwn(areas, x.region) &&
        Array.isArray(x.features) &&
        x.features.length <= 60,
      'Check the selected site and its coordinates.',
    )
    const id = key(x.id)
    const features = x.features.map((m: Row) => {
      const kind = c.one(m.kind, markers)
      check(
        Array.isArray(m.points) &&
          m.points.length <= 64 &&
          m.points.every(
            (q: any) =>
              validPoint(q) && distance(q, x.center) < 100 && Math.abs(x.center[1] - q[1]) < 10,
          ),
        'Keep points within 100 km of the site centre.',
      )
      check(
        markers.indexOf(kind) < 2 ? validPolygon(m.points) : m.points.length === 1,
        'Draw a non-crossing area with at least three different points.',
      )
      check(!m.link || refs.has(m.link), 'Choose a resource on this farm.')
      check(
        !m.group || groups.some((g) => g.name === m.group),
        'Choose an active group on this farm.',
      )
      return {
        id: key(m.id),
        kind,
        name: c.required(m.name, 64),
        note: m.note ? c.required(m.note, 200) : '',
        points: m.points,
        link: m.link || '',
        group: m.group || '',
      }
    })
    return {
      id,
      center: x.center,
      features,
      name: c.required(x.name, 60),
      region: x.region,
      area: c.required(x.area, 80),
    }
  })
  check(sites.length ? sites.some((x: Row) => x.id === v.selected) : v.selected === '')
  return {
    sites,
    selected: v.selected,
    goal: c.one(v.goal, goals),
    units: c.one(v.units, ['Metric', 'Imperial']),
    mode: c.one(v.mode, ['Simple', 'Advanced']),
  }
}
export const actions11 = [
  'saveAtlas',
  'atlasMap',
  'forecast11',
  'logLife',
  'importHerd',
  'decide11',
  'insightAI',
]
export async function action11(c: Actions, p: Row, digest: (s: string) => Promise<string>) {
  const check: Actions['check'] = c.check
  check(
    c.role === 'farmer' && c.access === 'Owner' && p.confirm === true,
    'Confirm this action as the farm owner.',
  )
  const uid = c.uid
  if (p.action === 'saveAtlas') {
    const profile = await validate(c, p)
    check(JSON.stringify(profile).length < 230000, 'This map is too large. Simplify boundaries.')
    c.add(
      c.q(
        'INSERT INTO v11_atlas(owner,revision,body,created) VALUES(?,?,?,?)',
        uid,
        p.profile.revision + 1,
        JSON.stringify(profile),
        now(),
      ),
      c.event('Atlas saved', uid),
    )
    return c.commit()
  }
  if (p.action === 'atlasMap') {
    check(p.share === true && validPoint(p.point))
    if (!(await budget(c, 'maps'))) return c.json({ status: 'quota' })
    return c.json(await mapbox(c.env.MAPBOX_ACCESS_TOKEN, p, p.point))
  }
  if (p.action === 'forecast11') {
    const row = await c.first(last, uid)
    const site = selected(row ? JSON.parse(row.body) : profileFor({}, !!c.scope))
    check(
      site &&
        p.site === site.id &&
        p.share === true &&
        JSON.stringify(p.point) === JSON.stringify(site.center),
      'Save this location first.',
    )
    const k = site.center.map((x) => x.toFixed(2)).join(',')
    const cache = await c.first(
      "SELECT body FROM v11_cache WHERE owner=? AND service='weather' AND fingerprint=? AND expires>?",
      uid,
      k,
      Date.now(),
    )
    if (cache) return c.json({ weather: JSON.parse(cache.body) })
    if (!(await budget(c, 'weather'))) return c.json({ status: 'quota' })
    const wx = await weather(site.center)
    if (!wx) return c.json({ status: 'unavailable' })
    c.add(
      c.q(
        "DELETE FROM v11_cache WHERE owner=? AND service='weather' AND expires<=?",
        uid,
        Date.now(),
      ),
      c.q(
        "INSERT INTO v11_cache(owner,service,fingerprint,body,expires) VALUES(?,'weather',?,?,?) ON CONFLICT(owner,service,fingerprint) DO UPDATE SET body=excluded.body,expires=excluded.expires",
        uid,
        k,
        JSON.stringify(wx),
        wx.expires,
      ),
    )
    return c.commit({ weather: wx })
  }
  if (p.action === 'importHerd') {
    check(
      Array.isArray(p.rows) && p.rows.length > 0 && p.rows.length <= 100,
      'Select up to 100 animals.',
    )
    const groups = await c.all('SELECT name FROM groups_ WHERE owner=? AND archived=0', uid)
    const seen = new Set(
      (await c.all('SELECT tag FROM animals WHERE owner=?', uid)).map((a) => a.tag.toLowerCase()),
    )
    for (const r of p.rows) {
      const tag = c.required(r.tag, 60),
        species = c.one(r.species, ['Cattle', 'Sheep', 'Goats', 'Poultry'])
      check(
        groups.some((g) => g.name === r.herd) && !seen.has(tag.toLowerCase()),
        'Check for duplicate tags and unknown herd names.',
      )
      seen.add(tag.toLowerCase())
      const id = c.id(),
        details = {
          sex: 'Unknown',
          dob: '',
          weight: null,
          ear: '',
          acquired: '',
          notes: '',
          avatar: species === 'Sheep' ? 4 : 3,
        }
      c.add(
        c.q(
          'INSERT INTO animals(name,tag,species,breed,herd,status,details,photo,id,owner) VALUES(?,?,?,?,?,?,?,?,?,?)',
          c.required(r.name || tag, 80),
          tag,
          species,
          c.required(r.breed || 'Unknown', 80),
          r.herd,
          'Unassessed',
          JSON.stringify(details),
          null,
          id,
          uid,
        ),
        c.event('Animal registered', id),
      )
    }
    return c.commit()
  }
  if (p.action === 'logLife') {
    const day = c.date(p.day),
      kind = c.one(p.kind, events),
      id = c.id()
    check(
      day <= today(1) &&
        (await c.first('SELECT id FROM animals WHERE owner=? AND id=?', uid, p.animal)),
      'Check animal and observation date.',
    )
    if (p.parent)
      check(
        p.parent !== p.animal &&
          (await c.first('SELECT id FROM animals WHERE owner=? AND id=?', uid, p.parent)),
      )
    const due = p.due ? c.date(p.due) : null
    check(!due || due >= day)
    const quant = ['Production', 'Feeding', 'Waste', 'Admin time'].includes(kind)
    if (quant)
      check(
        typeof p.amount === 'number' &&
          Number.isFinite(p.amount) &&
          p.amount >= 0 &&
          p.amount <= 1000000,
        'Check the measured amount.',
      )
    const notes = c.required(p.notes, 420)
    c.add(
      c.q(
        'INSERT INTO v11_life(id,owner,animal,kind,day,amount,unit,due,notes,parent,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id,
        uid,
        p.animal,
        kind,
        day,
        quant ? p.amount : null,
        quant ? c.one(p.unit, kind === 'Admin time' ? ['min'] : ['L', 'kg', 'units']) : null,
        due,
        notes,
        p.parent || null,
        now(),
      ),
      c.event('Animal history added', id),
    )
    if (due)
      c.add(
        c.q(
          'INSERT INTO farm_tasks(id,owner,title,due,animal) VALUES(?,?,?,?,?)',
          c.id(),
          uid,
          kind + ' · ' + notes.slice(0, 90),
          due,
          p.animal,
        ),
      )
    return c.commit()
  }
  const { s, extra, b } = await evidence11(c)
  if (p.action === 'decide11') {
    const x = b.rows.find((x) => x.code === p.code)
    check(x && x.why === p.evidence, 'This recommendation changed. Reload and check the evidence.')
    const state = c.one(p.state, ['Later', 'Dismiss', 'Investigate', 'Accept', 'Reset'])
    c.add(
      c.q(
        'INSERT INTO v11_decisions(owner,code,state,day,until_day) VALUES(?,?,?,?,?) ON CONFLICT(owner,code) DO UPDATE SET state=excluded.state,day=excluded.day,until_day=excluded.until_day',
        uid,
        x.code,
        state,
        s.day,
        state === 'Later' ? moveDay(s.day, 1) : moveDay(s.day, 7),
      ),
      c.event('Recommendation ' + state, x.code),
    )
    return c.commit()
  }
  check(p.action === 'insightAI' && p.share === true)
  const result = await prioritise(c, digest, { s, extra, b })
  return c.commit(result)
}

async function evidence11(c: Actions) {
  const uid = c.uid,
    s = await whole(c),
    extra = await atlasData(c, {}, s.day)

  const records = await c.all(
    "SELECT r.animal,r.kind,r.due,r.day FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.kind='Vaccination' AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction')",
    uid,
  )
  const visits = await c.all('SELECT status,start FROM appointments WHERE farmer=?', uid)
  const b = briefing(s, extra.atlas, extra.life, records, visits, extra.weather)

  return { s, extra, b }
}
async function prioritise(
  c: Actions,
  digest: (v: string) => Promise<string>,
  { s, extra, b }: Awaited<ReturnType<typeof evidence11>>,
) {
  const a = selected(extra.atlas),
    fin = profit(s)
  const choices = b.rows
    .filter(
      (x) =>
        !extra.feedback.some(
          (y) => y.code === x.code && y.until_day > s.day && ['Dismiss', 'Later'].includes(y.state),
        ),
    )
    .map((x) => x.code)
  if (!choices.length) return { status: 'no_alerts', focus: [] }
  const summary = {
    ...b.counts,
    goal: extra.atlas.goal,
    regionalFocus: a ? areas[a.region][5] : 'unknown',
    forecastHigh: extra.weather?.max,
    feedSpendingDirection: fin.change === null ? 'unknown' : fin.change > 0 ? 'up' : 'flat or down',
    highPriority: b.rows.filter((x) => x.rank === 3).map((x) => x.code),
  }
  return rankEvidence(c,digest,s.day,choices,summary)
}
export async function rankEvidence(c:Actions,digest:(v:string)=>Promise<string>,day:string,choices:string[],summary:Row){
  const uid=c.uid
  const key = await digest(JSON.stringify([day, choices, summary]))
  const cached = await c.first(
    "SELECT body FROM v11_cache WHERE owner=? AND service='ai' AND fingerprint=? AND expires>?",
    uid,
    key,
    Date.now(),
  )
  if (cached) return { ...JSON.parse(cached.body), cached: true }
  if (!(await budget(c, 'ai'))) return { status: 'quota', focus: [] }
  const result = await interpret(c.env, summary, choices)
  if (result.status === 'ready')
    c.add(
      c.q("DELETE FROM v11_cache WHERE owner=? AND service='ai' AND expires<=?", uid, Date.now()),
      c.q(
        "INSERT INTO v11_cache(owner,service,fingerprint,body,expires) VALUES(?,'ai',?,?,?) ON CONFLICT(owner,service,fingerprint) DO UPDATE SET body=excluded.body,expires=excluded.expires",
        uid,
        key,
        JSON.stringify(result),
        Date.now() + 3600000,
      ),
    )

  return result
}
export const request11 =
  /\b(my area|nearby|(?:feed|feeding) (?:costs?|expenses?).{0,12}(?:increasing|risen|higher)|(?:declining|lower|falling) (?:milk |herd )?(?:productivity|production|yields?)|(?:monthly|farm.s|farm) performance|performance this month|(?:veterinarian|vet).{0,6}visit|local conditions|farm location|summer|reduce (?:my )?(?:(?:feeding|operating|feed) )?(?:costs?|spending|expenses?)|feed (?:costs?|expenses?) (?:rising|increasing)|profitability|profit margin|production changes|output changes|breeding dates|ai briefing|plan for today|daily farm brief|morning plan)\b|منطقتي|الإنتاج|الصيف|تكاليف العلف/i
export async function conversation11(
  c: Actions,
  p: Row,
  text: string,
  arabic: boolean,
  digest: (s: string) => Promise<string>,
) {
  const e = await evidence11(c),
    { s, b, extra } = e
  const ai = p.cloud === true ? await prioritise(c, digest, e) : null
  const location = selected(extra.atlas),
    weather = extra.weather,
    f = profit(s),
    money = (n: number) => s.currency + ' ' + fmt(n),
    tr = (a: string, b: string) => (arabic ? b : a)
  let link = 'dashboard',
    lines: string[] = []
  if (/area|nearby|local|location|summer|منطقتي|الصيف/i.test(text)) {
    link = 'atlas'
    if (!location)
      lines.push(
        tr(
          'Save a farm site in Atlas to personalise this plan. No location is assumed.',
          'احفظ موقع المزرعة في أطلس لتخصيص الخطة.',
        ),
      )
    else {
      lines.push(
        location.name + ' · ' + location.area + ' · ' + areas[location.region][0],
        weather
          ? tr('Forecast from MET Norway · ', 'توقعات MET Norway · ') +
              weather.at +
              ' · ' +
              weather.min +
              '–' +
              weather.max +
              '°C · ' +
              weather.rain +
              ' mm / ' +
              weather.hours +
              'h'
          : tr(
              'No live weather in this plan. Request a forecast from Atlas.',
              'لا تتضمن الخطة طقساً حياً. اطلب توقعاً من أطلس.',
            ),
      )
      lines.push(
        tr(
          areas[location.region][5],
          'راجع المأوى وتصريف المياه ومخزون المياه حسب الظروف المحلية.',
        ),
      )
      const pins = location.features.filter((x) => x.kind === 'Water')
      lines.push(
        tr('Mapped water points', 'نقاط المياه') +
          ' · ' +
          (pins.map((x) => x.name).join(', ') || '—'),
      )
      if (/nearby/i.test(text))
        lines.push(
          tr(
            'Choose a Mapbox layer in Atlas, then find vets, feed stores and driving directions.',
            'اختر خريطة في أطلس وابحث عن الخدمات القريبة.',
          ),
        )
    }
    if (/summer|الصيف/i.test(text) || (weather?.max || 0) >= 32)
      lines.push(
        tr(
          'Walk the water route, check shade and compare a heatwave scenario before changing supplies.',
          'تحقّق من نقاط المياه والظل واختبر سيناريو موجة الحر قبل تغيير الإمدادات.',
        ),
      )
    lines.push(
      tr('Linked seven-day estimates', 'احتياجات الأسبوع التقديرية') +
        ' · ' +
        (b.water ? fmt(b.water) + ' L' : '—') +
        ' / ' +
        (b.feed ? fmt(b.feed) + ' kg' : '—'),
    )
  } else if (/(?:veterinarian|vet).{0,6}visit/i.test(text)) {
    link = 'appointments'
    const next = b.rows.find((x) => x.code === 'visits')
    lines.push(
      next
        ? 'Next recorded visit · ' + next.why
        : 'No upcoming visit is recorded. Confirm an appointment with the clinic.',
      'Collect the animal tag, dated observations, feed changes and any recent measurements. Confirm which records the vet may see.',
      'Questions to take along · What changes should I record? When should the next follow-up happen?',
    )
    for (const x of b.rows.filter((x) => ['care', 'output', 'vaccines'].includes(x.code)))
      lines.push(x.title + ' · ' + x.why)
  } else if (/profit|cost|performance|spending|expenses|تكاليف العلف/i.test(text)) {
    link = 'profit'
    if (/performance|operating/i.test(text)) {
      lines.push(
        'Month to date · income ' +
          money(f.now.income) +
          ' · expenses ' +
          money(f.now.spent) +
          ' · net ' +
          money(f.now.net) +
          '.',
        'Previous full month · net ' +
          money(f.then.net) +
          ' · ' +
          b.counts.animals +
          ' animals on the current register.',
        f.now.largest
          ? 'Largest expense · ' +
              f.now.largest[0] +
              ' ' +
              money(f.now.largest[1]) +
              '. Compare quotes for the same specification.'
          : 'No categorised expenses yet.',
      )
    }
    lines.push(
      tr('Cashbook this month to date', 'دفتر هذا الشهر') +
        ' · ' +
        f.now.count +
        tr(' entries · net ', ' قيود · الصافي ') +
        money(f.now.net),
      tr('Feed so far / full previous month', 'العلف حتى الآن / الشهر السابق') +
        ' · ' +
        money(f.feed) +
        ' / ' +
        money(f.old),
      f.feed
        ? tr(
            'Compare like-for-like quotes. A 5% price improvement on recorded feed would be worth ',
            'قارن عروضاً مماثلة. خفض السعر بنسبة ٥٪ قد يوفر ',
          ) + money(f.feed * 0.05)
        : tr('Record feed quantities and prices first.', 'سجّل أسعار وكميات العلف أولاً.'),
      tr(
        'Check quantities, dates and supplier invoices before attributing any increase to price.',
        'راجع الكميات والتواريخ والفواتير قبل تفسير أي زيادة في الأسعار.',
      ),
    )
  } else if (/production|productivity|yields?|output|breeding|الإنتاج/i.test(text)) {
    link = 'production'
    const focus = b.rows.filter((x) => ['output', 'breeding'].includes(x.code))
    lines.push(
      focus.length
        ? focus.map((x) => x.title + ' · ' + x.why + ' · ' + x.next).join('\n')
        : tr(
            'No comparable fall in recorded output or checks due within seven days. Log two days in matching units to compare output.',
            'لا توجد تغييرات مسجلة قابلة للمقارنة أو فحوصات خلال سبعة أيام.',
          ),
    )
  } else lines.push(tr('Your farm priorities', 'أولويات مزرعتك') + ' · ' + extra.atlas.goal)
  const rows = b.rows.filter(
    (x) =>
      !extra.feedback.some(
        (y) => x.code === y.code && ['Dismiss', 'Later'].includes(y.state) && y.until_day > s.day,
      ),
  )
  const picks: string[] = ai?.focus || []
  const selectedRows = rows
    .filter((x) => picks.includes(x.code))
    .sort((x, y) => picks.indexOf(x.code) - picks.indexOf(y.code))
  for (const x of (selectedRows.length ? selectedRows : rows).slice(
    0,
    link === 'dashboard' ? 3 : 1,
  ))
    lines.push((picks.includes(x.code) ? '✦ ' : '') + x.title + ' · ' + x.why + ' · ' + x.next)
  return {
    answer: lines.join('\n'),
    link,
    source:
      ai?.status === 'ready'
        ? 'FreeAI + checked farm records'
        : ai
          ? 'Local · ' + ai.status
          : 'Local',
    topic: 'daily',
  }
}
