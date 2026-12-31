import type { Row } from './common.ts'
import { moveDay, type Resource } from './resources.ts'
import { calculate, presets, r2, type Snapshot } from './whole.ts'

export interface Count {
  resource: string
  amount: number
  // A delivery scheduled for today is either in the count or still expected.
  included?: boolean
}
export interface Reading {
  resource: string
  name: string
  unit: string
  amount: number
  expectedClose: number | null
  incoming: number
  demand: number | null
  source: string
  received?: boolean
}
export interface Check {
  day: string
  at: string
  readings: Reading[]
  note: string
  revision: number
}
export function applyCounts(rows: Resource[], counts: Count[], day: string): Resource[] {
  return rows.map((row) => {
    const match = counts.find((c) => c.resource === row.id)
    if (!match) return row
    return {
      ...row,
      date: day,
      stock: match.amount,
      loads: row.loads.filter((l) => l.date > day || (l.date === day && match.included === false)),
    }
  })
}

// Store the actual baseline used at check time. Later edits never rewrite old forecasts.
export function readings(s: Snapshot, reviewed: string[]): Reading[] {
  const { flows } = calculate(s, presets.normal)
  return s.resources
    .filter((r) => reviewed.includes(r.id))
    .map((r) => {
      const flow = flows.find((x) => x.resource === r.id)
      const first = flow?.daily[0]
      return {
        resource: r.id,
        name: r.name,
        unit: r.unit,
        amount: r.stock,
        expectedClose: first?.stock ?? null,
        incoming: first?.incoming ?? 0,
        demand: first?.demand ?? null,
        source: flow?.id ?? '',
      }
    })
}

// Count variance is not a consumption measurement. Skip unmatched days, new links and
// expected deliveries. Compare each resource once per day, after any corrections.
export function variances(history: Check[]) {
  return history.flatMap((check) => {
    const prior = history.find((h) => h.day === moveDay(check.day, -1))
    if (!prior) return []
    return check.readings.flatMap((r) => {
      const p = prior.readings.find(
        (x) =>
          x.resource === r.resource &&
          x.unit === r.unit &&
          x.source === r.source &&
          x.name === r.name,
      )
      if (!p || p.expectedClose === null || p.incoming || r.received || !r.source) return []
      return [
        {
          day: check.day,
          name: r.name,
          unit: r.unit,
          expected: p.expectedClose,
          observed: r.amount,
          difference: r2(r.amount - p.expectedClose),
        },
      ]
    })
  })
}

export function projectionLink(view: string, scenario: Row, strategy = 1, kind = '') {
  const query = new URLSearchParams({ view, strategy: String(strategy) })
  if (kind) query.set('kind', kind)
  for (const key of Object.keys(presets.normal)) query.set(key, String(scenario[key]))
  return '/farmer/dashboard?' + query.toString()
}
