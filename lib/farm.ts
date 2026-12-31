import type { Row } from './common.ts'
export const currencies = [
  'USD',
  'AED',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'SAR',
  'INR',
  'PKR',
  'KES',
  'ZAR',
  'EGP',
  'BDT',
  'BRL',
]
export const categoriesCash = [
  'Feed',
  'Equipment',
  'Veterinary',
  'Livestock',
  'Services',
  'Crops',
  'Seed',
  'Fertiliser',
  'Irrigation',
  'Water',
  'Repairs',
  'Fuel','Labour','Production','Livestock sales','Livestock purchases','Infrastructure',
  'Other',
]
export function money(cents: number, currency: string, locale = 'en') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  }).format(cents / 100)
}
export function totals(items: Row[]) {
  const values: Record<string, number> = {}
  for (const row of items) values[row.currency] = (values[row.currency] || 0) + row.amount
  return (
    Object.entries(values)
      .map(([currency, value]) => money(value, currency))
      .join(' · ') || '—'
  )
}
export function farmDay(zone = 'UTC', delta = 0) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (s: string) => parts.find((p) => p.type === s)?.value
  const iso = part('year') + '-' + part('month') + '-' + part('day')
  return new Date(Date.parse(iso) + delta * 86400000).toISOString().slice(0, 10)
}
