import { today, type Row } from './common.ts'
import { money } from './farm.ts'
import { patterns } from './intelligence.ts'
import { supplies } from './connect.ts'
import type { Actions } from './one.ts'

export async function morning(c: Actions, herd: Row[], day: string, ar: boolean) {
  const { all, uid } = c
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const [notes, tasks, care, visits, market, expenses] = await Promise.all([
    all(
      "SELECT r.id,r.day,r.kind,r.created,r.animal,r.notes FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.kind IN ('Observation','Correction') AND r.day>=?",
      uid,
      today(-13),
    ),
    all(
      'SELECT t.title label,t.due detail,t.animal FROM farm_tasks t WHERE owner=? AND t.done IS NULL AND t.due<=? ORDER BY t.due',
      uid,
      day,
    ),
    all(
      "SELECT a.name||' · '||r.kind label,r.due detail,r.animal FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.due<=? AND r.due IS NOT NULL AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Follow-up') ORDER BY r.due",
      uid,
      today(),
    ),
    all(
      "SELECT a.id,a.name,a.tag,ap.status,ap.start FROM animals a LEFT JOIN appointments ap ON a.id=ap.animal AND ap.farmer=a.owner AND ap.status IN ('Requested','Confirmed','Rescheduled') AND ap.start>=? WHERE a.owner=? AND a.status='Needs attention' ORDER BY ap.start,a.tag",
      new Date().toISOString(),
      uid,
    ),
    supplies(c, 'feed'),
    all(
      "SELECT currency,sum(CASE WHEN day>=? THEN amount ELSE 0 END) recent,sum(CASE WHEN day<? THEN amount ELSE 0 END) prior FROM cashbook WHERE owner=? AND direction='Expense' AND category='Feed' AND day BETWEEN ? AND ? GROUP BY currency",
      today(-6),
      today(-6),
      uid,
      today(-13),
      today(),
    ),
  ])
  const flags = patterns(
    notes.map((r) => ({ ...r, notes: JSON.parse(r.notes) })),
    herd,
  ).filter((p) => p.flag)
  const work = [...care, ...tasks].sort((a, b) => a.detail.localeCompare(b.detail))
  const open = visits.filter((a) => !a.status)
  const items = [
    ...flags.slice(0, 2).map((p) => ({
      label: p.herd + ' · ' + p.category,
      detail: t(
        p.count + ' animals in 3 days, previously ' + p.previous + '. Review the notes.',
        p.count + ' حيوانات خلال ٣ أيام. راجع الملاحظات.',
      ),
      link: 'intelligence',
    })),
    ...work.slice(0, 3).map((w) => ({
      label: w.label,
      detail: t('Due ', 'الموعد ') + w.detail,
      link: w.animal ? 'animals/' + w.animal : 'tasks',
    })),
    ...open.slice(0, 2).map((a) => ({
      label: a.name + ' · ' + a.tag,
      detail: t(
        'Flagged for attention with no upcoming visit. Review history.',
        'بحاجة إلى متابعة ولا يوجد موعد قادم.',
      ),
      link: 'animals/' + a.id,
    })),
    ...market.groups.slice(0, 1).map(({ best, difference }) => ({
      label: best.title + ' · ' + best.business,
      detail:
        t('Delivered total ', 'الإجمالي ') +
        money(best.amount, best.currency) +
        t(' · difference ', ' · الفرق ') +
        money(difference, best.currency),
      link: 'market?view=requests',
    })),
    ...expenses.map((e) => ({
      label: t('Feed · last 7 days (UTC)', 'العلف · آخر ٧ أيام'),
      detail:
        money(e.recent, e.currency) +
        t(' · previous week ', ' · الأسبوع السابق ') +
        money(e.prior, e.currency),
      link: 'cashbook',
    })),
  ]
  const answer = t(
    work.length +
      ' tasks or care dates due · ' +
      open.length +
      ' flagged animals without a scheduled or requested visit · ' +
      flags.length +
      ' herd patterns to review',
    work.length +
      ' مهام مستحقة · ' +
      open.length +
      ' حيوانات تحتاج المتابعة دون موعد · ' +
      flags.length +
      ' إشارات قطيع',
  )
  return { answer, items }
}
