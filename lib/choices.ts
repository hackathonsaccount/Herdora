import { type Row, today } from './common.ts'
import { currencies, farmDay, money } from './farm.ts'
import { supplies, vetMatches } from './connect.ts'
import type { Actions } from './one.ts'

const plus = (base: string, n: number) =>
  new Date(Date.parse(base) + n * 86400000).toISOString().slice(0, 10)
const dayWords = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
export function requestedDay(s: string, base: string) {
  const iso = s.match(/\b\d{4}-\d\d-\d\d\b/)?.[0]
  if (iso) return iso
  if (/day after tomorrow|بعد غد/i.test(s)) return plus(base, 2)
  if (/tomorrow|غد/i.test(s)) return plus(base, 1)
  if (/today|tonight|اليوم/i.test(s)) return base
  const n = s.match(/\b(?:in|within|next) (\d{1,3}) days?\b/i)
  if (n) return plus(base, Number(n[1]))
  const i = dayWords.findIndex((d) => s.toLowerCase().includes(d))
  if (i < 0) return ''
  const delta = (i - new Date(base).getUTCDay() + 7) % 7
  return plus(base, delta || (/next /i.test(s) ? 7 : 0))
}
function budget(s: string) {
  const match = s.match(
    /(less than|under|below|at most|up to|no more than|budget(?: of)?|maximum(?: of)?|max|بحد أقصى|أقل من)\s*(\$|[a-z]{3}|€|£)?\s*(\d+(?:\.\d{1,2})?)(?![\d.,]\d)\s*([A-Za-z]{3}\b)?/i,
  )
  if (!match) return
  const unit = (match[2] || match[4] || '').toUpperCase()
  return {
    value: Math.round(Number(match[3]) * 100),
    exclusive: /less than|under|below|أقل من/i.test(match[1]),
    currency:
      unit === '$'
        ? 'USD'
        : unit === '€'
          ? 'EUR'
          : unit === '£'
            ? 'GBP'
            : currencies.includes(unit)
              ? unit
              : match[2]
                ? 'unknown'
                : '',
  }
}
function affordable(amount: number, currency: string, cap: ReturnType<typeof budget>) {
  return (
    !cap ||
    ((!cap.currency || currency === cap.currency) &&
      (cap.exclusive ? amount < cap.value : amount <= cap.value))
  )
}
export function localParts(date: string, zone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date(date))
  const f = (type: string) => parts.find((p) => p.type === type)?.value
  return { date: f('year') + '-' + f('month') + '-' + f('day'), hour: Number(f('hour')) }
}
export async function visitChoice(
  c: Actions,
  a: Row | null,
  s: string,
  ar: boolean,
  prior: Row = {},
) {
  const tr = (en: string, arabic: string) => (ar ? arabic : en)
  const zone = c.me.profile.zone || 'UTC',
    base = farmDay(zone)
  const date = requestedDay(s, base) || prior.date || ''
  if (date) c.date(date)
  const cap = budget(s) || prior.cap
  const period = /afternoon|ظهر/i.test(s)
    ? 'afternoon'
    : /morning|صباح/i.test(s)
      ? 'morning'
      : /evening|tonight|مساء/i.test(s)
        ? 'evening'
        : prior.period || ''
  const service = /virtual|online|video|افتراضي/i.test(s)
    ? 'Virtual'
    : /in.person|on.site/i.test(s)
      ? 'In-person'
      : prior.service || ''
  const limit = /\b(by|before|within|next \d+ days)\b/i.test(s)
  const cheapest = /cheap|lowest|least expensive|أرخص/i.test(s)
  const list = await vetMatches(c, a, service + ' ' + s)
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    hourCycle: 'h23',
  })
  const vets = list
    .filter((v) => affordable(v.fee * 100, 'USD', cap))
    .map((v) => {
      const times: string[] = []
      for (const time of v.times) {
        if (date || period) {
          const parts = fmt.formatToParts(new Date(time))
          const f = (type: string) => parts.find((p) => p.type === type)?.value
          const ymd = f('year') + '-' + f('month') + '-' + f('day'),
            hour = Number(f('hour'))
          if (date && (limit ? ymd > date : ymd !== date)) continue
          if (
            (period === 'morning' && hour >= 12) ||
            (period === 'afternoon' && (hour < 12 || hour >= 17)) ||
            (period === 'evening' && hour < 17)
          )
            continue
        }
        times.push(time)
        if (times.length === 40) break
      }
      return { ...v, times }
    })
    .filter((v) => v.times.length)
    .sort(
      (l, r) =>
        (cheapest ? l.fee - r.fee : 0) || l.times[0].localeCompare(r.times[0]) || l.fee - r.fee,
    )
  const filter = [
    service,
    date ? (limit ? '≤ ' : '') + date : '',
    period,
    cap ? (cap.exclusive ? '< ' : '≤ ') + (cap.currency || 'USD') + ' ' + cap.value / 100 : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const best = vets[0]
  const explanation = best
    ? [
        tr(cheapest ? 'Lowest fee' : 'First opening', cheapest ? 'أقل تكلفة' : 'أقرب موعد'),
        best.name,
        new Date(best.times[0]).toLocaleString(ar ? 'ar' : 'en', {
          timeZone: zone,
          dateStyle: 'medium',
          timeStyle: 'short',
        }) +
          ' ' +
          zone,
        money(best.fee * 100, 'USD'),
      ].join(' · ')
    : tr(
        'No available times match. Try a different day, service or budget.',
        'لا توجد مواعيد مطابقة. جرّب يوماً أو خدمة أو ميزانية أخرى.',
      )
  return {
    vets: vets.slice(0, 5),
    visitNote: explanation,
    filter,
    settings: { service, period, date, cap },
    eligible: vets.length,
  }
}
// A relative delivery promise is anchored to the supplier's quote date, never the day it is read.
export function deliveryDay(q: Row) {
  const eta = String(q.eta || '')
    .trim()
    .toLowerCase()
  const base = q.updated?.slice(0, 10)
  if (/^\d{4}-\d\d-\d\d$/.test(eta) && Number.isFinite(Date.parse(eta)) && plus(eta, 0) === eta)
    return eta
  if (!base || !Number.isFinite(Date.parse(base))) return ''
  if (eta === 'today' || eta === 'same day') return base
  if (eta === 'tomorrow' || eta === 'next day') return plus(base, 1)
  const days = eta.match(/^(?:in )?(\d{1,3}) days?$/)
  return days ? plus(base, Number(days[1])) : ''
}
export async function offerChoice(c: Actions, s: string, ar: boolean, prior: Row = {}) {
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const { products, quotes, groups } = await supplies(c, s)
  const cap = budget(s) || prior.cap
  const deadline = requestedDay(s, today()) || prior.deadline || ''
  if (deadline) c.date(deadline)
  const fast = /fastest|soonest|earliest|quickest|أسرع/i.test(s)
  const filter = [
    deadline ? t('By ', 'بحلول ') + deadline + ' UTC' : '',
    cap ? (cap.exclusive ? '< ' : '≤ ') + (cap.currency || '') + ' ' + cap.value / 100 : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const decisions = groups.map(({ best, ranked, difference, second }) => {
    const evaluated = ranked.map((q) => {
      const date = deliveryDay(q)
      const reason = !affordable(q.amount, q.currency, cap)
        ? t('Outside budget or currency', 'خارج الميزانية أو العملة')
        : date && date < today()
          ? t('Reconfirm past ETA', 'تأكد من تاريخ التسليم')
          : (deadline || fast) && !date
            ? t('No dated ETA', 'لا يوجد تاريخ تسليم')
            : deadline && date > deadline
              ? t('Arrives after deadline', 'بعد الموعد المطلوب')
              : ''
      return { id: q.id, business: q.business, amount: q.amount, date, reason }
    })
    const eligible = evaluated
      .filter((o) => !o.reason)
      .sort((a, b) => (fast ? a.date.localeCompare(b.date) : 0) || a.amount - b.amount)
    const pick = eligible[0]
    const alternatives: { label: string; query: string }[] = []
    if (!pick && deadline && cap && (!cap.currency || cap.currency === best.currency)) {
      const withinTime = evaluated
        .filter((e) => e.date && e.date >= today() && e.date <= deadline)
        .sort((a, b) => a.amount - b.amount)[0]
      const withinBudget = evaluated
        .filter((e) => e.date && e.date > deadline && affordable(e.amount, best.currency, cap))
        .sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount)[0]
      const product =
        s.match(/\b(hay|feed|trough|equipment|bedding|grain|straw|fence)\b/i)?.[0] ||
        (/علف/.test(s) ? 'feed' : '')
      const ask = (limit: number, date: string, strict = false) =>
        'Compare ' +
        product +
        ' quotes by ' +
        date +
        (strict ? ' under ' : ' up to ') +
        best.currency +
        ' ' +
        (limit / 100).toFixed(2)
      if (withinTime)
        alternatives.push({
          label:
            t('Keep the date. Allow ', 'احتفظ بالموعد وارفع الحد إلى ') +
            money(withinTime.amount, best.currency),
          query: ask(withinTime.amount, deadline),
        })
      if (withinBudget)
        alternatives.push({
          label:
            t('Keep the budget. Accept delivery by ', 'احتفظ بالميزانية واقبل التوصيل قبل ') +
            withinBudget.date,
          query: ask(cap.value, withinBudget.date, cap.exclusive),
        })
    }
    const reason = !pick
      ? t('No offer meets all your conditions.', 'لا يوجد عرض يلبي جميع الشروط.')
      : fast
        ? t('Earliest stated delivery', 'أقرب موعد تسليم')
        : t('Lowest eligible delivered price', 'أقل إجمالي مؤهل')
    const detail = pick
      ? pick.business +
        ' · ' +
        money(pick.amount, best.currency) +
        (pick.amount > best.amount
          ? t(' · extra cost ', ' · تكلفة إضافية ') +
            money(pick.amount - best.amount, best.currency)
          : difference
            ? t(' · difference vs ', ' · الفرق عن ') +
              second!.business +
              ' ' +
              money(difference, best.currency)
            : t(' · equal price', ' · نفس السعر'))
      : ''
    return {
      alternatives,
      title: best.title + ' · ' + best.qty + ' × ' + best.unit,
      currency: best.currency,
      reason,
      detail,
      pick: pick?.id,
      evaluated,
    }
  })
  const n = new Set(products.map((x) => x.supplier)).size
  const note = decisions.length
    ? decisions
        .map(
          (d) =>
            d.title +
            '\n' +
            d.reason +
            (d.detail ? ' · ' + d.detail : '') +
            (d.alternatives.length ? '\n' + d.alternatives.map((x) => x.label).join(' · ') : ''),
        )
        .join('\n')
    : t(
        'A comparison needs two different suppliers quoting the same product, unit, quantity and currency with delivery included.',
        'للمقارنة اطلب عرضين لنفس المنتج والوحدة والكمية والعملة يشملان التوصيل.',
      )
  const summary = t(
    n +
      ' supplier' +
      (n === 1 ? '' : 's') +
      ' · ' +
      products.length +
      ' listed · ' +
      quotes.length +
      ' open quote' +
      (quotes.length === 1 ? '' : 's'),
    n + ' مورد · ' + products.length + ' منتج · ' + quotes.length + ' عرض',
  )
  return {
    products: products.slice(0, 10),
    quotes: quotes.slice(0, 12),
    decisions: decisions.slice(0, 5),
    offerFilter: filter,
    offerNote: summary + '\n' + note,
    settings: { deadline, cap },
    sample:
      !!c.scope &&
      !groups.length &&
      /feed|hay|علف/i.test(s) &&
      !products.some((r) => r.supplier === 'hay-' + c.uid),
  }
}
