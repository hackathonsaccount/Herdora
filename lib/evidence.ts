import { today, type Row } from './common.ts'
import type { Actions } from './one.ts'
import { farmDay, money, totals } from './farm.ts'
import { patterns } from './intelligence.ts'

export async function caseFile(c: Actions, herd: Row[], animals: Row[], ar: boolean) {
  const { uid, all } = c,
    ids = animals.map((a) => a.id),
    binds = ids.map(() => '?').join(',')
  const tr = (en: string, arabic: string) => (ar ? arabic : en)
  const [rows, appointments, tasks, cash, observations] = await Promise.all([
    all(
      "SELECT r.id,r.kind,r.description,r.day,r.animal,r.notes,r.due,EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Follow-up') closed FROM records r JOIN animals a ON r.animal=a.id WHERE a.owner=? AND a.id IN (" +
        binds +
        ") AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction') ORDER BY r.day DESC,r.rowid DESC",
      uid,
      ...ids,
    ),
    all(
      'SELECT ap.animal,v.name,ap.status,ap.start FROM appointments ap JOIN users v ON ap.vet=v.id WHERE ap.farmer=? AND ap.animal IN (' +
        binds +
        ") AND ap.status IN ('Requested','Confirmed','Rescheduled') AND ap.start>=? ORDER BY ap.start",
      uid,
      ...ids,
      new Date().toISOString(),
    ),
    all(
      'SELECT title,due,animal FROM farm_tasks WHERE owner=? AND animal IN (' +
        binds +
        ') AND done IS NULL ORDER BY due',
      uid,
      ...ids,
    ),
    all(
      'SELECT animal,currency,amount FROM cashbook WHERE owner=? AND animal IN (' +
        binds +
        ") AND direction='Expense' AND day>=?",
      uid,
      ...ids,
      today(-29),
    ),
    all(
      "SELECT r.id,r.animal,r.day,r.kind,r.created,r.notes,r.description FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.kind='Observation' AND r.day>=? AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction')",
      uid,
      today(-13),
    ),
  ])
  const signals = patterns(
    observations.map((r) => ({ ...r, notes: JSON.parse(r.notes) })),
    herd,
  )
  const roster = new Map(herd.map((a) => [a.id, a]))
  const subjects = animals.map((a) => {
    const own = (r: Row) => r.animal === a.id
    const history = rows.filter(own)
    const notes = history.filter((r) => r.kind === 'Observation')
    const recent = notes.filter((r) => r.day >= today(-6)).length,
      previous = notes.filter((r) => r.day < today(-6) && r.day >= today(-13)).length
    const weights = history
      .filter((r) => r.kind === 'Weight')
      .map((r) => ({ id: r.id, day: r.day, kg: Number(JSON.parse(r.notes).weight) }))
      .filter((w) => w.kg > 0)
      .slice(0, 12)
      .reverse()
    const latest = weights.at(-1),
      before = weights.at(-2)
    const delta = latest && before ? Number((latest.kg - before.kg).toFixed(2)) : null
    const due = [
      ...tasks.filter(own),
      ...history
        .filter((r) => r.due && !r.closed)
        .map((r) => ({ title: r.kind + ' · ' + r.description, due: r.due })),
    ].sort((a, b) => a.due.localeCompare(b.due))
    const matches = signals.filter((p) => p.evidence.some((r) => r.animal === a.id))
    const signal = matches.find((p) => p.flag) || matches[0]
    const peers = (signal?.evidence || []).map((n) => {
      const b = roster.get(n.animal)!
      return {
        name: b.name,
        tag: b.tag,
        id: b.id,
        date: n.day,
        description: n.description.slice(0, 180),
        record: n.id,
      }
    })
    const visit = appointments.find(own)
    const spend = cash.filter(own)
    const activity = notes[0]
    const report = [
      a.name + ' · ' + a.tag + ' · ' + a.status,
      activity
        ? activity.day + ' · ' + activity.description.slice(0, 190)
        : tr('No observation recorded.', 'لا توجد ملاحظات.'),
      signal && peers.length > 1
        ? tr(
            signal.count +
              ' ' +
              a.species.toLowerCase() +
              ' in ' +
              a.herd +
              ' with ' +
              signal.category.toLowerCase() +
              ' notes in three days, compared with ' +
              signal.previous +
              ' in the previous three.',
            signal.count +
              ' حيوانات لها ملاحظات مشابهة خلال ٣ أيام مقابل ' +
              signal.previous +
              ' سابقاً.',
          )
        : null,
      visit
        ? tr('Existing visit', 'موعد حالي') +
          ' · ' +
          visit.status +
          ' · ' +
          visit.name +
          ' · ' +
          visit.start.slice(0, 10)
        : tr('No open visit on the calendar.', 'لا يوجد موعد قادم.'),
      due[0]
        ? tr('Next due', 'الاستحقاق التالي') + ' · ' + due[0].due + ' · ' + due[0].title
        : null,
    ]
      .filter(Boolean)
      .join('\n')
    return {
      id: a.id,
      name: a.name,
      tag: a.tag,
      herd: a.herd,
      species: a.species,
      status: a.status,
      recent,
      previous,
      weights,
      delta,
      visit,
      due: due.slice(0, 4),
      spending: spend.length ? totals(spend) : null,
      signal: signal
        ? {
            count: signal.count,
            previous: signal.previous,
            category: signal.category,
            total: signal.total,
            flag: signal.flag,
            days: signal.days,
            peers: peers.slice(0, 12),
          }
        : null,
      history: history
        .slice(0, 5)
        .map((r) => ({
          id: r.id,
          day: r.day,
          kind: r.kind,
          description: r.description.slice(0, 300),
        })),
      subject: activity?.description?.slice(0, 600) || '',
      report,
    }
  })
  return subjects
}

