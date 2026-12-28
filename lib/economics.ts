// Integer cents per transaction. Refunded orders return the selling fee,
// while the hypothetical processing and support costs still apply.
export type MarketInputs = {
  orders: number
  ticket: number
  rate: number
  processing: number
  support: number
  refunds: number
  fixed: number
  monthly: number
}
export function economics(x: MarketInputs) {
  const n = Math.floor(x.orders),
    ticket = Math.round(100 * x.ticket)
  const returned = Math.min(n, Math.round((n * x.refunds) / 100))
  const settled = n - returned
  const volume = settled * ticket
  const fees = settled * Math.round((ticket * x.rate) / 100)
  const variable = n * (Math.round((ticket * x.processing) / 100) + Math.round(x.support * 100))
  const fixed = Math.round(x.fixed * 100),
    monthly = Math.round(x.monthly * 100)
  const net = fees - variable - fixed
  const cover = monthly > 0 ? Math.max(0, Math.ceil(-net / monthly)) : null
  return {
    volume,
    fees,
    returned,
    variable,
    net,
    cover,
    margin: fees - variable,
    breakEven: volume ? (100 * variable) / volume : null,
    perOrder: n ? (fees - variable) / n : null,
  }
}
export function roi(x: {
  cases: number
  minutes: number
  hour: number
  fee: number
  orders: number
  difference: number
}) {
  const time = Math.round(((x.cases * x.minutes) / 60) * x.hour * 100),
    delivery = Math.round(x.orders * x.difference * 100),
    fee = Math.round(x.fee * 100),
    net = time + delivery - fee
  return {
    time,
    delivery,
    net,
    percent: fee ? Math.round((net / fee) * 100) : null,
    breakEven:
      fee <= delivery
        ? 0
        : x.hour && x.cases
          ? Math.ceil(((fee - delivery) * 0.6) / (x.hour * x.cases))
          : null,
  }
}
export function runway(x: {
  start: number
  acquired: number
  churn: number
  monthly: number
  service: number
  acquisition: number
  overhead: number
}) {
  let active = x.start,
    cumulative = 0
  return Array.from({ length: 12 }, (_, i) => {
    active = active * (1 - x.churn / 100) + x.acquired
    const revenue = Math.round(active * x.monthly * 100)
    const net =
      revenue - Math.round(100 * (active * x.service + x.acquired * x.acquisition + x.overhead))
    cumulative += net
    return { month: i + 1, active, revenue, net, cumulative }
  })
}

// Value of recovered staff time, kept separate from practice revenue and cash flow.
export function callbackValue(visits: number, minutes: number, hourly: number, fee: number) {
  const hours = (visits * minutes) / 60
  const timeCents = Math.round((visits * minutes * hourly * 100) / 60)
  const costCents = Math.round(fee * 100)
  return {
    hours,
    timeCents,
    netCents: timeCents - costCents,
    seconds:
      fee === 0 ? 0 : visits * hourly > 0 ? Math.ceil((3600 * fee) / (visits * hourly)) : null,
  }
}
