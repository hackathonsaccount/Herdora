import { farmDay } from './farm.ts'
import { today, type Row } from './common.ts'
import type { Actions } from './one.ts'

// Compare equal windows using one observation per animal in each category.
// Scheduled work is an administrative signal, never an assessment of health.
export async function coverage(c: Actions, herd: Row[], ar: boolean, group?: string[]) {
  const tr = (en: string, arabic: string) => (ar ? arabic : en)
  const start = today(-6),
    prior = today(-13),
    end = today(),
    through = today(6),
    localEnd = farmDay(c.me.profile.zone || 'UTC', 6)
  const [notes, actions] = await Promise.all([
    c.all(
      "SELECT r.id,r.day,r.animal,r.description,json_extract(r.notes,'$.category') category FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.kind='Observation' AND r.day BETWEEN ? AND ? AND json_extract(r.notes,'$.closes') IS NULL AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction') ORDER BY r.day DESC,r.rowid DESC",
      c.uid,
      prior,
      end,
    ),
    c.all(
      "SELECT animal,'Task' kind,due AS day FROM farm_tasks WHERE owner=? AND animal IS NOT NULL AND done IS NULL AND due<=? UNION ALL SELECT animal,status,substr(start,1,10) FROM appointments WHERE farmer=? AND status IN ('Requested','Confirmed','Rescheduled') AND start>=? AND substr(start,1,10)<=? UNION ALL SELECT animal,'Care date',r.due FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.kind IN ('Consultation','Observation') AND r.due IS NOT NULL AND r.due<=? AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation IN ('Follow-up','Correction')) ORDER BY day",
      c.uid,
      localEnd,
      c.uid,
      new Date().toISOString(),
      through,
      c.uid,
      through,
    ),
  ])
  const roster = new Map(herd.map((x) => [x.id, x]))
  const recent = notes.filter((n) => n.day >= start)
  const current = new Set(recent.map((n) => n.animal)),
    before = new Set(notes.filter((n) => n.day < start).map((n) => n.animal))
  const ids = group ? group.filter((id) => roster.has(id)) : [...current]
  const scheduled = new Map<string, Row>(),
    latest = new Map<string, Row>()
  for (const n of actions) if (!scheduled.has(n.animal)) scheduled.set(n.animal, n)
  for (const n of recent) if (!latest.has(n.animal)) latest.set(n.animal, n)
  const gaps = ids.filter((id) => !scheduled.has(id))
  const members = gaps.slice(0, 12).map((id) => {
    const { name, tag } = roster.get(id)!
    return { id, name, tag }
  })
  const categories = Array.from(new Set(notes.map((x) => x.category || 'Other')))
    .map((label) => {
      const rows = notes.filter((n) => (n.category || 'Other') === label)
      const count = (now: boolean) =>
        new Set(rows.filter((n) => n.day >= start === now).map((n) => n.animal)).size
      return { label, current: count(true), previous: count(false) }
    })
    .sort((a, b) => b.current - b.previous - (a.current - a.previous) || b.current - a.current)
  const items = [...gaps, ...ids.filter((id) => scheduled.has(id))].slice(0, 12).map((id) => {
    const animal = roster.get(id)!,
      n = latest.get(id),
      task = scheduled.get(id)
    return {
      label: animal.name + ' · ' + animal.tag + ' · ' + animal.herd,
      detail: [
        n ? n.day + ' · ' + n.description.slice(0, 130) : '',
        task
          ? task.kind + ' · ' + task.day
          : tr(
              'No matching task, care date or visit in this window',
              'لا توجد مهمة أو متابعة أو زيارة قادمة',
            ),
      ]
        .filter(Boolean)
        .join(' · '),
      link: 'animals/' + id,
    }
  })
  const heading = group
    ? tr(
        'Rechecked ' + ids.length + ' animals from your review.',
        'تمت مراجعة ' + ids.length + ' حيوانات.',
      )
    : start +
      ' → ' +
      end +
      ' UTC\n' +
      tr(
        current.size +
          ' animals with observations this week, ' +
          before.size +
          ' in the previous seven days.',
        'حيوانات لها ملاحظات هذا الأسبوع ' +
          current.size +
          '، في الأسبوع السابق ' +
          before.size +
          '.',
      )
  const note = tr(
    gaps.length +
      ' of ' +
      ids.length +
      ' have no open reminder, observation or consultation follow-up, or visit through ' +
      through +
      ' UTC. Includes overdue work. Routine vaccinations are counted separately in Reminders. Farm tasks use local dates through ' +
      localEnd +
      '.',
    'بدون تذكير أو موعد خلال سبعة أيام بما فيها المتأخر ' + gaps.length + ' من ' + ids.length + '.',
  )
  return {
    topic: 'coverage',
    intent: 'check_followups',
    link: 'tasks',
    answer: [
      heading,
      ids.length ? note : '',
      ids.length > 12
        ? tr(
            'Showing the first 12, starting with those without plans.',
            'عرض أول ١٢، بدءاً بمن ليست لها خطة.',
          )
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
    steps: [tr('Observations', 'ملاحظات'), tr('Open work', 'المتابعة'), tr('Visits', 'الزيارات')],
    items,
    coverage: { total: ids.length, pending: gaps.length, categories: group ? [] : categories },
    members,
    focus: { group: members.map((x) => x.id), category: 'Follow-up' },
  }
}
