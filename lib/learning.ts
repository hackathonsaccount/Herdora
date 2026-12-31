import type { Check, Reading } from './daily.ts'
import type { Row } from './common.ts'
import { moveDay } from './resources.ts'
import { r2 } from './whole.ts'

type ErrorPoint = { day: string; actual: number; expected: number; error: number; demand: number }
function offset(past: ErrorPoint[]) {
  const x = past.map((p) => p.error / p.demand).sort((a, b) => a - b)
  const mid = Math.floor(x.length / 2)
  return Math.min(0.25, Math.max(-0.25, (x[mid] + x[Math.floor((x.length - 1) / 2)]) / 2))
}

// Only a saved, unchanged link with consecutive, unconstrained readings is comparable.
// Positive error means less stock remained than expected. This is not a causal estimate.
export function assess(history: Check[], flow: Row, day: string, name: string) {
  const points: ErrorPoint[] = []
  const byDay = new Map<string, Check>()
  for (const h of history) {
    if (
      h.day > day ||
      h.day < moveDay(day, -30) ||
      h.revision <= (byDay.get(h.day)?.revision ?? -1)
    )
      continue
    byDay.set(h.day, h)
  }
  const get = (h?: Check) => h?.readings.find((r) => r.resource === flow.resource)
  const same = (r: Reading) => r.name === name && r.source === flow.id && r.unit === flow.unit
  let skipped = 0
  for (const d of [...byDay.keys()].sort()) {
    const curr = get(byDay.get(d)),
      prev = get(byDay.get(moveDay(d, -1)))
    if (!curr || !prev) continue
    const { demand, expectedClose: expected } = prev
    if (
      !same(prev) ||
      !same(curr) ||
      prev.incoming ||
      curr.received ||
      !demand ||
      demand <= 0 ||
      !expected ||
      expected <= 0 ||
      curr.amount <= 0 ||
      curr.amount > prev.amount ||
      ![demand, expected, prev.amount, curr.amount].every(Number.isFinite) ||
      Math.abs(prev.amount - demand - expected) > 0.011
    ) {
      skipped++
      continue
    }
    points.push({
      day: d,
      expected,
      actual: curr.amount,
      demand,
      error: r2(expected - curr.amount),
    })
  }
  // Walk forward: each correction uses strictly older comparisons. Require 3 unseen days.
  const trials = points.slice(3).map((p, i) => {
    const rate = Math.round(offset(points.slice(0, 3 + i)) * 1000) / 1000
    const prediction = Math.max(0, r2(p.expected - p.demand * rate))
    return {
      ...p,
      rate,
      prediction,
      original: Math.abs(p.error),
      adjusted: Math.abs(prediction - p.actual),
    }
  })
  const average = (key: 'original' | 'adjusted') =>
    trials.length ? r2(trials.reduce((n, t) => n + t[key], 0) / trials.length) : 0
  const original = average('original'),
    adjusted = average('adjusted')
  const ready = trials.length >= 3
  const rate = ready ? Math.round(offset(points) * 1000) / 1000 : 0
  const better = ready && original > 0 && adjusted <= 0.9 * original && rate !== 0
  return { points, trials, skipped, ready, better, original, adjusted, rate }
}

// A separate sensitivity test. Never modify recorded amounts, planned orders or pump availability.
export function replay(flow: Row, rate: number) {
  if (flow.blocked || !Number.isFinite(rate) || Math.abs(rate) > 0.25) return null
  let stock = flow.opening,
    gap = 0,
    first = ''
  for (const d of flow.daily) {
    stock = r2(stock + d.incoming - r2(d.demand * (1 + rate)))
    if (stock < 0) {
      if (!first) first = d.day
      gap = r2(gap - stock)
      stock = 0
    }
  }
  return { stock, gap, first }
}

// Educational example for the practice view only. Never used for farm answers or storage.
export function illustration(flow: Row, day: string, name: string): Check[] {
  const demand = Math.max(10, Math.round(flow.need / 7))
  let amount = demand * 12
  return [0, 1.1, 1.08, 1.12, 1.11, 1.1, 1.08, 1.12].map((k, i) => {
    amount = r2(amount - k * demand)
    return {
      day: moveDay(day, i - 7),
      revision: i + 1,
      note: '',
      at: '',
      readings: [
        {
          resource: flow.resource,
          source: flow.id,
          unit: flow.unit,
          name,
          amount,
          demand,
          incoming: 0,
          expectedClose: r2(amount - demand),
        },
      ],
    }
  })
}

export function unitComparison(a: Row, b: Row, qtyA: number, qtyB: number) {
  if (
    !a?.id ||
    !b?.id ||
    a.id === b.id ||
    a.currency !== b.currency ||
    a.category !== b.category ||
    a.direction !== 'Expense' ||
    b.direction !== 'Expense' ||
    a.day > b.day ||
    ![a.amount, b.amount, qtyA, qtyB].every((n) => Number.isFinite(n) && n > 0)
  )
    return null
  const before = a.amount / 100 / qtyA,
    after = b.amount / 100 / qtyB
  if (
    ![before, after, before * qtyB, after / before].every(
      (n) => n > 0 && Number.isFinite(n) && n < Number.MAX_SAFE_INTEGER / 10000,
    )
  )
    return null
  return {
    before,
    after,
    delta: r2((before - after) * qtyB),
    change: r2((after / before - 1) * 100),
  }
}

// Replay arrivals against accessible demand. Pump-blocked volume stays blocked.
export function tryDelivery(flow: Row, day: string, quantity: number, delay: number) {
  if (!Number.isFinite(quantity) || quantity < 0 || !Number.isInteger(delay) || delay < 0)
    return null
  const arrival = moveDay(day, delay)
  let stock = flow.opening,
    short = 0,
    below = '',
    first = ''
  for (const d of flow.daily) {
    stock = r2(stock + d.incoming + (arrival === d.day ? quantity : 0) - r2(d.demand - d.blocked))
    if (stock < 0) {
      short = r2(short - stock)
      stock = 0
      first ||= d.day
    }
    if (stock < flow.reserve) below ||= d.day
  }
  return { arrival, short, stock, first, below, blocked: flow.blocked }
}
