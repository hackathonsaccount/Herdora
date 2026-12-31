import type { Row } from './common.ts'

// A percentage is meaningful only together with its quantity and direction.
// Ask for clarification when the seven-day model cannot represent the request.
export function readScenario(query: string, initial: Row): Row | null {
  const s = query
    .replace(/[٠-٩]/g, (n) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
    .replace(/\bpercent\b|بالمئة|بالمائة/gi, '%')
    .replace(/٪/g, '%')
  if (!s.includes('%')) return initial
  const result = { ...initial }
  const seen = new Set<string>()
  const parts = s.split(/\s+(?:and|while|but|with|plus)\s+|[,،;]|\s+و(?=سعر|الماء|المياه|العلف)/i)
  if (
    parts.some(
      (part, i) =>
        i < parts.length - 1 &&
        !part.includes('%') &&
        /water|feed|irrigat|drought|علف|ماء|مياه/i.test(part),
    )
  )
    return null
  for (const clause of parts.filter((x) => x.includes('%'))) {
    const values = [...clause.matchAll(/(\d+(?:[.٫]\d+)?)\s*%/g)]
    if (values.length !== 1 || clause.split('%').length !== 2 || !/^\d{1,3}$/.test(values[0][1]))
      return null
    const value = Number(values[0][1])
    const less =
      /[-−]\s*\d|decreas|reduc|falls?|fell|drop|declin|less|down|lower|cut|loss|انخفاض|نقص|أقل|تنخفض/i.test(
        clause,
      )
    const more = /[+]\s*\d|increas|rise|rising|grow|more|higher|زياد|ارتفاع|يزداد/i.test(clause)
    const supply = /supply|stock|storage|reserve|إمداد|مخزون/i.test(clause)
    const drought = /drought|جفاف/i.test(clause)
    const feed = /feed|علف/i.test(clause)
    const water = /water|heat|مياه|ماء|حر/i.test(clause)
    if (
      value > 100 ||
      (more && less) ||
      (feed && (water || drought || supply)) ||
      /(?:irrigat|animal|herd size|livestock|expand|yield|feed (?:use|intake|consumption|demand))/.test(
        clause.toLowerCase(),
      )
    )
      return null
    if ((supply && !less && !drought) || (less && !supply && !drought)) return null
    const key = feed ? 'feed' : drought || supply ? 'drought' : water ? 'heat' : ''
    if (!key || seen.has(key)) return null
    result[key] = value
    seen.add(key)
  }
  return result
}
