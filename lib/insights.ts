import type { Row } from './common.ts'
import { finance, radar, calculate, presets, fmt, r2, type Snapshot } from './whole.ts'
import { moveDay } from './resources.ts'
export const goals = [
  'Simplify records',
  'Improve animal care',
  'Reduce costs',
  'Increase output',
  'Plan breeding',
  'Grow the business',
]
export const areas: Record<string, [string, number, number, string, string, string]> = {
  UAE: [
    'United Arab Emirates',
    24.21,
    55.74,
    'Asia/Dubai',
    'AED',
    'Review shade coverage and water reserves before hot days.',
  ],
  Pakistan: [
    'Pakistan',
    31.52,
    74.36,
    'Asia/Karachi',
    'PKR',
    'Review drainage before heavy rain and water reserves before hot days.',
  ],
  UK: [
    'United Kingdom',
    52.19,
    -1.7,
    'Europe/London',
    'GBP',
    'Review turnout, wet ground and cold-weather shelter.',
  ],
  Australia: [
    'Australia',
    -35.11,
    147.37,
    'Australia/Sydney',
    'AUD',
    'Check water distance between paddocks and a dry-season reserve.',
  ],
  USA: [
    'United States',
    44.13,
    -72.86,
    'America/New_York',
    'USD',
    'Check access to feed and water during changes in weather.',
  ],
  Other: ['Other region', 0, 0, 'UTC', 'USD', 'Review local weather, shelter and water access.'],
}
export const regions: Record<string, string> = {
  'united arab emirates': 'UAE',
  uae: 'UAE',
  ae: 'UAE',
  pakistan: 'Pakistan',
  pk: 'Pakistan',
  'united kingdom': 'UK',
  uk: 'UK',
  gb: 'UK',
  australia: 'Australia',
  au: 'Australia',
  'united states': 'USA',
  us: 'USA',
  usa: 'USA',
}
export const cities: Record<string, [number, number, string]> = {
  Dubai: [25.2048, 55.2708, 'UAE'],
  'Abu Dhabi': [24.4539, 54.3773, 'UAE'],
  'Al Ain': [24.2075, 55.7447, 'UAE'],
  Sharjah: [25.3463, 55.4209, 'UAE'],
  Fujairah: [25.1288, 56.3265, 'UAE'],
  Lahore: [31.5204, 74.3587, 'Pakistan'],
  Islamabad: [33.6844, 73.0479, 'Pakistan'],
  Karachi: [24.8607, 67.0011, 'Pakistan'],
  Faisalabad: [31.4504, 73.135, 'Pakistan'],
  London: [51.5074, -0.1278, 'UK'],
  York: [53.959, -1.0815, 'UK'],
  Leeds: [53.8, -1.55, 'UK'],
  Sydney: [-33.8688, 151.2093, 'Australia'],
  Melbourne: [-37.81, 144.96, 'Australia'],
  Burlington: [44.4759, -73.2121, 'USA'],
}
export const markers = [
  'Boundary',
  'Grazing',
  'Shelter',
  'Water',
  'Feed',
  'Quarantine',
  'Storage',
  'Equipment',
  'Note',
]
export const colour = [
  '#315c41',
  '#62953b',
  '#9a5a33',
  '#1672ad',
  '#a1650f',
  '#a23d3a',
  '#735c9e',
  '#394944',
  '#397e6b',
]
export type Point = [number, number]
export type Feature = {
  id: string
  kind: string
  name: string
  points: Point[]
  link: string
  group: string
  note: string
}
export type Place = {
  id: string
  name: string
  center: Point
  features: Feature[]
  region: string
  area: string
}
export type Profile = {
  sites: Place[]
  selected: string
  goal: string
  mode: string
  units: string
  revision: number
}
export const validPoint = (p: any) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 85 &&
  Math.abs(p[1]) <= 180
