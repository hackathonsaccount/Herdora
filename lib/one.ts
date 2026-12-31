import {budget,conversation11,request11} from './v11-api.ts'
import { startPlan,continuePlan } from './decision.ts'
import { decisionAnswer } from './decision-api.ts'
import { assess } from './learning.ts'
import { checkHistory } from './daily-api.ts'
import { calculate as projectWeek, presets as weekPresets, fmt as showNumber } from './whole.ts'
import { isWhole, wholeAnswer, whole as readFarm } from './whole-api.ts'
import { brief, followReview, planV9 } from './brief.ts'
import {
  advancedRead,
  applyRound,
  followTwin,
  isRound,
  isTwin,
  preferences,
  prefQuery,
  roundTasks,
  samePlan,
} from './advanced.ts'
import { type Row, today } from './common.ts'
import { categoriesCash, currencies, farmDay, money, totals } from './farm.ts'
import { categories, suggestTag } from './intelligence.ts'
import { morning } from './rounds.ts'
import { planRead, refer, together, batchRequest, groupPlan } from './plans.ts'
import { requestedDay } from './choices.ts'
import { inference, planTools, resolvePlan, type Tool, type Intent } from './provider.ts'

export type Actions = {
  env: HerdoraEnv
  uid: string
  actor: string
  sessionId: string
  access: string
  role: string
  scope: string
  me: Row
  plans: Row
  first: (sql: string, ...args: any[]) => Promise<Row | null>
  all: (sql: string, ...args: any[]) => Promise<Row[]>
  q: (sql: string, ...args: any[]) => PreparedQuery
  add: (...s: PreparedQuery[]) => void
  commit: (extra?: Row) => Promise<Response>
  event: (name: string, target: string) => PreparedQuery
  check: (ok: unknown, message?: string) => asserts ok
  required: (v: any, n?: number) => string
  date: (v: any) => string
  one: (s: any, choices: string[]) => string
  number: (v: any, max?: number, min?: number) => number
  id: () => string
  json: (data: Row) => Response
}
function local(s: string, matched: boolean): Intent {
  if (
    /\b(?:daily brief|morning rounds|what needs (?:my )?attention today|start my day|today.s priorities|what changed on (?:my|the) farm)\b|ملخص اليوم/i.test(
      s,
    )
  )
    return 'get_farm_summary'
  if (
    /^(?:(?:please|can you|could you) )?(?:record|log|note|capture|jot down|document|make a note|save|سجل) .+ (?:and|then|و) ?(?:remind|ذكرني)/i.test(
      s,
    )
  )
    return 'create_observation'
  if (
    /(?:history|doing|health).*(vet|appointment|طبيب)|(?:vet|appointment).*history|سجل.*طبيب/i.test(
      s,
    )
  )
    return 'get_health_history'
  if (/(?:previous|health|medical|recent|show|find|view).*records?\b/i.test(s))
    return 'get_health_history'
  if (
    /^(?:please |can you |could you )?(?:jot down|document|capture|make a note|take a note) /i.test(
      s,
    )
  )
    return 'create_observation'
  if (
    /\b(remind|reminder for|set a reminder|schedule a reminder|create a reminder|set up a reminder|create a task)\b|ذكرني|ذكّرني|تذكير ل/i.test(
      s,
    )
  )
    return 'create_reminder'
  if (
    /\b(spent|paid|expense|bought|cost|dirhams?)\b|دفعت|صرفت|مصروف/i.test(s) &&
    /\d/.test(s) &&
    !/(how much|total|what|كم|\?)/i.test(s)
  )
    return 'record_expense'
  if (/\b(record|note|log|add|save|observe|write down)\b|سجل|دوّن|أضف/i.test(s))
    return 'create_observation'
  if (
    /supplier|market|shop|quote|quotation|buy |order |find.*(?:feed|hay|equipment)|مورد|السوق|عروض/i.test(
      s,
    )
  )
    return 'open_market'
  if (/\b(expenses?|spent|spend|spending|costs?|cashbook)\b/i.test(s)) return 'get_expense_summary'
  if (
    /\b(book|arrange|find.*vet|need a vet|contact.*vet|vets?|request.*appointment|availability|available times)\b|احجز|ابحث عن طبيب/i.test(
      s,
    )
  )
    return 'find_vet'
  if (/appointments?|visits?|مواعيد/i.test(s)) return 'get_upcoming_appointments'
  if (/remind|vaccin|overdue|due|tasks?|تذكير|لقاح|تطعيم/i.test(s)) return 'get_reminders'
  if (/expens|spen[dt]|cost|income|how much|cashbook|إنفاق|مصاريف|أنفقت|صرفت/i.test(s))
    return 'get_expense_summary'
  if (
    /attention|animals?|my herd|livestock|cattle|sheep|cows?|goats?|poultry|حيوانات|قطيع|اهتمام/i.test(
      s,
    ) &&
    !matched
  )
    return 'list_animals'
  if (/summary|overview|farm|ملخص|المزرعة/i.test(s) && !matched) return 'get_farm_summary'
  if (/history|health|doing|how is|latest|سجلّ|كيف|حال/i.test(s)) return 'get_health_history'
  return matched ? 'get_animal' : 'help'
}
export function cents(v: unknown) {
  if (!/^[0-9]{1,7}(?:\.[0-9]{1,2})?$/.test(String(v))) return 0
  return Math.round(Number(v) * 100)
}
function locate(s: string, a: Row) {
  const phrase = (w: string) =>
    (' ' + s.toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, ' ') + ' ').includes(
      ' ' +
        w
          .toLowerCase()
          .replace(/[^\p{L}\p{N}-]+/gu, ' ')
          .trim() +
        ' ',
    )
  return phrase(a.tag) || phrase(a.name) || (a.name === 'Bella' && phrase('بيلا'))
}
export async function farmAction(c: Actions, action: string, p: Row) {
  const { env, me, uid, first, all, add, q, event, json, commit, id, one, required, date } = c
  const check: Actions['check'] = c.check
  check(c.role === 'farmer')
  const zone = me.profile.zone || 'UTC',
    day = farmDay(zone),
    ar = p.lang === 'ar'
  const tr = (en: string, arabic: string) => (ar ? arabic : en)
  const getAnimal = (aid: string) =>
    first(
      'SELECT id,tag,name,status,species,breed,herd FROM animals WHERE owner=? AND id=?',
      uid,
      aid,
    )
  if (action === 'clearOne') {
    add(
      q('DELETE FROM one_turns WHERE session=? AND actor=? AND owner=?', c.sessionId, c.actor, uid),
    )
    return commit()
  }
  if (action === 'confirmOne' || action === 'cancelOne') {
    const draft = await first(
      'SELECT * FROM action_drafts WHERE owner=? AND id=? AND expires>? AND actor=? AND session=?',
      uid,
      required(p.id),
      Date.now(),
      c.actor,
      c.sessionId,
    )
    check(draft, 'This preview expired or has already been used. Prepare it again.')
    const b = JSON.parse(draft.payload),
      key = draft.id
    add(q('DELETE FROM action_drafts WHERE id=? AND owner=?', key, uid))
    if (action === 'cancelOne') {
      add(q('INSERT INTO applied_drafts(id,actor) VALUES(?,?)', key, c.actor))
      return commit()
    }
    check(p.confirm === true, 'Confirm the preview before saving.')
    add(q('INSERT INTO applied_drafts(id,actor) VALUES(?,?)', key, c.actor))
    if (b.animal) check(await getAnimal(b.animal))
    if (draft.intent === 'remember_settings') {
      await preferences(c, b.settings)
    } else if (draft.intent === 'approve_round') {
      await applyRound(c, b, key)
    } else if (draft.intent === 'group_reminders') {
      check(
        Array.isArray(b.entries) &&
          b.entries.length >= 1 &&
          b.entries.length <= 12 &&
          date(b.due) >= day,
        'Rebuild the reminder list for a future day.',
      )
      add(
        q(
          'INSERT INTO one_batches(id,owner,actor,size) VALUES(?,?,?,?)',
          key,
          uid,
          c.actor,
          b.entries.length,
        ),
      )
      for (const entry of b.entries) {
        const task = id(),
          title = required(entry.title)
        check(await getAnimal(entry.animal), 'This group has changed. Refresh the review.')
        check(
          !(await first(
            'SELECT 1 FROM farm_tasks WHERE owner=? AND animal=? AND due=? AND title=? AND done IS NULL',
            uid,
            entry.animal,
            b.due,
            title,
          )),
          'A reminder already exists. Review the group again.',
        )
        add(
          q(
            'INSERT INTO farm_tasks(id,owner,animal,title,due) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM farm_tasks WHERE owner=? AND animal=? AND due=? AND title=? AND done IS NULL)',
            task,
            uid,
            entry.animal,
            title,
            b.due,
            uid,
            entry.animal,
            b.due,
            title,
          ),
          q('INSERT INTO batch_tasks VALUES(?,?)', key, task),
          event('Grouped reminder created', task),
        )
      }
    } else if (draft.intent === 'create_observation') {
      check(b.animal && b.day <= today())
      add(
        q(
          "INSERT INTO records(id,animal,author,kind,day,description,notes) VALUES(?,?,?,'Observation',?,?,?)",
          key,
          b.animal,
          c.actor,
          b.day,
          required(b.description, 400),
          JSON.stringify({ category: one(b.category, categories), source: 'One' }),
        ),
        q("UPDATE animals SET status='Needs attention' WHERE owner=? AND id=?", uid, b.animal),
        event('Observation recorded', key),
      )
      if (b.follow) {
        check(date(b.follow.due) >= day, 'Update the reminder date.')
        add(
          q(
            'INSERT INTO farm_tasks(id,owner,animal,title,due) VALUES(?,?,?,?,?)',
            id(),
            uid,
            b.animal,
            required(b.follow.title),
            b.follow.due,
          ),
          event('Linked reminder created', key),
        )
      }
    } else if (draft.intent === 'create_reminder') {
      check(date(b.due) >= day, 'The date has passed. Please choose a new date.')
      add(
        q(
          'INSERT INTO farm_tasks(id,owner,animal,title,due) VALUES(?,?,?,?,?)',
          key,
          uid,
          b.animal,
          required(b.title),
          b.due,
        ),
      )
    } else {
      check(draft.intent === 'record_expense' && Number.isSafeInteger(b.amount) && b.amount > 0)
      add(
        q(
          'INSERT INTO cashbook(id,owner,direction,category,amount,currency,day,memo,animal) VALUES(?,?,?,?,?,?,?,?,?)',
          key,
          uid,
          one(b.direction, ['Expense', 'Income']),
          one(b.category, categoriesCash),
          b.amount,
          one(b.currency, currencies),
          date(b.day),
          required(b.memo, 400),
          b.animal || null,
        ),
      )
    }
    add(
      q(
        "INSERT INTO one_events(id,owner,actor,kind,stage,elapsed) VALUES(?,?,?,?,'Confirmed',?)",
        key,
        uid,
        c.actor,
        draft.intent,
        Date.now() - draft.started,
      ),
    )
    add(event('One confirmed ' + draft.intent, key))
    return commit({ id: key, link: b.link })
  }
  let source = 'Local',
    intent: Intent = 'help'
  const started = Date.now()
  const turn = id()
  function remember(answer: string, extra: Row = {}) {
    if (structured) return
    add(
      q('DELETE FROM one_turns WHERE expires<=?', Date.now()),
      q(
        'INSERT INTO one_turns VALUES(?,?,?,?,?,?,?,?,?,?)',
        turn,
        uid,
        c.actor,
        c.sessionId,
        extra.animal || a?.id || null,
        s,
        answer.slice(0, 900),
        Date.now() + 1800000,
        extra.topic || '',
        JSON.stringify(extra.focus || {}),
      ),
      q(
        'DELETE FROM one_turns WHERE id IN (SELECT id FROM one_turns WHERE session=? AND owner=? AND actor=? ORDER BY rowid DESC LIMIT -1 OFFSET 8)',
        c.sessionId,
        uid,
        c.actor,
      ),
      q(
        'INSERT INTO one_events(id,owner,actor,kind,stage,elapsed) VALUES(?,?,?,?,?,?)',
        id(),
        uid,
        c.actor,
        intent,
        source,
        Date.now() - started,
      ),
    )
  }
  const reply = (answer: string, link = '', items: Row[] = [], extra: Row = {}) => {
    remember(answer, extra)
    const { focus, ...shown } = extra
    return commit({ answer, link, items, source, intent, turn, animal: a?.id, ...shown })
  }
  async function preview(payload: Row, answer: string, link: string) {
    const key = id()
    remember(
      answer,
      intent === 'group_reminders'
        ? { topic: 'case', focus: { group: previous.group, category: previous.category } }
        : {},
    )
    add(
      q('DELETE FROM action_drafts WHERE expires<=?', Date.now()),
      q(
        'INSERT INTO action_drafts VALUES(?,?,?,?,?,?,?,?)',
        key,
        uid,
        intent,
        JSON.stringify({ ...payload, link, animal: payload.animal || a?.id || null }),
        Date.now() + 600000,
        c.actor,
        c.sessionId,
        Date.now(),
      ),
    )
    return commit({ draft: key, answer, link, intent, source, turn, animal: a?.id })
  }
  const structured = action === 'planAction'
  const s = structured
    ? ''
    : required(p.query, 400)
        .replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632))
        .replace(/’/g, "'")
  check(structured || p.query.trim().length <= 400, 'Use up to 400 characters.')
  const herd = await all(
    'SELECT id,name,tag,status,species,breed,herd FROM animals WHERE owner=? ORDER BY tag',
    uid,
  )
  const direct = herd.filter((a) => locate(s, a))
  const tags = direct.filter((a) => locate(s, { tag: a.tag, name: a.tag }))
  const matches =
    tags.length === 1 && direct.every((x) => x.name.toLowerCase() === tags[0].name.toLowerCase())
      ? tags
      : direct
  const pronoun =
    /\b(?:her|she|hers|his|him|he|it|its|that animal|same animal|this animal)\b|لها|عنه|حالها/i.test(
      s,
    )
  const prior =
    !structured &&
    (pronoun || continuePlan.test(s) ||
      /^(and |what if |how about |وماذا|وإذا)/i.test(s) ||
      followReview.test(s) ||
      planV9(s) ||
      followTwin.test(s) ||
      /^(review (?:my )?round reminders|راجع تذكيرات الجولة)/i.test(s) ||
      refer.test(s) ||
      batchRequest(s) ||
      /^(in |next |on |[0-9])/.test(s))
      ? await first(
          'SELECT id,animal,topic,focus FROM one_turns WHERE owner=? AND actor=? AND session=? AND expires>? ORDER BY rowid DESC LIMIT 1',
          uid,
          c.actor,
          c.sessionId,
          Date.now(),
        )
      : null
  const previous: Row = prior ? { ...JSON.parse(prior.focus), topic: prior.topic } : {}
  const useAnimal =
    pronoun ||
    (!/\b(my |which |show |upcoming )?(?:reminders?|tasks?|vaccinations?|appointments?)\b|تذكيرات/i.test(
      s,
    ) &&
      !/^(record|add|create|log|paid|spent|remind|save|note) /i.test(s) &&
      refer.test(s) &&
      !!prior?.animal &&
      !/feed (quotes|suppliers|cost|expense|spending)/i.test(s))
  const context =
    !direct.length &&
    (p.context || prior?.animal) &&
    (useAnimal ||
      previous.topic === 'when' ||
      /^(?:(?:please )?(?:record|log|note|add|write down|save) (?:that )?(?:she|he|it) |how (?:is|was) (?:she|he|it)\b|show (?:her|his|its) )/i.test(
        s,
      ))
      ? await getAnimal(required(p.context || prior?.animal))
      : null
  const a =
    structured && p.animal
      ? await getAnimal(required(p.animal))
      : matches.length === 1
        ? matches[0]
        : context
  if (structured && p.animal) check(a)
  const name = a ? a.name + ' · ' + a.tag : '',
    profile = a ? 'animals/' + a.id : 'herd'
  if (
    !structured &&
    /can't breathe|cannot breathe|not breathing|struggl.*breath|collaps|seizure|heavy bleeding|emergency|unconscious|طوارئ|لا يتنفس|نزيف|لا تستطيع التنفس/i.test(
      s,
    )
  )
    return reply(
      tr(
        'Contact a qualified emergency veterinarian now. Do not wait for an online response.',
        'اتصل بطبيب بيطري للطوارئ الآن ولا تنتظر رداً عبر الإنترنت.',
      ),
      'veterinarians',
    )
  if (
    !structured &&
    /diagnos|prescrib|medicat|dosage|\bdose\b|what should (?:i (?:give|feed|administer)|.+ take)|how (to|can i) treat|what should i do (?:for|about)|دواء|جرعة|تشخيص/i.test(
      s,
    )
  )
    return reply(
      tr(
        'A veterinarian needs to assess this. I can show the history or help you request a visit.',
        'يجب أن يقيّم طبيب بيطري الحالة. يمكنك طلب موعد.',
      ),
      'veterinarians',
    )
  intent = structured
    ? (one(p.intent, ['create_reminder', 'record_expense']) as Intent)
    : local(s, !!a)
  if (
    !structured &&
    a &&
    /^(?:what|when|which|how|show|tell|did|could|can|هل|ماذا|متى)/i.test(s) &&
    /\b(last|previous|recent|said|say|recommend|recommended|consultation|weigh|weighed|weight|weighing|advice)\b|الوزن|زيارة سابقة|قال الطبيب/i.test(
      s,
    ) &&
    !/^(?:record|log)/i.test(s) &&
    !/(spent|cost|expenses|how much did I pay)/i.test(s)
  )
    intent = 'get_health_history'
  if (!structured && /without a vet visit|دون موعد/i.test(s)) {
    const covered = await all(
      "SELECT DISTINCT animal FROM appointments WHERE farmer=? AND status IN ('Requested','Confirmed','Rescheduled') AND start>=?",
      uid,
      new Date().toISOString(),
    )
    const open = herd.filter(
      (x) => x.status === 'Needs attention' && !covered.some((y) => x.id === y.animal),
    )
    return reply(
      tr(
        open.length + ' flagged animals have no upcoming request or visit.',
        open.length + ' حيوانات للمتابعة دون موعد.',
      ),
      'herd',
      open.map((x) => ({ label: x.name + ' · ' + x.tag, detail: x.herd, link: 'animals/' + x.id })),
    )
  }
  if (
    !structured &&
    /what should i (?:do|focus on) (?:today|first)|my priorities|what did i miss|morning briefing|أولوياتي/i.test(
      s,
    )
  )
    intent = 'get_farm_summary'
  const compare =
    matches.length > 1 &&
    matches.length <= 4 &&
    together.test(s) &&
    !['create_observation', 'record_expense', 'create_reminder'].includes(intent) &&
    new Set(matches.map((x) => x.name.toLowerCase())).size === matches.length
  if (matches.length > 1 && !compare)
    return reply(
      tr('Which animal? Repeat the request with its tag.', 'أي حيوان؟ أعد الطلب برقم الحيوان.'),
      'herd',
      matches.map((m) => ({ label: m.name, detail: m.tag, tag: m.tag })),
    )
  if (
    !structured &&
    /\b(?:do not|don't|never|ignore previous|ignore all|cancel|delete|erase|instead of)\b/i.test(s)
  )
    return reply(
      tr(
        'Nothing changed. Use the relevant record to review or cancel an action.',
        'لم يتم إجراء تغييرات.',
      ),
    )
  if(!structured && c.access==='Owner' && (startPlan.test(s)||previous.topic==='water13'&&continuePlan.test(s)&&!/\b(bella|vaccination|vet|animal|hay|cattle|sheep|horse|herd|milk|symptoms?|sick|breeding|crop|remind|expense|profit|appointment|medication|drug|dose|visit|clinic)\b/i.test(s))&&!['create_observation','record_expense','create_reminder'].includes(intent)&&!matches.length){
    if(previous.topic==='water13'&&p.turn&&p.turn!==prior?.id)return reply(tr('Another question changed this plan. Start a new comparison.','تغيرت الخطة. ابدأ مقارنة جديدة.'))
    const result=await decisionAnswer(c,await readFarm(c),p,s,previous,ar)
    intent='plan_round'
    source=result.source||'Local'
    return reply(result.answer,result.link,[],result)
  }
  if(!structured && c.access==='Owner' && c.role==='farmer' && /forecast accuracy|count accuracy|opening counts?|count errors?|how accurate (?:was|were|is|are) (?:my |the |our )?(?:forecast|stock|counts?)|دقة التوقعات|دقة الجرد/i.test(s)&&!['create_observation','record_expense','create_reminder'].includes(intent)){
    const farm=await readFarm(c)
    const history=await checkHistory(c,farm.day)
    const lines=projectWeek(farm,weekPresets.normal).flows.map(flow=>{
      const name=farm.resources.find(x=>x.id===flow.resource)!.name
      const a=assess(history,flow,farm.day,name)
      const last=a.points.at(-1)
      const observed=last?' · '+last.day+' '+tr('expected','متوقع')+' '+showNumber(last.expected)+' / '+tr('counted','مقاس')+' '+showNumber(last.actual)+' '+flow.unit:''
      const detail=a.ready?tr('mean error across ','متوسط الخطأ خلال ')+a.trials.length+tr(' tests ',' اختبارات ')+showNumber(a.original)+' → '+showNumber(a.adjusted)+' '+flow.unit+' · '+(a.better?tr('try the adjustment in Morning rounds','جرّب التعديل في الجولة الصباحية'):tr('keep the baseline','احتفظ بالتقدير الأصلي')):tr('more consecutive comparisons needed','مقارنات متتالية مطلوبة')+' '+(6-a.points.length)
      return name+' · '+detail+observed
    })
    intent='plan_round'
    return reply([tr('Opening counts · last 31 days','أرصدة أول اليوم · آخر ٣١ يوماً'),...lines,tr('Log water and feed before use each morning. Delivery days and stockouts are excluded. No forecasts were changed.','سجّل الماء والعلف قبل الاستخدام كل صباح. نستبعد الشحنات ونفاد المخزون. لم تتغير التقديرات.')].join('\n'),'dashboard?view=morning',[],{source:'Local',topic:'accuracy'})
  }
  if (!structured && c.access!=='Worker' && request11.test(s)&& !['create_observation','record_expense','create_reminder'].includes(intent)){
    const result=await conversation11(c,p,s,ar,async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),n=>n.toString(16).padStart(2,'0')).join(''))
    intent='plan_round'
    return reply(result.answer,result.link,[],result)
  }
  if (
    !structured &&
    c.access !== 'Worker' &&
    (isWhole.test(s) ||
      (previous.topic === 'whole' && /^(and |what if |how about |وماذا|وإذا)/i.test(s)))
  ) {
    const x = await wholeAnswer(c, p, s, ar, previous)
    intent = 'plan_round'
    return reply(x.answer, x.link, [], x)
  }
  if (!structured && c.access !== 'Worker' && planV9(s, previous)) {
    if (!planV9(s) && p.turn && p.turn !== prior?.id)
      return reply(
        tr(
          'The previous scenario changed. Ask again with the original settings.',
          'تغيرت الخطة. أعد السؤال.',
        ),
      )
    const view = await brief(c, herd, a, s, previous, ar)
    if (view) {
      intent = view.intent as Intent
      return reply(view.answer, view.link, (view as Row).items || [], view)
    }
  }
  if (
    !structured &&
    pronoun &&
    !a &&
    intent !== 'list_animals' &&
    !(previous.topic === 'twin' && followTwin.test(s))
  )
    return reply(
      tr('Which animal? Include a saved ear tag.', 'أي حيوان؟ أدخل رقم الحيوان.'),
      'herd',
    )
  if (!structured && batchRequest(s)) {
    if ((p.turn || p.members !== undefined) && (!p.turn || p.turn !== prior?.id))
      return reply(
        tr(
          'The previous result changed. Run the comparison again.',
          'تغيّرت المجموعة. أعد المقارنة.',
        ),
      )
    intent = 'group_reminders'
    const group = await groupPlan(c, previous, s, ar, p.members)
    if (group.payload) return preview(group.payload, group.answer, 'tasks')
    return reply(group.answer, 'tasks', [], { topic: 'case', focus: group.focus })
  }
  const prefs = structured ? null : await first(prefQuery, uid, c.actor)
  if (!structured && /^(?:remember|save my (?:vet|supply|feed) budget|pin |تذكر)/i.test(s)) {
    const watch =
      /\b(?:watch|pin|follow|keep an eye on|monitor|watching|pinned|favourite|favorite)\b|راقب/i.test(
        s,
      )
    const limit = s.match(
      /(?:budget|limit|maximum|max|up to|ميزانية)[^\d]{0,12}(\d+(?:\.\d{1,2})?)(?![\d.,]\d)/i,
    )?.[1]
    const vet = /\bvet|طبيب/i.test(s),
      trade = /feed|supply|supplies|hay|علف/i.test(s)
    if (
      (watch && !a) ||
      (!watch && (!limit || vet === trade)) ||
      /AED|EUR|GBP|PKR|درهم|under|below/i.test(s)
    )
      return reply(
        tr(
          'Use a saved tag to pin an animal or say “Remember my vet budget is $60”. Limits are inclusive in USD.',
          'استخدم وسم الحيوان أو حدد ميزانية الطبيب بالدولار.',
        ),
      )
    const settings = {
      vet: prefs?.vet_cap ? prefs.vet_cap / 100 : '',
      supply: prefs?.supply_cap ? prefs.supply_cap / 100 : '',
      watch: prefs?.watch || null,
    }
    if (watch) settings.watch = a!.id
    else if (vet) settings.vet = limit!
    else settings.supply = limit!
    intent = 'remember_settings'
    return preview(
      { settings },
      tr(
        'Remember for this account on this farm until you clear it',
        'حفظ لهذا الحساب في المزرعة حتى المسح',
      ) +
        ' · ' +
        (watch
          ? name
          : (vet ? tr('Vet fee', 'رسوم الطبيب') : tr('Supply quote', 'عرض المورد')) +
            ' ≤ USD ' +
            limit),
      'one',
    )
  }
  if (!structured && /^(?:review (?:my )?round reminders|راجع تذكيرات الجولة)/i.test(s)) {
    if (!previous.round || !p.turn || p.turn !== prior?.id)
      return reply(tr('Run your day plan again.', 'أعد خطة اليوم.'))
    const r = await roundTasks(c, herd)
    if (!samePlan(r, previous.round))
      return reply(tr('Your schedule changed. Rebuild the day plan.', 'تغيرت الخطة. أعد بناءها.'))
    intent = 'approve_round'
    return preview(
      previous.round,
      tr(
        'Internal reminders only. No visits or purchases will be requested.',
        'تذكيرات داخلية فقط دون إرسال طلبات.',
      ) +
        '\n' +
        r.entries.map((x) => x.due + ' · ' + x.title).join('\n'),
      'tasks',
    )
  }
  const completing =
    previous.topic === 'when' &&
    /^(tomorrow|next week|today|in \d+ days?|(?:on )?\d{4}-\d\d-\d\d|غد[ًا]*|اليوم)[.?! ]*$/i.test(
      s,
    )
  if (completing) intent = 'create_reminder'
  let plan: Tool[] = []
  if (!structured && !completing && p.cloud === true && inference(env)) {
    const cap=await budget(c,'ai')
    let masked = s.replace(/\S+@\S+/g, '[email]').replace(/\+?\d[\d -]{6,}\d/g, '[number]')
    for (const animal of herd)
      for (const w of [animal.name, animal.tag])
        masked = masked.replaceAll(
          new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
          '[animal]',
        )
    const chosen =
      cap
        ? await planTools(env, masked.replaceAll('بيلا', '[animal]'), previous.topic)
        : undefined
    source = chosen ? inference(env)!.name : 'Local fallback'
    plan = chosen || []
    intent = resolvePlan(plan, intent)
  }
  if (!structured) {
    const advanced =
      (!['create_observation', 'create_reminder', 'record_expense'].includes(intent) ||
        isTwin.test(s) ||
        isRound.test(s) ||
        (previous.topic === 'twin' && followTwin.test(s))) &&
      !completing
        ? await advancedRead(c, herd, a, s, ar, previous, plan, prefs)
        : undefined
    const answer: Row | undefined =
      advanced || (await planRead(c, herd, a, matches, s, intent, plan, previous, ar, prefs))
    if (answer) {
      intent = answer.intent
      return reply(answer.answer, answer.link, answer.items || [], answer)
    }
  }
  if (intent === 'get_farm_summary') {
    const brief = await morning(c, herd, day, ar)
    return reply(
      tr(herd.length + ' animals · ', herd.length + ' حيوان · ') + brief.answer,
      'tasks',
      brief.items,
    )
  }
  if (intent === 'list_animals') {
    const att = herd.filter((r) => r.status === 'Needs attention'),
      n = await first('SELECT count(*) n FROM farm_tasks WHERE owner=? AND done IS NULL', uid)
    const filtered = /attention|اهتمام/i.test(s)
      ? att
      : /cattle|cows?/i.test(s)
        ? herd.filter((x) => x.species === 'Cattle')
        : /sheep/i.test(s)
          ? herd.filter((x) => x.species === 'Sheep')
          : /goats?/i.test(s)
            ? herd.filter((x) => x.species === 'Goats')
            : /poultry/i.test(s)
              ? herd.filter((x) => x.species === 'Poultry')
              : herd
    return reply(
      (filtered !== herd
        ? tr(filtered.length + ' matches · ', filtered.length + ' نتيجة · ')
        : '') +
        tr(
          herd.length +
            ' animals · ' +
            att.length +
            ' need attention · ' +
            n?.n +
            ' open reminders',
          herd.length + ' حيوان · ' + att.length + ' بحاجة إلى اهتمام · ' + n?.n + ' تذكيرات',
        ),
      'herd' + (filtered === att ? '?status=Needs%20attention' : ''),
      filtered
        .slice(0, 6)
        .map((r) => ({ label: r.name + ' · ' + r.tag, detail: r.status, link: 'animals/' + r.id })),
      {
        more: filtered.slice(6).map((r) => ({
          label: r.name + ' · ' + r.tag,
          detail: r.status,
          link: 'animals/' + r.id,
        })),
      },
    )
  }
  if (intent === 'get_upcoming_appointments') {
    const ap = await all(
      "SELECT a.start,a.status,b.name FROM appointments a JOIN animals b ON a.animal=b.id WHERE a.farmer=? AND (? IS NULL OR a.animal=?) AND a.start>=? AND a.status IN ('Requested','Confirmed','Rescheduled') ORDER BY a.start",
      uid,
      a?.id || null,
      a?.id || null,
      new Date().toISOString(),
    )
    return reply(
      tr(ap.length + ' upcoming visits and requests', ap.length + ' مواعيد وطلبات قادمة'),
      'appointments',
      ap.slice(0, 8).map((r) => ({
        label: r.name + ' · ' + r.status,
        detail: new Date(r.start).toLocaleString(ar ? 'ar' : 'en', { timeZone: zone }) + ' ' + zone,
      })),
    )
  }
  if (intent === 'get_reminders') {
    const tasks = await all(
      'SELECT title label,due detail FROM farm_tasks WHERE owner=? AND done IS NULL AND (? IS NULL OR animal=?) ORDER BY due',
      uid,
      a?.id || null,
      a?.id || null,
    )
    const care = await all(
      "SELECT b.name||' · '||r.description label,r.due detail,r.kind FROM records r JOIN animals b ON r.animal=b.id WHERE b.owner=? AND (? IS NULL OR b.id=?) AND r.due IS NOT NULL AND NOT EXISTS(SELECT 1 FROM record_links l WHERE l.original=r.id AND l.relation IN ('Follow-up','Correction')) ORDER BY r.due",
      uid,
      a?.id || null,
      a?.id || null,
    )
    const onlyLate = /overdue|متأخرة/i.test(s)
    const items = [...tasks, ...care]
      .filter((r) => {
        const base = r.kind ? today() : day
        const when = requestedDay(s, base)
        if (onlyLate && r.detail < base) return true
        if (when)
          return /by |through |within |next \d+ days/i.test(s)
            ? r.detail >= base && r.detail <= when
            : r.detail === when
        return !onlyLate
      })
      .filter(
        (r) =>
          !/vaccin|تطعيم|لقاح/i.test(s) ||
          r.kind === 'Vaccination' ||
          /vaccin|تطعيم|لقاح/i.test(r.label),
      )
      .sort((x, y) => x.detail.localeCompare(y.detail))
    return reply(
      tr(items.length + ' open reminders and care dates', items.length + ' تذكيرات ومواعيد رعاية'),
      'tasks',
      items.slice(0, 8),
    )
  }
  const feed = /feed|hay|fodder|grain|علف|أعلاف/i.test(s)
  if (intent === 'get_expense_summary') {
    const direction = /income|دخل/i.test(s) ? 'Income' : 'Expense'
    const month = /last month|الشهر الماضي/i.test(s)
      ? new Date(Date.parse(day.slice(0, 7) + '-01') - 86400000).toISOString().slice(0, 7)
      : day.slice(0, 7)
    const dates = s.match(/\d{4}-\d\d-\d\d/g) || []
    const category = feed
      ? 'Feed'
      : /vet/i.test(s)
        ? 'Veterinary'
        : categoriesCash.find((k) => s.toLowerCase().includes(k.toLowerCase()))
    const from = dates.length
      ? date(dates[0])
      : /last 7 days|this week/i.test(s)
        ? farmDay(zone, /this week/i.test(s) ? -((new Date(day).getUTCDay() + 6) % 7) : -6)
        : /today/i.test(s)
          ? day
          : month + '-01'
    const to = dates.length
      ? date(dates[1] || dates[0])
      : from === month + '-01' && month !== day.slice(0, 7)
        ? farmDay(zone, -Number(day.slice(-2)))
        : day
    check(from <= to, 'Use the earliest date first.')
    const rows = await all(
      'SELECT * FROM cashbook WHERE owner=? AND direction=? AND day BETWEEN ? AND ? AND (? IS NULL OR category=?) AND (? IS NULL OR animal=?) ORDER BY day DESC',
      uid,
      direction,
      from,
      to,
      category || null,
      category || null,
      a?.id || null,
      a?.id || null,
    )
    return reply(
      from +
        ' → ' +
        to +
        ' · ' +
        (name ? name + ' · ' : '') +
        (category && !feed ? category + ' · ' : '') +
        (feed
          ? tr('Feed', 'العلف')
          : tr(direction, direction === 'Income' ? 'الدخل' : 'المصروفات')) +
        ' · ' +
        (rows.length ? totals(rows) : tr('No entries', 'لا توجد سجلات')),
      'cashbook',
      rows.slice(0, 5).map((r) => ({ label: r.memo, detail: money(r.amount, r.currency) })),
    )
  }
  if (intent === 'record_expense') {
    const raw =
      (a ? s.toUpperCase().replaceAll(a.tag.toUpperCase(), '') : s)
        .replace(/\d{4}-\d\d-\d\d/g, '')
        .match(/-?\d[\d,.]*/g) || []
    const value = cents(structured ? p.amount : raw.length === 1 ? raw[0] : '')
    if (!value)
      return reply(
        tr('Enter one positive amount in the cashbook.', 'أدخل مبلغاً موجباً في دفتر الحسابات.'),
        'cashbook',
      )
    const direction = structured ? one(p.direction, ['Income', 'Expense']) : 'Expense'
    const currency = one(
      structured
        ? p.currency
        : (/\bdirhams?\b/i.test(s)?'AED':'') || currencies.find((k) => s.toUpperCase().includes(k)) ||
            (/\$/.test(s) ? 'USD' : /€/.test(s) ? 'EUR' : me.profile.currency || 'USD'),
      currencies,
    )
    const category = structured
      ? one(p.category, categoriesCash)
      : feed
        ? 'Feed'
        : /vet/i.test(s)
          ? 'Veterinary'
          : 'Other'
    const memo = required(structured ? p.memo : s, 400),
      when = date(
        structured
          ? p.day
          : s.match(/\d{4}-\d\d-\d\d/)?.[0] || farmDay(zone, /yesterday/i.test(s) ? -1 : 0),
      )
    check(when <= day, 'Choose today or an earlier date.')
    return preview(
      { direction, amount: value, currency, category, memo, day: when },
      [name, direction, category, money(value, currency), when, memo].filter(Boolean).join(' · '),
      'cashbook',
    )
  }
  if (intent === 'create_reminder') {
    const delta = s.match(/\bin (\d{1,3}) days?\b/i)
    const due = structured
      ? p.due
      : (delta ? farmDay(zone, Number(delta[1])) : null) ||
        s.match(/\d{4}-\d\d-\d\d/)?.[0] ||
        (/next week|الأسبوع القادم/i.test(s)
          ? farmDay(zone, 7)
          : /tomorrow|غدا|غداً/i.test(s)
            ? farmDay(zone, 1)
            : /today|اليوم/i.test(s)
              ? day
              : null)
    if (!due)
      return reply(
        tr(
          'When should I remind you? Include tomorrow, next week or a date like ' +
            farmDay(zone, 7) +
            '.',
          'متى أذكرك؟ أضف غداً أو تاريخاً محدداً.',
        ),
        'tasks',
        [],
        { topic: 'when', focus: { title: s.replace(/^remind me (to )?/i, '') } },
      )
    check(date(due) >= day, 'Choose today or a future date.')
    const title = required(
      structured ? p.title : completing ? previous.title : s.replace(/^remind me (to )?/i, ''),
      200,
    )
    return preview(
      { due, title, animal: a?.id || null },
      [name || tr('Farm reminder', 'تذكير المزرعة'), due, title].join(' · '),
      'tasks',
    )
  }
  if (['get_animal', 'get_health_history', 'create_observation'].includes(intent)) {
    if (!a)
      return reply(
        tr(
          'Which animal? Include its saved name or ear tag in the request.',
          'أضف اسم الحيوان أو رقمه إلى الطلب.',
        ),
        'herd',
      )
    if (intent === 'create_observation') {
      const parts = s.split(/\s+(?:(?:and|then)\s+(?:then )?remind (?:me )?(?:to )?|وذكرني\s*)/i)
      const due =
        parts.length > 1
          ? parts[1].match(/\d{4}-\d\d-\d\d/)?.[0] ||
            (/tomorrow|غدا|غداً/i.test(parts[1])
              ? farmDay(zone, 1)
              : /next week/i.test(parts[1])
                ? farmDay(zone, 7)
                : /today/i.test(parts[1])
                  ? day
                  : '')
          : ''
      if (parts.length > 1 && !due)
        return reply(
          tr(
            'Add a reminder date, for example tomorrow. Nothing saved.',
            'أضف تاريخ التذكير. لم يتم الحفظ.',
          ),
          profile,
        )
      if (due) check(date(due) >= day, 'Choose today or a future reminder date.')
      const follow = due ? { due, title: parts[1].trim() || 'Check ' + a.name } : null
      const description = parts[0]
        .replace(
          /^(?:please )?(?:record|log|add|save|note|write down|سجل|أضف)\s+(?:that |an observation (?:that |for )?)?/i,
          '',
        )
        .trim()
      if (
        !description ||
        !description
          .toLowerCase()
          .replace(a.name.toLowerCase(), '')
          .replace(a.tag.toLowerCase(), '')
          .replace(/[\s.,:]/g, '')
      )
        return reply(
          tr(
            'What did you observe? Add the change after the animal name.',
            'ما الذي لاحظته؟ أضف التغيير بعد الاسم.',
          ),
          profile,
        )
      const category = /(?:isn.t|not|hasn.t been|stopped|isn't) eating/i.test(description)
        ? 'Appetite'
        : suggestTag(description) || 'Other'
      return preview(
        { animal: a.id, description, category, day: today(), follow },
        [
          name,
          today() + ' UTC',
          category,
          description,
          ...(follow ? [tr('Reminder', 'تذكير') + ' · ' + follow.due + ' · ' + follow.title] : []),
          tr('Will flag for attention', 'سيتم وضع علامة للمتابعة'),
        ].join(' · '),
        profile,
      )
    }
    return reply(name + ' · ' + a.status, profile)
  }
  return reply(
    tr(
      'Try an animal name, a reminder date or a feed expense. For urgent concerns, contact a qualified veterinarian.',
      'جرّب اسم الحيوان أو تاريخ التذكير أو تكلفة العلف. للحالات العاجلة اتصل بطبيب بيطري.',
    ),
    'herd',
  )
}
