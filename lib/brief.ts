import type { Actions } from './one.ts'
import { today, type Row } from './common.ts'
import { coverage } from './coverage.ts'
import { outlook } from './models.ts'
import { ranked, baseVariant, type Variant } from './resources.ts'
import { resourceData } from './resource-api.ts'
import { farmDay } from './farm.ts'

export const reviewRequest =
  /\b(?:case (?:review|brief|file)|review (?:the )?case|what changed (?:for|with)|compare (?:her|him|it) (?:with|to) (?:the |her |his )?(?:herd|group)|explain (?:the )?(?:alert|increase)|why (?:is|was) .+ flagged|who needs attention first)\b|ملخص الحالة|مراجعة حالة|ما الذي تغير|قارنها بالقطيع/i
const resources =
  /\b(resources?|all supplies|stock risks?|supply risks?|which .*(?:runs? out|shortage|order first|depleted)|what runs out|all (?:feed|shipments)|deliveries|compare supplies|water tank|supply plan)\b|الموارد|كل الإمدادات|كل المخزون|مخاطر المخزون/i
export const followReview =
  /^(?:and |then |what if |how about |what about |why|explain|now |same |instead |reset|use |compare |show the evidence|ماذا لو|لماذا|وإذا)/i
export function planV9(s: string, last: Row = {}) {
  if (/^(?:save|delete|buy|record|log|remind|add|schedule|احجز|سجل)\b/i.test(s)) return ''
  if (
    resources.test(s) ||
    (last.topic === 'resources' &&
      followReview.test(s) &&
      /\b(?:usage|use|consumption|late|delay|demand|days?|baseline|reset|why|evidence|on time)\b|%|تأخر|لماذا|أيام/i.test(
        s,
      ))
  )
    return 'resources'
  if (
    reviewRequest.test(s) ||
    (last.topic === 'review9' && /^(why|show the evidence|explain|لماذا)/i.test(s))
  )
    return 'review9'
  return ''
}
export function adjust(s: string, prior?: Variant): Variant | null {
  const reset = /reset|baseline|الأساس/i.test(s)
  if (reset) return { ...baseVariant }
  const change = s.match(/([+-]?\d+(?:\.\d+)?)\s*[%٪]/)
  const delay =
    s.match(
      /([+-]?\d+(?:\.\d+)?)\s*(?:days?|أيام|يوما|يومًا)\s*(?:late|later|delay(?:ed)?|behind|متأخر)/i,
    ) ||
    s.match(
      /(?:delay(?:ed)?|late|تأخر\S*)\s*(?:by |of |كل الشحنات )?([+-]?\d+(?:\.\d+)?)\s*(?:days?|أيام|يوما|يومًا)/i,
    )
  const days = s.match(
    /(?:over|next|for|horizon|خلال)\s+(?:the next )?(\d+)\s*(?:days?|أيام|يوما|يومًا)/i,
  )
  if (
    (/late|delay|تأخر/i.test(s) && !delay && !/on time/i.test(s)) ||
    (/%|٪/.test(s) && !change) ||
    (change && /price|cost|discount|سعر/i.test(s))
  )
    return null
  const v = { ...(prior || baseVariant) }
  if (/on time|في الموعد/i.test(s)) v.delay = 0
  else if (delay) v.delay = Number(delay[1])
  if (days) v.days = Number(days[1])
  if (change)
    v.change = /less|reduce|lower|decrease|drop|fall|down|decline|انخفض|أقل/i.test(s)
      ? -Math.abs(Number(change[1]))
      : Number(change[1])
  return Object.values(v).every(Number.isSafeInteger) &&
    v.delay >= 0 &&
    v.delay <= 90 &&
    v.change >= -90 &&
    v.change <= 300 &&
    v.days >= 7 &&
    v.days <= 90
    ? v
    : null
}
export async function brief(
  c: Actions,
  herd: Row[],
  animal: Row | null,
  s: string,
  last: Row,
  ar: boolean,
) {
  const kind = planV9(s, last)
  const tr = (en: string, a: string) => (ar ? a : en)
  if (!kind) return
  if (kind === 'resources') {
    const day = farmDay(c.me.profile.zone || 'UTC')
    const { rows, revision, devices, rates } = await resourceData(c, day)
    const intent = 'simulate_farm'
    const v = adjust(s, last.topic === 'resources' ? last.variant : undefined)
    if (!v)
      return {
        intent,
        link: 'twin?multi=1',
        answer: tr(
          'Use whole numbers. Try “All resources, 10 days late, use up 20% over 30 days”. Delay 0–90 days, usage −90 to +300%, horizon 7–90 days.',
          'استخدم أعدادًا صحيحة. مثال: كل الموارد مع تأخر 10 أيام.',
        ),
      }
    const link = 'twin?multi=1&delay=' + v.delay + '&change=' + v.change + '&days=' + v.days
    if (!rows.length)
      return {
        intent,
        link,
        answer: tr(
          'Add a count and daily use for each resource to compare supplies.',
          'أضف الكميات والاستهلاك اليومي لكل مورد.',
        ),
      }
    const plans = ranked(rows, day, v),
      first = plans[0]
    const late = plans.filter((x) => x.unconfirmed).length,
      review = devices.filter((d) => d.measured).length
    const before = ranked(rows, day, { ...baseVariant, days: v.days })
    const details = plans.map((p) => {
      const ref = before.find((b) => b.id === p.id)!
      return {
        label:
          p.name + ' · ' + p.opening + ' ' + p.unit + ' / ' + p.daily + tr(' per day', ' يوميًا'),
        detail: [
          p.first
            ? tr('First shortfall ', 'أول نقص ') +
              p.first +
              tr(' · First gap ', ' · العجز الأول ') +
              p.bridge +
              ' ' +
              p.unit
            : tr('Covered for this period', 'مغطى لهذه الفترة'),
          tr('Total unmet ', 'إجمالي النقص ') +
            p.missing +
            tr(' vs baseline ', ' مقابل الأساس ') +
            ref.missing +
            ' ' +
            p.unit,
          p.order ? tr('Reorder by ', 'اطلب قبل ') + p.order : '',
          rates[p.id]
            ? tr('Net decline between counts ', 'انخفاض المخزون بين القياسات ') +
              rates[p.id].observed +
              ' ' +
              p.unit +
              tr('/day. Check receipts.', ' في اليوم.')
            : '',
          tr('Count age in days ', 'عمر القياس بالأيام ') + p.age,
        ]
          .filter(Boolean)
          .join(' · '),
        link: link + '&pick=' + p.id,
      }
    })
    return {
      intent,
      topic: 'resources',
      focus: { variant: v, revision },
      link,
      variant: v,
      items: details,
      answer: [
        first.first
          ? tr(
              first.name +
                ' runs short first on ' +
                first.first +
                '. Cover ' +
                first.bridge +
                ' ' +
                first.unit +
                ' for the first gap.',
              first.name +
                ' أول نقص يوم ' +
                first.first +
                '، يلزم ' +
                first.bridge +
                ' ' +
                first.unit +
                '.',
            )
          : tr('No stockout in this window.', 'لا يوجد نقص في هذه الفترة.'),
        tr(
          v.days +
            ' days · ' +
            v.delay +
            ' days late · daily demand ' +
            (v.change >= 0 ? '+' : '') +
            v.change +
            '%.',
          v.days + ' يوم · تأخر ' + v.delay + ' يوم · تغير الاستهلاك ' + v.change + '٪.',
        ),
        late
          ? tr(
              'Past unconfirmed deliveries excluded. Review counts.',
              'تم استبعاد الشحنات السابقة غير المؤكدة.',
            )
          : '',
        review
          ? tr('Device readings require review before use.', 'راجع قراءات الأجهزة قبل استخدامها.')
          : '',
        last.revision != null && last.revision !== revision
          ? tr(
              'The saved plan changed. Recalculated from the latest counts.',
              'تم تحديث الخطة وإعادة حساب النتائج.',
            )
          : '',
        tr('Uses saved counts. No orders placed.', 'بناء على القياسات المحفوظة. لم يتم الشراء.'),
      ]
        .filter(Boolean)
        .join(' '),
      steps: [
        tr('Dated counts', 'القياسات'),
        tr('Delivery schedule', 'الشحنات'),
        tr('Compare demand', 'مقارنة الطلب'),
      ],
    }
  }
  const intent = 'investigate_animal'
  const a =
    animal || (/who needs attention first/i.test(s) ? undefined : herd.find((h) => h.id === last.anchor))
  if (!a && !/who needs attention first/i.test(s))
    return {
      intent,
      link: 'herd',
      answer: tr(
        'Which animal? Include its ear tag, e.g. “Case review for COW-001”.',
        'ما رقم الحيوان؟ مثال: ملخص الحالة COW-001.',
      ),
    }
  const records = (
    await c.all(
      "SELECT r.id,r.animal,r.day,r.description,r.notes,r.kind FROM records r JOIN animals a ON a.id=r.animal WHERE a.owner=? AND r.day BETWEEN ? AND ? AND r.kind='Observation' AND json_extract(r.notes,'$.closes') IS NULL AND NOT EXISTS (SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction') " +
        (a ? 'AND a.herd=? AND a.species=? ' : '') +
        'ORDER BY r.day DESC,r.rowid DESC',
      c.uid,
      today(-62),
      today(),
      ...(a ? [a.herd, a.species] : []),
    )
  ).map((r) => ({ ...r, notes: JSON.parse(r.notes) }) as Row)
  const signals = outlook(herd, records)
  const anchor = a && records.find((n) => n.animal === a.id)
  const signal = a
    ? signals.find(
        (g) =>
          g.herd === a.herd && g.species === a.species && g.category === anchor?.notes.category,
      )
    : signals.find((g) => g.current)
  const link = a ? 'animals/' + a.id : 'forecast'
  if (!signal || !signal.current || (a && (!anchor || anchor.day < today(-6))))
    return {
      intent,
      link,
      answer: tr(
        'No comparable category for a current observation in the past seven days. Check the timeline and record a dated change.',
        'لم يتم العثور على ملاحظة حديثة قابلة للمقارنة خلال سبعة أيام.',
      ),
    }
  const ids = [
    ...new Set(
      records
        .filter(
          (n) => n.day >= today(-6) && n.notes.category === signal.category && !n.notes.closes,
        )
        .map((n) => n.animal),
    ),
  ]
  const active = new Set(
    herd.filter((h) => h.herd === signal.herd && h.species === signal.species).map((h) => h.id),
  )
  const subset = ids.filter((id) => active.has(id))
  const x = await coverage(c, herd, ar, subset)
  const prior = signal.counts[7]
  return {
    ...x,
    topic: 'review9',
    intent,
    link: 'tasks',
    focus: { ...x.focus, anchor: a?.id },
    review9: true,
    animal: a?.id,
    answer: [
      (a ? a.name + ' · ' : '') + signal.herd + ' · ' + signal.category,
      tr(
        signal.current +
          ' animals with notes in the last 7 days. Previous 7 days: ' +
          (prior ?? 'no reports') +
          '.',
        signal.current + ' حيوان خلال سبعة أيام، مقابل ' + (prior ?? 'لا بيانات') + ' سابقاً.',
      ),
      signal.threshold != null
        ? tr(
            'Review threshold ' +
              signal.threshold +
              ' from a previous median of ' +
              signal.center +
              '. ' +
              (signal.flagged ? 'Above or at threshold.' : 'Below threshold.'),
            'حد المراجعة ' + signal.threshold + ' والوسيط ' + signal.center + '.',
          )
        : tr('Too little history for a reliable threshold.', 'سجل غير كافٍ لتحديد الحد.'),
      tr(
        x.coverage.pending +
          ' without follow-up on file. Requested visits may still need confirmation. A scheduled task does not indicate recovery.',
        x.coverage.pending + ' دون متابعة. تأكد من حالة طلبات الزيارة.',
      ),
      subset.length > 12 ? tr('Showing the first 12, gaps first.', 'عرض أول ١٢ حالة.') : '',
    ]
      .filter(Boolean)
      .join('\n'),
    steps: [
      tr('Corrected notes excluded', 'استبعاد الملاحظات المصححة'),
      tr('Same species and herd', 'نفس النوع والقطيع'),
      tr('Checked open work', 'مراجعة المتابعة'),
    ],
    items: x.items,
    sourceNote: anchor ? anchor.day + ' · ' + anchor.description.slice(0, 180) : undefined,
    signal: {
      counts: signal.counts,
      threshold: signal.threshold,
      estimate: signal.estimate,
      method: signal.method,
      previousError: signal.previousError,
      error: signal.error,
      checks: signal.checks,
    },
  }
}