export async function modelSpend(c: Actions, a: Row | null, s: string, ar: boolean) {
  const tr = (en: string, arabic: string) => (ar ? arabic : en)
  const zone = c.me.profile.zone || 'UTC'
  const last = /last week|الأسبوع الماضي/i.test(s) ? 7 : 0
  const month = /month|30 days|شهر/i.test(s)
  const period = month ? 30 : 7
  const to = farmDay(zone, -last),
    from = farmDay(zone, 1 - period - last)
  const percent = s.match(/(\d+(?:\.\d{1,2})?)\s*[%٪]/)
  if (percent && Number(percent[1]) > 1000)
    return { answer: tr('Choose a smaller percentage.', 'اختر نسبة أصغر.') }
  const rate =
    (percent ? Number(percent[1]) : 0) *
    (/decrease|lower|fall|drop|less|cheaper|down|انخفاض|ينخفض/i.test(s) ? -1 : 1)
  if (rate < -100)
    return { answer: tr('A decrease cannot exceed 100%.', 'لا يمكن أن يتجاوز الانخفاض ١٠٠٪.') }
  const rows = await c.all(
    "SELECT currency,day,amount,memo FROM cashbook WHERE owner=? AND category='Feed' AND direction='Expense' AND day BETWEEN ? AND ? AND (? IS NULL OR animal=?) ORDER BY day DESC",
    c.uid,
    farmDay(zone, 1 - period * 2 - last),
    to,
    a?.id || null,
    a?.id || null,
  )
  const lines = Array.from(new Set(rows.map((x) => x.currency))).map((currency) => {
    const group = rows.filter((x) => x.currency === currency)
    const sum = (recent: boolean) =>
      group.filter((x) => x.day >= from === recent).reduce((n, r) => n + r.amount, 0)
    const base = sum(true),
      prior = sum(false),
      change = Math.round((base * rate) / 100)
    return {
      currency,
      base,
      prior,
      change,
      scenario: base + change,
      count: group.filter((x) => x.day >= from).length,
    }
  })
  const summary = lines
    .map(
      (l) =>
        (!l.count ? tr('No recent entries', 'لا توجد قيود حديثة') : money(l.base, l.currency)) +
        ' · ' +
        tr('prior period ', 'الفترة السابقة ') +
        money(l.prior, l.currency) +
        (percent && l.count
          ? '\n' +
            (rate > 0 ? '+' : '') +
            rate +
            '% → ' +
            money(l.scenario, l.currency) +
            ' (' +
            (l.change > 0 ? '+' : '') +
            money(l.change, l.currency) +
            ')'
          : ''),
    )
    .join('\n')
  return {
    scenario: { lines, rate, from, to, period, last },
    answer:
      (a ? a.name + ' · ' : '') +
      from +
      ' → ' +
      to +
      ' · ' +
      tr('Feed', 'العلف') +
      '\n' +
      (summary || tr('No matching feed expenses.', 'لا توجد مصاريف للعلف.')) +
      (percent
        ? '\n' +
          tr(
            'Illustration at the same quantity. Only logged costs are included.',
            'مثال مع ثبات الكمية والتكاليف المسجلة فقط.',
          )
        : ''),
    items: rows
      .slice(0, 6)
      .map((r) => ({
        label: r.day + ' · ' + r.memo,
        detail: money(r.amount, r.currency),
        link: 'cashbook',
      })),
  }
}
