// Each quantity belongs to one resource. Never convert between kg, litres and bales.
export const units = ['kg', 'L', 'bales', 'bags', 'units'] as const
export type Resource = {
  id: string
  name: string
  unit: string
  date: string
  stock: number
  daily: number
  lead: number
  reserve: number
  loads: { date: string; amount: number }[]
}
export type Variant = { delay: number; change: number; days: number }
export const baseVariant: Variant = { delay: 0, change: 0, days: 30 }
export const moveDay = (date: string, n: number) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10)
export const deltaDays = (date: string, from: string) =>
  Math.round((Date.parse(date) - Date.parse(from)) / 86400000)
const finite = (v: unknown, max: number, lo = 0) =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= max
const dateOk = (s: string) =>
  typeof s === 'string' &&
  /^20\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  moveDay(s, 0) === s
export function validResources(rows: Resource[], day: string) {
  return (
    Array.isArray(rows) &&
    rows.length <= 12 &&
    new Set(rows.map((x) => x?.id)).size === rows.length &&
    new Set(rows.map((x) => String(x?.name).trim().toLowerCase())).size === rows.length &&
    rows.every(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        /^[a-z0-9-]{1,48}$/.test(r.id) &&
        !Object.hasOwn(Object.prototype, r.id) &&
        typeof r.name === 'string' &&
        r.name.trim() === r.name &&
        /^[\p{L}\p{N}][\p{L}\p{N} ._()/+-]{0,47}$/u.test(r.name) &&
        units.some((u) => u === r.unit) &&
        dateOk(r.date) &&
        r.date <= day &&
        finite(r.stock, 1e8) &&
        finite(r.daily, 1e7, 0.01) &&
        [r.lead, r.reserve].every((n) => Number.isInteger(n) && finite(n, 90)) &&
        Array.isArray(r.loads) &&
        r.loads.length <= 12 &&
        r.loads.every(
          (l) =>
            l &&
            dateOk(l.date) &&
            l.date >= r.date &&
            deltaDays(l.date, day) <= 365 &&
            finite(l.amount, 1e8, 0.01),
        ),
    )
  )
}
export function examples(day: string): Resource[] {
  return [
    {
      id: 'hay',
      name: 'Pasture hay',
      unit: 'kg',
      date: day,
      stock: 2880,
      daily: 240,
      lead: 5,
      reserve: 3,
      loads: [
        { date: moveDay(day, 5), amount: 3600 },
        { date: moveDay(day, 21), amount: 1800 },
      ],
    },
    {
      id: 'grain',
      name: 'Grain mix',
      unit: 'kg',
      date: day,
      stock: 2160,
      daily: 90,
      lead: 4,
      reserve: 2,
      loads: [{ date: moveDay(day, 15), amount: 1400 }],
    },
    {
      id: 'water',
      name: 'Water tank',
      unit: 'L',
      date: day,
      stock: 24000,
      daily: 1800,
      lead: 2,
      reserve: 2,
      loads: [
        { date: moveDay(day, 10), amount: 17000 },
        { date: moveDay(day, 20), amount: 19000 },
      ],
    },
  ]
}
const round = (x: number) => Math.round(x * 100) / 100
export function project(r: Resource, day: string, v: Variant = baseVariant) {
  const age = deltaDays(day, r.date)
  const use = round(r.daily * (1 + v.change / 100))
  const daily = Math.max(0.01, use)
  const arriving = new Map<number, number>()
  let unconfirmed = 0
  for (const l of r.loads) {
    const due = deltaDays(l.date, day)
    if (due < 0) {
      unconfirmed++
      continue
    }
    const t = due + v.delay
    arriving.set(t, (arriving.get(t) || 0) + l.amount)
  }
  const opening = Math.max(0, round(r.stock - age * r.daily))
  let onHand = opening,
    missing = 0,
    first = '',
    press = '',
    bridge = 0,
    bridging = false
  const days = Array.from({ length: v.days }, (_, i) => {
    const date = moveDay(day, i),
      incoming = round(arriving.get(i) || 0)
    if (incoming) bridging = false
    const balance = round(onHand + incoming - daily)
    const gap = Math.max(0, -balance)
    onHand = Math.max(0, balance)
    if (!press && (gap > 0 || onHand < round(daily * r.reserve))) press = date
    if (gap && !first) {
      first = date
      bridging = true
    }
    if (bridging) bridge = round(bridge + gap)
    missing = round(missing + gap)
    return { date, incoming, onHand, gap }
  })
  return {
    id: r.id,
    name: r.name,
    unit: r.unit,
    age,
    opening,
    daily,
    first,
    bridge,
    missing,
    press,
    order: press ? moveDay(press, -r.lead) : '',
    unconfirmed,
    days,
    onHand,
    stockDays: Math.floor(opening / daily),
  }
}
export function ranked(rows: Resource[], day: string, v: Variant) {
  return rows
    .map((r) => project(r, day, v))
    .sort(
      (a, b) =>
        (a.first || 'z').localeCompare(b.first || 'z') ||
        (a.order || 'z').localeCompare(b.order || 'z') ||
        a.name.localeCompare(b.name),
    )
}
// Keep only accepted fields when a plan crosses the API boundary.
export const cleanRows = (rows: Resource[]) =>
  rows.map(({ id, name, unit, stock, date, daily, lead, reserve, loads }) => ({
    id,
    name,
    unit,
    stock,
    date,
    daily,
    lead,
    reserve,
    loads: loads.map(({ date, amount }) => ({ date, amount })),
  }))

// Find the most recent comparable count. Never treat a stock increase or a possible receipt as usage.
export function compareCounts(history: Resource[][]) {
  const results: Record<
    string,
    { days: number; from: string; to: string; observed: number; planned: number }
  > = Object.create(null)
  for (const row of history[0] || []) {
    for (const version of history.slice(1)) {
      const prev = version.find((r) => r.id === row.id)
      if (!prev || prev.name !== row.name || prev.unit !== row.unit || prev.date > row.date) break
      if (prev.date === row.date) continue
      const days = deltaDays(row.date, prev.date)
      if (
        days <= 30 &&
        row.stock < prev.stock &&
        ![...row.loads, ...prev.loads].some((l) => l.date >= prev.date && l.date <= row.date)
      ) {
        const observed = round((prev.stock - row.stock) / days)
        if (observed >= 0.01 && observed <= 1e7)
          results[row.id] = { days, from: prev.date, to: row.date, observed, planned: prev.daily }
      }
      break
    }
  }
  return results
}
