import { type Row, today } from './common.ts'
export function validQuote(q: Row) {
  return (
    q.stock !== 'Out of stock' &&
    q.state === 'Quoted' &&
    q.amount > 0 &&
    (!q.expires || q.expires >= today()) &&
    q.listingState === 'Listed' &&
    ['Demo', 'Verified'].includes(q.supplierState)
  )
}
export function comparisons(quotes: Row[]) {
  const groups = new Map<string, Row[]>()
  for (const q of quotes.filter(validQuote)) {
    if (q.shipping == null) continue
    const key = JSON.stringify([
      q.category,
      q.title.trim().toLowerCase(),
      q.unit.trim().toLowerCase(),
      q.qty,
      q.currency,
    ])
    groups.set(key, [...(groups.get(key) || []), q])
  }
  return Array.from(groups.values())
    .map((group) => {
      const ranked = group.sort((a, b) => a.amount - b.amount)
      const best = ranked[0],
        second = ranked.find((r) => r.supplier !== best.supplier)
      return { ranked, best, second, difference: second ? second.amount - best.amount : 0 }
    })
    .filter((g) => g.second)
}