export function hectares(ps: Point[]) {
  if (ps.length < 3) return 0
  const [lat, lng] = ps[0]
  return (
    (Math.abs(
      ps.reduce((a, [y, x], i) => {
        const [b, c] = ps[(i + 1) % ps.length]
        return a + (x - lng) * (b - lat) - (y - lat) * (c - lng)
      }, 0),
    ) *
      111195 ** 2 *
      Math.cos((lat * Math.PI) / 180)) /
    20000
  )
}
export function distance(a: Point, b: Point) {
  const d = Math.PI / 180,
    h =
      Math.sin(((a[0] - b[0]) * d) / 2) ** 2 +
      Math.cos(a[0] * d) * Math.cos(b[0] * d) * Math.sin(((a[1] - b[1]) * d) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}
export function validPolygon(p: Point[]) {
  if (p.length < 3 || hectares(p) < 0.0001 || new Set(p.map((x) => x.join(','))).size !== p.length)
    return false
  const cross = (a: Point, b: Point, c: Point) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
  for (let i = 0; i < p.length; i++)
    for (let j = i + 2; j < p.length; j++) {
      if (i === 0 && j === p.length - 1) continue
      const a = p[i],
        b = p[(i + 1) % p.length],
        c = p[j],
        d = p[(j + 1) % p.length]
      if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return false
    }
  return true
}
export function profileFor(farm: Row, demo = false): Profile {
  const sites: Place[] = demo
    ? [
        {
          id: 'valley',
          name: 'Green Valley',
          region: 'USA',
          area: 'Vermont · fictional',
          center: [44.13, -72.86],
          features: [
            [
              'Boundary',
              'Home farm',
              [
                [44.134, -72.866],
                [44.134, -72.857],
                [44.132, -72.854],
                [44.126, -72.854],
                [44.126, -72.866],
              ],
              '',
              '',
            ],
            [
              'Grazing',
              'East meadow',
              [
                [44.133, -72.86],
                [44.133, -72.857],
                [44.131, -72.855],
                [44.129, -72.855],
                [44.129, -72.86],
              ],
              'east',
              'Dairy herd',
            ],
            ['Shelter', 'Hay barn', [[44.131, -72.862]], 'store', ''],
            ['Feed', 'Feed point', [[44.128, -72.862]], 'ration', 'Dairy herd'],
            ['Water', 'North reservoir', [[44.132, -72.858]], 'tank', ''],
            ['Equipment', 'East pump', [[44.129, -72.859]], 'pump', ''],
          ].map(
            ([kind, name, points, link, group], i) =>
              ({ id: 'm' + i, kind, name, points, link, group, note: '' }) as Feature,
          ),
        },
      ]
    : []
  return {
    sites,
    selected: sites[0]?.id || '',
    goal: goals.includes(farm.goal) ? farm.goal : goals[0],
    mode: 'Simple',
    units: 'Metric',
    revision: 0,
  }
}
export const selected = (p: Profile) => p.sites.find((i) => i.id === p.selected)
export function profit(s: Snapshot) {
  const z = finance(s),
    now = z.now,
    then = z.then,
    n = s.animals.length,
    feed = now.expenses.Feed || 0,
    old = then.expenses.Feed || 0
  const direct = [
    'Feed',
    'Livestock',
    'Veterinary',
    'Seed',
    'Fertiliser',
    'Crops',
    'Irrigation',
    'Water',
  ].reduce((a, k) => a + (now.expenses[k] || 0), 0)
  const groups = new Map<string, { name: string; heads: number; net: number; count: number }>()
  for (const a of s.animals) {
    const g = groups.get(a.herd) || { name: a.herd, heads: 0, net: 0, count: 0 }
    g.heads++
    groups.set(a.herd, g)
  }
  for (const r of s.cash) {
    if (r.currency !== s.currency || r.day.slice(0, 7) !== s.day.slice(0, 7) || r.day > s.day)
      continue
    const g = groups.get(s.animals.find((a) => a.id === r.animal)?.herd)
    if (g) {
      g.count++
      g.net += ((r.direction === 'Income' ? 1 : -1) * r.amount) / 100
    }
  }
  return {
    ...z,
    feed,
    old,
    change: old ? r2((100 * (feed - old)) / old) : null,
    gross: r2(now.income - direct),
    direct,
    per: n ? [now.spent / n, feed / n, now.income / n].map(r2) : [],
    groups: Array.from(groups.values()),
  }
}
export function modelMoney(s: Snapshot, v: Row) {
  const { now, feed } = profit(s)
  return [0.8, 1, 1.2].map((mult) => {
    const ratio = 1 + v.growth / 100
    const sales = now.income * ratio * (1 + v.price / 100) * mult
    const expenses =
      feed * ratio * (1 + v.feed / 100) * (1 - v.waste / 100) +
      (now.spent - feed) * ratio +
      v.labour
    const net = sales - expenses - v.capital
    return { sales: r2(sales), expenses: r2(expenses), net: r2(net), delta: r2(net - now.net) }
  })
}
export const events = [
  'Production',
  'Breeding',
  'Pregnancy check',
  'Birth',
  'Feeding',
  'Waste',
  'Admin time',
  'Group move',
]
export function declines(life: Row[]) {
  const previous = new Map<string, Row>(),
    flag: Row[] = []
  for (const x of life
    .filter((x) => x.kind === 'Production')
    .sort(
      (a, b) => a.day.localeCompare(b.day) || String(a.created).localeCompare(String(b.created)),
    )) {
    const id = x.animal + x.unit
    const old = previous.get(id)
    previous.set(id, x)
    if (old && old.day !== x.day && old.amount > x.amount)
      flag.push({ ...x, before: old.amount, prior: old.day })
  }
  return flag.filter((x) => x.id === previous.get(x.animal + x.unit)?.id)
}
export type Decision = {
  code: string
  title: string
  why: string
  next: string
  link: string
  rank: number
  cost: string
}
export function briefing(
  s: Snapshot,
  p: Profile,
  life: Row[],
  records: Row[],
  visits: Row[],
  wx?: Row,
) {
  const place = selected(p),
    fin = profit(s),
    f = calculate(s, presets.normal),
    issues = radar(s, presets.normal)
  const rows: Decision[] = []
  const add = (
    code: string,
    title: string,
    why: string,
    next: string,
    link: string,
    rank = 1,
    cost = 'Unpriced',
  ) => rows.push({ code, title, why, next, link, rank, cost })
  const due = records.filter(
    (r) =>
      r.kind === 'Vaccination' &&
      r.due &&
      r.due < s.day &&
      !records.some((n) => n.animal === r.animal && n.kind === r.kind && n.day >= r.due),
  )
  const todo = s.tasks.filter((t) => !t.done && t.due <= s.day)
  const upcoming = visits
    .filter(
      (x) =>
        ['Requested', 'Confirmed', 'Rescheduled'].includes(x.status) &&
        x.start.slice(0, 10) >= s.day,
    )
    .sort((a, b) => a.start.localeCompare(b.start))
  const lower = declines(life)
  if (due.length)
    add(
      'vaccines',
      'Review vaccination dates',
      due
        .slice(0, 5)
        .map((x) => (s.animals.find((a) => a.id === x.animal)?.tag || 'Animal') + ' · ' + x.due)
        .join(', '),
      'Confirm whether these dates still apply with your vet.',
      'vaccinations',
      3,
    )
  if (s.gaps.length)
    add(
      'care',
      'Check ' + s.gaps.length + ' follow-ups',
      s.gaps
        .slice(0, 5)
        .map((g) => g.tag)
        .join(', ') + ' · no scheduled follow-up found for recent notes.',
      'Check the care history and choose a next step.',
      'intelligence',
      3,
    )
  if (todo.length)
    add(
      'tasks',
      todo.length + ' herd tasks due',
      todo
        .slice(0, 3)
        .map((x) => x.title)
        .join(' · '),
      'Review the oldest task first.',
      'tasks',
      3,
    )
  if (upcoming.length)
    add(
      'visits',
      'Prepare for your next vet visit',
      upcoming[0].start.slice(0, 16).replace('T', ' ') + ' UTC · ' + upcoming[0].status,
      'Collect changes in feeding, output and recent observations.',
      'appointments',
      2,
    )
  if (lower.length)
    add(
      'output',
      'Review a fall in recorded output',
      lower
        .slice(0, 4)
        .map(
          (r) =>
            s.animals.find((x) => x.id === r.animal)?.tag +
            ' · ' +
            r.before +
            ' → ' +
            r.amount +
            ' ' +
            r.unit +
            ' on ' +
            r.day,
        )
        .join(', '),
      'Compare collection periods and check data quality.',
      'production',
      2,
    )
  const upcomingWork = life.filter((x) => x.due && x.due <= moveDay(s.day, 7) && x.due >= s.day)
  if (upcomingWork.length)
    add(
      'breeding',
      'Upcoming animal checks',
      upcomingWork
        .slice(0, 4)
        .map((x) => x.kind + ' · ' + x.due)
        .join(', '),
      'Review the recorded dates with the person responsible.',
      'production',
      2,
    )
  if (!place)
    add(
      'location',
      'Set your farm area',
      'No confirmed site.',
      'Choose a location to plan around local conditions.',
      'atlas',
      1,
    )
  if (place) {
    const water = place.features.filter((x) => x.kind === 'Water').length
    const deg = wx?.max ?? f.weather?.temp
    add(
      'area',
      place.name + ' · ' + place.area,
      (wx
        ? 'Forecast high ' + wx.max + '°C · ' + wx.rain + ' mm over ' + wx.hours + ' h'
        : f.weather
          ? 'Weather log ' + f.weather.day + ' · ' + f.weather.temp + '°C'
          : 'No current forecast') +
        ' · ' +
        water +
        ' mapped water points.',
      (deg >= 32
        ? 'Check cooling, shade and accessible water. '
        : wx?.rain >= 10
          ? 'Check drainage and low-lying access tracks. '
          : '') + areas[place.region][5],
      'atlas',
      deg >= 32 || wx?.rain >= 10 ? 3 : 1,
    )
  }
  if (fin.now.count)
    add(
      'cost',
      'Check feed spending',
      s.currency +
        ' ' +
        fmt(fin.feed) +
        ' this month · ' +
        fmt(fin.old) +
        ' last month' +
        (fin.change === null ? '' : ' · ' + fin.change + '%'),
      'Compare quantities and supplier prices before changing orders.',
      'profit',
      fin.feed > fin.old ? 2 : 1,
      s.currency + ' ' + fmt(fin.feed),
    )
  else
    add(
      'ledger',
      'Complete this month’s cashbook',
      'No current entries in ' + s.currency + '.',
      'Add income and expenses to see margin per animal.',
      'cashbook',
    )
  if (!s.animals.length)
    add(
      'herd',
      'Add your first animal',
      'No animal records yet.',
      'Start with one tag or import a CSV.',
      'production',
      2,
    )
  for (const a of issues.filter((r) => !['care', 'task'].includes(r.type))) {
    const key = a.type
    if (rows.some((x) => x.code === key)) continue
    add(
      key,
      a.action,
      a.evidence,
      a.impact + (a.missing ? ' Verify ' + a.missing + '.' : ''),
      'dashboard?view=risks',
      a.type === 'shortage' ? 3 : 1,
    )
  }
  const preferred =
    [
      ['herd', 'tasks', 'ledger'],
      ['vaccines', 'care', 'visits'],
      ['cost', 'ledger', 'reserve'],
      ['output', 'irrigation'],
      ['breeding', 'visits'],
      ['cost', 'capacity'],
    ][goals.indexOf(p.goal)] || []
  rows.sort(
    (a, b) =>
      (b.rank - a.rank) * 2 +
      Number(preferred.includes(b.code)) -
      Number(preferred.includes(a.code)),
  )
  return {
    rows,
    counts: {
      animals: s.animals.length,
      due: todo.length,
      followUps: s.gaps.length,
      vaccines: due.length,
      visits: upcoming.length,
      alerts: issues.length,
      output: lower.length,
    },
    feed: f.feedKg,
    water: f.water,
  }
}
export const tiers = {
  Free: { usd: 0, ai: 25, map: 10 },
  Growth: { usd: 19, ai: 60, map: 30 },
  Pro: { usd: 59, ai: 120, map: 60 },
  Enterprise: { usd: null, ai: 200, map: 100 },
}
