import { coverage } from './coverage.ts'
import type { Row } from './common.ts'
import type { Actions } from './one.ts'
import { farmDay } from './farm.ts'
import type { Intent, Tool } from './provider.ts'
import { caseFile, modelSpend } from './evidence.ts'
import { requestedDay, visitChoice, offerChoice } from './choices.ts'

const repeatBudget = (s: string) => /^(under|below|cheaper|at most)/i.test(s)
export const together = /\b(?:compare|versus|vs|side by side|both|difference between)\b|قارن/i
export const refer =
  /\b(?:who else|which others|same group|the group|this group|these animals|others like|why|those|them|their|what about|how about|any others|cheaper|at most|below|make it work|what would (?:fit|work)|change my budget|relax|any budget|any time|any day|this week|evening|last consultation|latest weight|last vaccination|next follow-up|follow up|what changed|earliest|cheapest|any sooner|any earlier|why is that|compare them|next one|tomorrow|today|morning|afternoon|under|instead)\b|من أيضًا|لماذا|ماذا عن|أرخص|غد/i
const groupGaps =
  /\b(them|this group|those|of these|the group|these animals|their)\b.*(no plan|without|still need|follow[- ]?up|need a check|unplanned)|المجموعة.*متابعة/i
const weekly =
  /\b(weekly (?:changes|summary|review|brief|report)|what(?:'s| has)? changed (?:on (?:my |the )?farm )?(?:this week|in the last (?:seven|7) days)|which animals (?:lack|still need|have no|need) (?:a )?follow[- ]?up|follow[- ]?up gaps)\b|ملخص الأسبوع|تغير هذا الأسبوع/i
const askingGroup =
  /\b(?:remind|reminders?|tasks?)\b.*\b(?:them|all of them|these|those|this group|the group|everyone|each|both|all three)\b|ذكرني.*(المجموعة|جميع)/i
const aboutVet =
  /\b(?:vets?|vet visit|veterinarian|available|availability|appointment|slots?|schedule a visit)\b|طبيب|موعد/i
const buying =
  /\b(?:supplier|suppliers|quotes?|quotations?|offers?|delivery|deliver|shipping|buy|bales?|order|market|freight)\b|توريد|مورد|عرض سعر|عروض|التوصيل/i
const investigation =
  /\b(?:investigate|what changed|what.s changed|what happened|what.s going on|case file|review|summary|brief|why|flagged|trend|weight|who else|others like|which others|same change|same pattern|anything similar|herd mates|similar|any others|check on|status|explain|pattern|changed|doing|how is|history)\b|تغير|اختلف|حلل|لماذا|الحالة|الوزن|تاريخ|حال|سجل.*طبيب/i

export async function groupPlan(
  c: Actions,
  prior: Row,
  s: string,
  ar: boolean,
  selection?: unknown,
) {
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const allowed: string[] = prior.group || []
  const validate: Actions['check'] = c.check
  if (selection !== undefined)
    validate(
      Array.isArray(selection) &&
        selection.length > 0 &&
        selection.length <= 12 &&
        new Set(selection).size === selection.length &&
        selection.every((x) => allowed.includes(x)),
      'Choose animals from the current review.',
    )
  const ids: string[] = Array.isArray(selection) ? selection : allowed
  if (!ids.length || ids.length > 12)
    return {
      answer: t(
        'Open an animal review first to see the exact group.',
        'راجع حيواناً أولاً لمعرفة المجموعة.',
      ),
    }
  const due = requestedDay(s, farmDay(c.me.profile.zone || 'UTC'))
  if (!due)
    return {
      answer: t(
        'Which day? Try “Remind me to check them tomorrow”.',
        'متى؟ اكتب ذكرني بتفقد المجموعة غداً.',
      ),
      focus: prior,
    }
  const check: Actions['check'] = c.check
  check(c.date(due) >= farmDay(c.me.profile.zone || 'UTC'), 'Choose a future date.')
  const all = await c.all(
    'SELECT id,name,tag FROM animals WHERE owner=? AND id IN (' +
      ids.map(() => '?').join(',') +
      ') ORDER BY tag',
    c.uid,
    ...ids,
  )
  check(all.length === ids.length, 'The group changed. Review the records again.')
  const existing = await c.all(
    'SELECT animal,title FROM farm_tasks WHERE owner=? AND due=? AND done IS NULL',
    c.uid,
    due,
  )
  const entries = all
    .map((a) => ({
      animal: a.id,
      title: 'Check ' + a.name + ' · ' + a.tag + ' · ' + (prior.category || 'Follow-up'),
    }))
    .filter((a) => !existing.some((x) => x.animal === a.animal && x.title === a.title))
  if (!entries.length)
    return {
      answer: t('Each animal already has this reminder for ', 'هذه التذكيرات موجودة ليوم ') + due,
    }
  return {
    answer:
      t('Review ', 'راجع ') +
      entries.length +
      t(entries.length === 1 ? ' reminder for ' : ' reminders for ', ' تذكيرات ليوم ') +
      due +
      '\n' +
      entries.map((e) => e.title).join('\n') +
      (entries.length < all.length
        ? '\n' + t('Already scheduled reminders skipped.', 'تم تخطي التذكيرات الموجودة.')
        : ''),
    payload: { due, entries },
  }
}
export function batchRequest(s: string) {
  return askingGroup.test(s)
}
export async function planRead(
  c: Actions,
  herd: Row[],
  a: Row | null,
  matches: Row[],
  s: string,
  intent: Intent,
  plan: Tool[],
  prior: Row,
  ar: boolean,
  prefs?: Row | null,
): Promise<Row | undefined> {
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const has = (...tools: Tool[]) => plan.some((k) => tools.includes(k))
  const compare = matches.length > 1 && together.test(s)
  const recordKind = recordTarget(s, plan, prior)
  const carry = refer.test(s) && !matches.length
  const explicitVet = aboutVet.test(s)
  const explicitTrade = buying.test(s)
  const saving = ['create_observation', 'record_expense', 'create_reminder'].includes(intent)
  if (
    !saving &&
    (weekly.test(s) ||
      groupGaps.test(s) ||
      (has('check_followups') &&
        !a &&
        !explicitVet &&
        !explicitTrade &&
        !compare &&
        !investigation.test(s)))
  ) {
    const scoped = groupGaps.test(s)
    if (scoped && !prior.group?.length)
      return {
        answer: t('Review an animal or a group first.', 'راجع حيواناً أو مجموعة أولاً.'),
        topic: 'clarify',
        link: 'herd',
        intent: 'check_followups',
      }
    return coverage(c, herd, ar, scoped ? prior.group : undefined)
  }
  const testExpense =
    /feed|علف/i.test(s) &&
    /[%٪]|forecast|what if|compare.*spend|last week|price increase|ميزانية/i.test(s) &&
    !explicitTrade
  const readOnly =
    /^(what if|what would|if |how much|suppose|project|estimate|ماذا لو)/i.test(s) || /[%٪]/.test(s)
  if (
    (testExpense || has('forecast_feed_cost') || (carry && prior.topic === 'model')) &&
    (readOnly || !saving)
  ) {
    const follow = prior.topic === 'model' && carry && !/week|month|30 days|شهر|أسبوع/i.test(s)
    const result = await modelSpend(
      c,
      a,
      s +
        (follow && prior.period === 30 ? ' this month' : follow && prior.last ? ' last week' : ''),
      ar,
    )
    return {
      ...result,
      focus: { period: result.scenario?.period, last: result.scenario?.last },
      link: 'cashbook',
      intent: 'forecast_feed_cost',
      topic: 'model',
      steps: [
        t('Feed ledger', 'سجل العلف'),
        t('Equal periods', 'فترات متساوية'),
        t('Scenario', 'سيناريو'),
      ],
    }
  }
  if (saving) return
  if (
    recordKind &&
    a &&
    !compare &&
    intent !== 'get_expense_summary' &&
    !explicitTrade &&
    !/find|availability|available|book|upcoming|due dates|schedule|اطلب|ابحث/i.test(s)
  )
    return recordAnswer(c, a, recordKind, ar)
  if (
    (intent === 'get_upcoming_appointments' && !/find|request|help|available/i.test(s)) ||
    intent === 'get_reminders' ||
    (intent === 'get_expense_summary' && !explicitTrade && !explicitVet && !repeatBudget(s)) ||
    intent === 'get_farm_summary' ||
    (intent === 'list_animals' && !explicitTrade && !explicitVet)
  )
    return
  const repeatMarket =
    carry && prior.topic === 'offers' && !explicitVet && !investigation.test(s.replace(/why/i, ''))
  const repeatVet =
    carry && prior.topic === 'visit' && !explicitTrade && !/who else|others|similar/i.test(s)
  const trade =
    explicitTrade ||
    repeatMarket ||
    intent === 'open_market' ||
    has('search_products', 'compare_supplier_quotes', 'search_suppliers', 'rank_offers')
  const vet =
    !compare &&
    (explicitVet || repeatVet || intent === 'find_vet' || has('get_vet_availability', 'find_vet'))
  const review =
    compare ||
    (!!a &&
      (investigation.test(s) ||
        has(
          'investigate_animal',
          'find_related_observations',
          'get_health_history',
          'get_animal_summary',
        ) ||
        (!trade && ['get_animal', 'get_health_history'].includes(intent))))
  if (!vet && !trade && !review) return
  if (
    !a &&
    !compare &&
    /who else|which others|why was|why is|investigate|case file|how is|how.s|what happened to|history of|كيف حال/i.test(
      s,
    )
  )
    return {
      answer: t(
        'Which animal? Use a name or ear tag from this herd.',
        'أي حيوان؟ استخدم الاسم أو رقم الوسم.',
      ),
      link: 'herd',
      topic: 'clarify',
      intent: 'find_animal',
    }
  const omitPrior = /clear|remove|any budget|no limit|any time|any day|reset|بدون/i.test(s)
  const usePrior = !omitPrior && carry
  const animalSet = compare ? matches : a ? [a] : []
  const visitQuery =
    trade && vet
      ? s.split(
          /\s*(?:,?\s+and |,|then |و)(?=compare|find (?:feed|hay)|check (?:feed|hay)|قارن)/i,
        )[0]
      : s
  const offerQuery = repeatMarket
    ? (prior.product || 'feed') + ' ' + s
    : vet && trade
      ? s.match(/(?:compare|قارن|find feed|check feed).*/i)?.[0] || s
      : s
  const budget = (value: number) =>
    value && !omitPrior ? { cap: { value, currency: 'USD', exclusive: false } } : {}
  const [subjects, visit, market] = await Promise.all([
    review ? caseFile(c, herd, animalSet, ar) : Promise.resolve([]),
    vet
      ? visitChoice(
          c,
          a,
          visitQuery,
          ar,
          usePrior && prior.topic === 'visit' ? prior.settings : budget(prefs?.vet_cap),
        )
      : undefined,
    trade
      ? offerChoice(
          c,
          offerQuery,
          ar,
          usePrior && prior.topic === 'offers' ? prior.settings : budget(prefs?.supply_cap),
        )
      : undefined,
  ])
  const first = subjects[0],
    steps: string[] = [],
    lines: string[] = [],
    group = compare ? matches.map((x) => x.id) : first?.signal?.peers.map((x: Row) => x.id) || []
  const carried =
    !first &&
    (repeatMarket || repeatVet) &&
    prior.group?.length &&
    (!a || prior.group.includes(a.id))
  const focus: Row = carried
    ? { group: prior.group, category: prior.category }
    : { group, category: compare ? 'Follow-up' : first?.signal?.category }
  if (first) {
    steps.push(t('Records', 'السجلات'), t('Herd comparison', 'مقارنة القطيع'))
    if (compare) {
      lines.push(
        subjects.length +
          t(' animals compared over the same seven days.', ' حيوانات خلال سبعة أيام.'),
      )
      const ordered = subjects
        .filter((x) => x.weights.length >= 2)
        .sort((x, y) => (y.delta || 0) - (x.delta || 0))
      if (ordered.length === subjects.length)
        lines.push(
          t(
            'Weight changes use each animal’s last two measurements. Check the dates.',
            'راجع تواريخ آخر قياسين للوزن لكل حيوان.',
          ),
        )
    } else {
      const summary = first.name + ' · ' + first.tag + ' · ' + first.status
      const signal = first.signal
      lines.push(summary)
      if (/weight|وزن/i.test(s))
        lines.push(
          first.delta == null
            ? t('Two recorded weights are needed to show a change.', 'نحتاج إلى قياسين للوزن.')
            : t('Change since the preceding weigh-in', 'التغير منذ القياس السابق') +
                ' · ' +
                (first.delta > 0 ? '+' : '') +
                first.delta +
                ' kg',
        )
      else if (first.subject) lines.push(first.subject)
      else
        lines.push(t('No observations recorded for this animal.', 'لا توجد ملاحظات لهذا الحيوان.'))
      if (signal && signal.count > 1) {
        const others = signal.peers.filter((x: Row) => x.id !== first.id).map((x: Row) => x.name)
        lines.push(
          t(
            'Also in ' +
              first.herd +
              ' with ' +
              signal.category.toLowerCase() +
              ' notes in the past 3 days',
            'ملاحظات مشابهة في آخر ثلاثة أيام',
          ) +
            ' · ' +
            others.join(', ') +
            (signal.count > signal.peers.length ? ' +' + (signal.count - signal.peers.length) : ''),
        )
      } else if (/else|similar|same pattern|آخر|أيض/i.test(s))
        lines.push(
          t(
            'No other matching tagged observations in the same group and three-day window.',
            'لم نجد ملاحظات مماثلة في المجموعة خلال الأيام الثلاثة.',
          ),
        )
      if (first.visit)
        lines.push(
          t('Existing visit', 'موعد حالي') +
            ' · ' +
            first.visit.status +
            ' · ' +
            first.visit.name +
            ' · ' +
            first.visit.start.slice(0, 10),
        )
      else if (!vet && first.status === 'Needs attention')
        lines.push(t('No future visit or pending request on file.', 'لا يوجد موعد أو طلب قادم.'))
    }
  }
  if (visit) {
    steps.push(t('Open slots', 'المواعيد المتاحة'))
    lines.push(visit.visitNote)
    focus.settings = visit.settings
  }
  if (market) {
    steps.push(t('Delivered cost', 'سعر التوصيل'))
    lines.push(market.offerNote)
    focus.settings = market.settings
    focus.product =
      offerQuery.match(/\b(hay|feed|trough|equipment|bedding|grain|straw|fence)\b/i)?.[0] || ''
  }
  const items =
    first && !compare
      ? first.history.map((r: Row) => ({
          label: r.kind + ' · ' + r.day,
          detail: r.description,
          link: 'animals/' + first.id,
          record: r.id,
        }))
      : []
  const members = herd
    .filter((x) => focus.group?.includes(x.id))
    .slice(0, 12)
    .map(({ id, name, tag }) => ({ id, name, tag }))
  return {
    answer: lines.join('\n'),
    items,
    steps,
    focus,
    members,
    usedPreferences: !!(
      prefs &&
      !omitPrior &&
      ((visit?.settings?.cap?.value && visit.settings.cap.value === prefs.vet_cap) ||
        (market?.settings?.cap?.value && market.settings.cap.value === prefs.supply_cap))
    ),
    subjects,
    subject: first?.subject || '',
    ...(visit ? { vets: visit.vets, visitFilter: visit.filter, visitCount: visit.eligible } : {}),
    ...(market
      ? {
          products: market.products,
          quotes: market.quotes,
          sample: market.sample,
          decisions: market.decisions,
          offerFilter: market.offerFilter,
        }
      : {}),
    topic: market ? 'offers' : visit ? 'visit' : 'case',
    intent: compare
      ? 'compare_animals'
      : first
        ? 'investigate_animal'
        : market
          ? 'open_market'
          : 'find_vet',
    link:
      first && !compare
        ? 'animals/' + first.id
        : market
          ? 'market'
          : vet
            ? 'veterinarians'
            : 'herd',
  }
}

function recordTarget(s: string, plan: Tool[], prior: Row) {
  if (/\b(?:weigh|weighed|weight|weights|weighing)\b|وزن/i.test(s) || plan.includes('read_weights'))
    return 'weight'
  if (
    /(?:last|recent|got|given|received|which|previous|when was).*(?:vaccin|shot)|(?:vaccin|shot).*(?:last|given|before)|آخر لقاح/i.test(
      s,
    ) ||
    plan.includes('read_vaccination')
  )
    return 'vaccination'
  if (
    /(?:last|previous|recent|most recent).*(?:vet|visit|consultation)|(?:what|when).*(?:vet|doctor).*(?:say|said|recommend|note|ask|advice|want)|consultation notes|قال الطبيب|زيارة سابقة/i.test(
      s,
    ) ||
    plan.includes('read_vet_notes')
  )
    return 'consultation'
  if (
    /next (?:follow[- ]?up|task|reminder)|متابعة قادمة/i.test(s) ||
    plan.includes('explain_followup')
  )
    return 'followup'
  if (
    /^(and |how about |what about |ماذا عن )/i.test(s) &&
    ['weight', 'vaccination', 'consultation', 'followup'].includes(prior.topic)
  )
    return prior.topic
  return ''
}
async function recordAnswer(c: Actions, a: Row, kind: string, ar: boolean) {
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const type: Row = { weight: 'Weight', vaccination: 'Vaccination', consultation: 'Consultation' }
  const profile = 'animals/' + a.id
  const base = {
    link: profile,
    topic: kind,
    intent:
      kind === 'weight'
        ? 'read_weights'
        : kind === 'vaccination'
          ? 'read_vaccination'
          : kind === 'consultation'
            ? 'read_vet_notes'
            : 'explain_followup',
    steps: [a.name + ' · ' + a.tag, t('Source records', 'السجلات الأصلية')],
  }
  if (kind === 'followup') {
    const rows = await c.all(
      "SELECT title,due FROM farm_tasks WHERE owner=? AND animal=? AND done IS NULL UNION ALL SELECT kind||' · '||description, due FROM records r WHERE animal=? AND due IS NOT NULL AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation IN ('Follow-up','Correction')) ORDER BY due LIMIT 8",
      c.uid,
      a.id,
      a.id,
    )
    return {
      ...base,
      answer:
        a.name +
        ' · ' +
        (rows.length
          ? t('Next open date', 'المتابعة القادمة') + ' · ' + rows[0].due
          : t('No outstanding dates.', 'لا توجد متابعة.')),
      items: rows.map((r) => ({ label: r.due, detail: r.title, link: profile })),
    }
  }
  const rows = await c.all(
    "SELECT r.id,r.kind,r.day,r.description,r.notes,r.due,u.name author FROM records r JOIN animals a ON a.id=r.animal JOIN users u ON r.author=u.id WHERE r.animal=? AND a.owner=? AND r.kind=? AND (r.kind!='Vaccination' OR json_extract(r.notes,'$.given')=1) AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation='Correction') ORDER BY r.day DESC,r.rowid DESC LIMIT 6",
    a.id,
    c.uid,
    type[kind],
  )
  if (!rows.length)
    return {
      ...base,
      answer:
        a.name +
        ' · ' +
        t('No matching ' + kind + ' record on this farm.', 'لا يوجد سجل مطابق في هذه المزرعة.'),
    }
  const row = rows[0],
    notes = JSON.parse(row.notes)
  const lines = [a.name + ' · ' + row.day + ' · ' + row.author, row.description]
  if (kind === 'weight' && rows[1]) {
    const prev = JSON.parse(rows[1].notes).weight
    if (prev > 0 && notes.weight > 0) {
      const change = Number((notes.weight - prev).toFixed(2))
      lines.push(
        t('Change since ', 'التغيير منذ ') +
          rows[1].day +
          ' · ' +
          (change > 0 ? '+' : '') +
          change +
          ' kg (' +
          ((100 * change) / prev).toFixed(1) +
          '%)',
      )
    }
  }
  if (kind === 'consultation') {
    if (notes.next) lines.push(t('Recorded next steps', 'الخطوات المسجلة') + ' · ' + notes.next)
    if (notes.follow) lines.push(t('Follow-up note', 'ملاحظة المتابعة') + ' · ' + notes.follow)
  }
  if (row.due) lines.push(t('Date on that record', 'تاريخ المتابعة في السجل') + ' · ' + row.due)
  return {
    ...base,
    answer: lines.join('\n'),
    items: rows.map((x) => ({
      label: x.kind + ' · ' + x.day,
      detail: x.description,
      link: profile,
      record: x.id,
    })),
  }
}
