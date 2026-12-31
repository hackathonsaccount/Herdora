import { projectionLink } from '../lib/daily'
import { useState } from 'react'
import {
  ArrowRight,
  CloudSun,
  Droplets,
  Tractor,
  Leaf,
  Waypoints,
  ClipboardCheck,
  FileDown,
  Plus,
  TriangleAlert,
  Bot,
  ArrowUpRight,
  Wallet,
  CloudRain,
  Sun,
  ThermometerSun,
  ChevronRight,
  Users,
  Check,
  Package,
  LayoutGrid,
  NotebookPen,
} from 'lucide-react'
import type { Row } from '../lib/common'
import {
  demoItems,
  fieldStats,
  calculate,
  radar,
  finance,
  report,
  suggestions,
  validScenario,
  presets,
  tabs,
  catalog,
  descriptor,
  text,
  fmt,
  type Snapshot,
} from '../lib/whole'
import { examples, project } from '../lib/resources'
import { A, useApp } from './ui'
import { practiceLink } from './practice-links'
const tabLabels = [
  'Today|اليوم',
  'Farm twin|المزرعة',
  'Scenario Lab|المحاكاة',
  'Risk Radar|المخاطر',
  'Action plan|خطة العمل',
  'Records|السجلات',
  'Finance|المالية',
  'Report|التقرير',
]
const scenarios = [
  'Reset|إعادة',
  'Heat + feed|حر وعلف',
  'Drought|الجفاف',
  'Feed prices|أسعار العلف',
  'Outage|توقف',
  'Crop stress|إجهاد المحاصيل',
  'Expansion|توسع',
]
const strategies = ['Conservative|محافظ', 'Balanced|متوازن', 'Growth|نمو']
const goals = [
  'Target 10% less irrigation. Hold farm size.|خفض الري بنسبة ١٠٪ دون توسع',
  'Target 5% off feed. Model half the expansion.|خصم ٥٪ على العلف ونصف التوسع',
  'List price. Model full expansion.|السعر الكامل والتوسع الكامل',
]
const icons: Record<string, any> = {
  asset: Tractor,
  field: Leaf,
  water: Droplets,
  feeding: Package,
  staff: Users,
  work: ClipboardCheck,
  weather: CloudSun,
  purchase: Package,
  budget: Wallet,
}
export function WholeDemo() {
  const { run, busy, go, m, params } = useApp()
  const cases = [
    ['normal', 'Routine', 'No added stress'],
    ['heat', 'Heatwave', 'Water demand +20% · Feed price +15%'],
    ['dry', 'Drought', 'Opening water −30% · Demand +10%'],
    ['repair', 'Pump outage', 'Six hours without the main pump'],
  ]
  const [key, set] = useState(cases.find((c) => c[0] === params.get('case'))?.[0] || 'normal')
  const day = new Date().toISOString().slice(0, 10)
  const s: Snapshot = {
    day,
    items: demoItems(day),
    resources: examples(day),
    animals: [],
    tasks: [],
    cash: [],
    currency: 'USD',
    gaps: [],
    demo: true,
  }
  const v = presets[key],
    base = calculate(s, presets.normal),
    model = calculate(s, v)
  const flow = model.flows.find((x) => x.unit === 'L')!,
    cost = model.operating - base.operating
  const dollars = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const destination = projectionLink('morning', v)
  const prior = m?.scope && m?.role === 'farmer'
  const [index, inspect] = useState(-1)
  const active =
    index < 0 ? (flow.first ? flow.daily.findIndex((x: Row) => x.day === flow.first) : 6) : index
  const reading = flow.daily[active]
  const headline = flow.blocked
    ? fmt(flow.blocked) + ' L blocked.'
    : flow.supplyGap
      ? fmt(flow.supplyGap) + ' L short.'
      : fmt(flow.available) + ' L left.'
  return (
    <main className="wf wd wd12">
      <div className="wdArt">
        <A href="/">HERDORA</A>
        <span>V14 · PRACTICE FARM</span>
      </div>
      <section>
        <div className="wk">HERDORA ONE · WEEKLY OUTLOOK</div>
        <h1>Will the water last?</h1>
        <div className="week-switch" aria-label="Choose a scenario" role="group">
          {cases.map(([k, title]) => (
            <button
              key={k}
              aria-pressed={key === k}
              onClick={() => {
                set(k)
                inspect(-1)
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="week-body">
          <div aria-live="polite">
            <small>{cases.find((c) => c[0] === key)?.[2]}</small>
            <h2>{headline}</h2>
            <p>
              {flow.blocked
                ? 'The tank has enough water. Check pump access before buying more.'
                : flow.supplyGap
                  ? 'A delivery is needed by day ' +
                    (flow.daily.findIndex((x: Row) => x.shortage > 0) + 1) +
                    '. Test the timing before drafting a request.'
                  : 'The tank finishes the week at its reserve. Try a heatwave to see when the supply runs out.'}
            </p>
            <strong>USD {dollars(model.operating)} · linked costs</strong>
            <small>
              {cost ? 'USD ' + dollars(cost) + ' above routine' : 'Water, feed and repairs'} · 7
              days
            </small>
          </div>
          <div className="week-plot">
            <div>
              <b>Tank level</b>
              <span>Opens at {fmt(flow.opening)} L</span>
            </div>
            <div className="week-bars" role="group" aria-label="Closing stock by day">
              {flow.daily.map((x: Row, i: number) => (
                <button
                  key={x.day}
                  aria-pressed={active === i}
                  aria-label={
                    'Day ' +
                    (i + 1) +
                    ', ' +
                    fmt(x.stock) +
                    ' litres remaining, ' +
                    fmt(x.shortage + x.blocked) +
                    ' litres unmet'
                  }
                  onClick={() => inspect(i)}
                >
                  <span>
                    <i
                      data-alert={!!(x.blocked + x.shortage)}
                      style={{
                        height: Math.max(4, (100 * x.stock) / Math.max(1, flow.opening)) + '%',
                      }}
                    />
                  </span>
                  <b>{i + 1}</b>
                </button>
              ))}
            </div>
            <div role="status">
              <b>
                Day {active + 1} · {fmt(reading.stock)} L left
              </b>
              <span>{fmt(reading.blocked + reading.shortage)} L unmet</span>
            </div>
          </div>
        </div>
        <div className="wa">
          <button
            className="wg"
            disabled={busy}
            onClick={() => (prior ? go(destination) : run('demo', { role: 'farmer' }, destination))}
          >
            {busy ? 'Opening rounds…' : prior ? 'Continue on your practice farm' : 'Open the farm'}
          </button>
          {key === 'heat' && (
            <button
              className="demo-one13"
              disabled={busy}
              onClick={() =>
                prior
                  ? go('/farmer/one?mode=water13')
                  : run('demo', { role: 'farmer' }, '/farmer/one?mode=water13')
              }
            >
              Ask HERDORA One
            </button>
          )}
          <A href="/demo?clinic=1">Clinic demo</A>
          <A href="/demo">Original film</A>
        </div>
        <small>
          Fictional sample ·{' '}
          {prior
            ? 'Your previous practice edits may change the result.'
            : 'Explore the same scenario in Morning Rounds.'}{' '}
          No payments or messages sent.
        </small>
      </section>
    </main>
  )
}
function Forecast({ days, ar }: { days: Row[]; ar: boolean }) {
  const max = Math.max(1, ...days.map((x) => x.use))
  return (
    <div className="wch" aria-label={ar ? 'الطلب اليومي على المياه' : 'Daily water demand'}>
      {days.map((x) => (
        <div key={x.day}>
          <small>{fmt(x.use)}</small>
          <div className="wbar" style={{ height: Math.max(x.use ? 4 : 0, (96 * x.use) / max) }}>
            <i style={{ height: (x.use ? (100 * x.short) / x.use : 0) + '%' }} />
          </div>
          <small>{x.day.slice(5)}</small>
        </div>
      ))}
    </div>
  )
}
function editorOptions(s: Snapshot, ref: string, id?: string): Row[] {
  if (ref === 'herd')
    return Array.from(new Set(s.animals.map((a) => a.herd)))
      .filter(Boolean)
      .map((name) => ({ id: name, name }))
  if (['kg', 'L', 'any'].includes(ref))
    return s.resources.filter((r) => ref === 'any' || r.unit === ref)
  return s.items.filter((i) => i.kind === ref && i.id !== id)
}
function Editor({
  s,
  kind,
  old,
  ar,
  close,
}: {
  s: Snapshot
  kind: string
  old: Row
  ar: boolean
  close: () => void
}) {
  const { run, busy, flash } = useApp()
  const t = (str: string) => text(str, ar)
  const [image, picture] = useState<Row>()
  const [review, preview] = useState<Row>()
  const fields = catalog[kind][1]
  const [form, set] = useState<Row>(
    Object.fromEntries(
      Object.entries(fields).map(([k, spec]) => {
        const o = descriptor(spec)
        return [
          k,
          old[k] ?? (o.mode === '@' ? s.day : o.mode === '!' ? o.options.split(',')[0] : ''),
        ]
      }),
    ),
  )
  const link = (k: string) => editorOptions(s, descriptor(fields[k]).options, old.id)
  const display = (k: string) => link(k).find((x) => x.id === form[k])?.name || form[k] || '—'
  return (
    <form
      className="wc"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!review) {
          preview(form)
          return
        }
        const res = await run(
          'farmItem',
          { kind, id: old.id, revision: old.revision, entry: form, image, confirm: true },
          undefined,
          t('Record saved|تم الحفظ'),
        )
        if (res) close()
      }}
    >
      <div className="wa">
        <h3>{review ? t('Review entry|راجع السجل') : t(catalog[kind][0])}</h3>
        <button type="button" onClick={close}>
          {t('Cancel|إلغاء')}
        </button>
      </div>
      <div className="wgrid">
        {Object.entries(fields).map(([k, spec]) => {
          const { mode, options, label } = descriptor(spec)
          const choices =
            mode === '%'
              ? link(k)
              : mode === '!'
                ? options.split(',').map((id) => ({ id, name: id }))
                : []
          const attr = {
            value: form[k],
            onChange: (e: any) => set({ ...form, [k]: e.target.value }),
            required:
              mode !== '?' &&
              !(
                mode === '%' &&
                ['asset', 'field', 'person', 'before', 'group'].includes(k) &&
                !(kind === 'lot' && k === 'field')
              ),
          }
          return (
            <label key={k}>
              {t(label)}
              {attr.required ? ' *' : ''}
              {review ? (
                <div>{String(display(k))}</div>
              ) : mode === '%' || mode === '!' ? (
                <select {...attr}>
                  <option value="">
                    {k === 'group'
                      ? t('Whole farm|كل المزرعة')
                      : choices.length
                        ? '—'
                        : t('Add a linked record first|أضف سجلاً مرتبطاً')}
                  </option>
                  {choices.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...attr}
                  type={mode === '@' ? 'date' : '#~'.includes(mode) ? 'number' : 'text'}
                  min={mode === '#' ? 0 : undefined}
                  step={['interval', 'newHeads'].includes(k) ? 1 : 'any'}
                  maxLength={k === 'note' ? 650 : 90}
                />
              )}
            </label>
          )
        })}
      </div>
      {kind === 'log' && (
        <div>
          <p>
            {t(
              'Photo evidence · Describe what you see in the note. This workflow saves the photo privately without sending it to AI. Record when, where and what changed.|صورة خاصة · اكتب الوقت والمكان وما تغير. لا يتم إرسال الصور للذكاء الاصطناعي.',
            )}
          </p>
          {!review && (
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0]
                picture(undefined)
                if (!file) return
                if (file.size > 1200000) {
                  e.currentTarget.value = ''
                  flash('1.2 MB maximum')
                  return
                }
                const r = new FileReader()
                r.onload = () => picture({ name: file.name, encoded: r.result })
                r.readAsDataURL(file)
              }}
            />
          )}
          {image && <img src={image.encoded} alt="Observation preview" width="180" />}
        </div>
      )}
      <div className="wa">
        {review && (
          <button type="button" onClick={() => preview(undefined)}>
            {t('Back|رجوع')}
          </button>
        )}
        <button disabled={busy} className="wg">
          {review ? t('Confirm and save|تأكيد وحفظ') : t('Review entry|مراجعة')}
          <ChevronRight />
        </button>
      </div>
    </form>
  )
}
export function WholeFarm() {
  const { d, m, run, busy, params, flash } = useApp()
  const s: Snapshot = {
    ...d.whole,
    animals: d.animals,
    tasks: d.tasks,
    cash: d.cash,
    currency: d.farm.currency,
    resources: d.resources.rows,
    demo: !!m.scope,
  }
  const [ar, lang] = useState(() => {
      try {
        return localStorage.getItem('herdora.whole.ar') === '1'
      } catch {
        return false
      }
    }),
    t = (str: string) => text(str, ar)
  const [view, show] = useState<string>(tabs.find((x) => x === params.get('view')) || 'overview')
  const [kind, choose] = useState(
      Object.hasOwn(catalog, params.get('kind') || '') ? params.get('kind')! : 'field',
    ),
    [edit, editing] = useState<Row>()
  const [v, setV] = useState<Row>(() => {
    const raw = Object.fromEntries(
      Object.keys(presets.normal).map((k) => [
        k,
        typeof presets.normal[k] === 'boolean'
          ? params.get(k) === 'true'
          : Number(params.get(k) || 0),
      ]),
    )
    return validScenario(raw) ? raw : presets.normal
  })
  const [strategy, pick] = useState(
      ['0', '1', '2'].includes(params.get('strategy') || '') ? Number(params.get('strategy')) : 1,
    ),
    [picked, select] = useState<string[]>([]),
    [pending, review] = useState<Row>(),
    [ai, tell] = useState<Row>(),
    [health, status] = useState<Row>()
  const f = calculate(s, v, strategy),
    base = calculate(s, presets.normal),
    fin = finance(s),
    alerts = radar(s, v, strategy),
    drafts: Row[] = suggestions(s, v, strategy)
  const money = (n: number) => s.currency + ' ' + fmt(n)
  const active = Object.keys(v).some((k) => v[k] !== presets.normal[k]) || strategy !== 1
  const items = (k: string) => s.items.filter((i) => i.kind === k)
  const who = (id: string) =>
    s.items.find((i) => i.id === id)?.name || s.resources.find((i) => i.id === id)?.name || ''
  const owner = d.whole.owner
  const reset = () => {
    review(undefined)
    select([])
    tell(undefined)
  }
  const change = (v: Row, j = strategy) => {
    setV(v)
    pick(j)
    reset()
  }
  const jump = (n: string) => {
    show(n)
    editing(undefined)
    review(undefined)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const records = (k: string) => {
    choose(k)
    jump('records')
  }
  const next = (n: string, l: string) => (
    <button className="wg" onClick={() => jump(n)}>
      {t(l)} <ArrowRight />
    </button>
  )
  const demand = (
    <article className="wc">
      <div className="wa">
        <h3>
          <Droplets />
          {t('Water demand · L|الطلب على المياه · لتر')}
        </h3>
        <small>{t('7 DAYS|٧ أيام')}</small>
      </div>
      <Forecast days={f.days} ar={ar} />
      <div className="wa">
        <small>
          <i className="wdot" />
          {t('Delivered|تم توصيله')}
        </small>
        <small>
          <i className="wdot orange" />
          {t('Unmet|عجز')} · {fmt(f.short)} L
        </small>
        <A href="/farmer/twin?multi=1">{t('Stock & deliveries|المخزون والشحنات')} ↗</A>
      </div>
    </article>
  )
  const journal = (x: Row) => {
    const Icon = icons[x.kind] || NotebookPen
    return (
      <button
        className="witem"
        key={x.id}
        onClick={() => {
          records(x.kind)
          if (owner) editing(x)
        }}
      >
        <Icon />
        <span>
          <strong>{x.name}</strong>
          <small>
            {[
              x.crop,
              x.day,
              x.state,
              x.role,
              x.type,
              who(x.water),
              who(x.person),
              who(x.asset),
              who(x.resource),
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </span>
        <ChevronRight />
      </button>
    )
  }
  const tasks: Row[] = [
    ...items('work').filter((w) => w.state !== 'Done'),
    ...s.tasks.filter((w) => !w.done).map((w) => ({ ...w, name: w.title, day: w.due })),
  ].sort((a, b) => a.day.localeCompare(b.day))
  const latest =
    report(s, v, strategy, ar) +
    (owner && d.whole.history?.length
      ? '\n\nRecent opening counts · farm days\n' +
        d.whole.history
          .slice(0, 7)
          .map(
            (h: Row) =>
              h.day +
              ' · ' +
              h.readings.map((r: Row) => r.name + ' ' + fmt(r.amount) + ' ' + r.unit).join(' / ') +
              ' · ' +
              h.note,
          )
          .join('\n')
      : '') +
    '\n\nAssignment outcomes\n' +
    items('log')
      .filter((x) => x.assignment)
      .map((x) => x.day + ' · ' + x.name + ' · ' + x.note)
      .join('\n')
  const insight =
    owner && d.provider ? (
      <div className="wc">
        <h3>
          <Bot /> HERDORA One
        </h3>
        <p>
          {t(
            'Share scenario percentages, modelled totals and risk categories with FreeAI to prioritise checks. Names, notes and images stay private.|شارك النسب والتقديرات وفئات المخاطر فقط لترتيب الأولويات.',
          )}
        </p>
        <button
          disabled={busy}
          onClick={async () =>
            tell(await run('farmExplain', { strategy, scenario: v, confirm: true }))
          }
        >
          {t('Ask FreeAI to prioritise|ترتيب الأولويات')}
        </button>
        {ai && (
          <div role="status">
            <p>
              {ai.status === 'ready'
                ? 'FreeAI · ' + (ai.resolved || d.provider.model)
                : t('Local plan retained|الخطة المحلية') + ' · ' + ai.status}
            </p>
            {(ai.focus || [])
              .flatMap((k: string) => alerts.filter((a) => a.type === k).slice(0, 1))
              .map((a: Row) => (
                <p key={a.key}>
                  <strong>{a.action}</strong> · {a.evidence} · {a.impact}
                </p>
              ))}
          </div>
        )}
      </div>
    ) : null
  const topline = (
    <div className="wmetrics">
      {[
        [t('Herd|القطيع'), s.animals.length, t('Open herd|الحيوانات'), '/farmer/herd'],
        [t('Fields|الحقول'), fmt(f.acres) + ' ac', f.fields.length + ' ' + t('fields|حقول'), 'map'],
        [
          t('Water · 7d|الماء · أسبوع'),
          fmt(f.water) + ' L',
          fmt(f.short) + ' L ' + t('gap|عجز'),
          'lab',
        ],
        [t('Open tasks|مهام مفتوحة'), tasks.length, t('Review plan|راجع الخطة'), 'plan'],
      ].map(([a, b, c, k]) => (
        <button
          key={a}
          onClick={() =>
            String(k).startsWith('/') ? location.assign(practiceLink(String(k))) : jump(String(k))
          }
        >
          <small>{a}</small>
          <strong>{b}</strong>
          <span>{c} ↗</span>
        </button>
      ))}
    </div>
  )
  return (
    <section className="wf" dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'en'}>
      <div className="wa">
        {owner && (
          <A href={projectionLink('morning', v, strategy)}>
            ← {t('Morning rounds|الجولة الصباحية')}
          </A>
        )}
        <div className="wk">
          {s.demo ? t('Fictional farm|مزرعة تجريبية') : d.farm.name} / {s.day}
        </div>
        <button
          onClick={() => {
            lang(!ar)
            try {
              localStorage.setItem('herdora.whole.ar', ar ? '0' : '1')
            } catch {}
          }}
        >
          {ar ? 'English' : 'العربية'}
        </button>
      </div>
      <div className="wn">
        {tabs.map((k, i) => (
          <button
            ref={(node) => {
              if (node && view === k && node.parentElement) {
                const bar = node.parentElement
                if (bar.scrollWidth > bar.clientWidth)
                  bar.scrollLeft =
                    node.offsetLeft - bar.offsetLeft - (bar.clientWidth - node.offsetWidth) / 2
              }
            }}
            aria-pressed={view === k}
            key={k}
            onClick={() => jump(k)}
          >
            {t(tabLabels[i])}
          </button>
        ))}
      </div>
      {active && (
        <div className="wa ws">
          <strong>
            {t('Simulation|محاكاة')} · {t(strategies[strategy])} · {t('water|الماء')} +{v.heat}% / −
            {v.drought}% · {t('feed|العلف')} +{v.feed}% {v.down ? ' · ' + t(scenarios[4]) : ''}
            {v.crop ? ' · ' + t(scenarios[5]) : ''}
            {v.expansion ? ' · ' + t(scenarios[6]) : ''}
          </strong>
          <button onClick={() => change(presets.normal, 1)}>{t(scenarios[0])}</button>
        </div>
      )}
      {view === 'overview' && (
        <>
          <div className="wh">
            <div className="wk">{t('HERDORA ONE / FARM DESK|هيردورا / إدارة المزرعة')}</div>
            <h2>{t('The week ahead|الأسبوع القادم')}</h2>
            <p>
              {alerts.length} {t('checks to review|نقاط للمراجعة')} ·{' '}
              {f.weather
                ? f.weather.temp + '°C · ' + f.weather.rain + ' mm · ' + f.weather.day
                : t('No weather entry|لا يوجد رصد جوي')}
            </p>
            <div className="wa">
              <button
                onClick={() => {
                  change(presets.heat, 1)
                  jump('lab')
                }}
              >
                <ThermometerSun /> {t('Simulate a heatwave|محاكاة موجة حر')}
              </button>
              <A href="/farmer/one">{t('Ask One|اسأل هيردورا')} ↗</A>
            </div>
          </div>
          {topline}
          {!s.items.length && (
            <article className="wc">
              <h3>{t('Connect your first field|أضف الحقل الأول')}</h3>
              <p>
                {t(
                  'Count a water tank in inventory. Link a water system, then add a field and its irrigation schedule.|أدخل خزان مياه في المخزون ثم أضف مصدر المياه وجدول الري للحقل.',
                )}
              </p>
              <div className="wa">
                <A href="/farmer/twin?multi=1">{t('Open inventory|المخزون')} ↗</A>
                <button onClick={() => records('water')}>{t('Water systems|شبكات المياه')}</button>
              </div>
            </article>
          )}
          <div className="wgrid">
            {demand}
            <article className="wc">
              <div className="wa">
                <h3>
                  <TriangleAlert />
                  {t('Check first|مراجعة عاجلة')}
                </h3>
                <button onClick={() => jump('risks')}>
                  {t('All|الكل')} ({alerts.length})
                </button>
              </div>
              {alerts.slice(0, 3).map((r) => (
                <button key={r.key} className="witem" onClick={() => jump('risks')}>
                  <span>
                    <b>{r.action}</b>
                    <small>{r.evidence}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              {!alerts.length && (
                <p>
                  {t(
                    'No alerts from current inputs. Check missing records.|راجع البيانات الناقصة.',
                  )}
                </p>
              )}
            </article>
            <article className="wc">
              <h3>
                <ClipboardCheck />
                {t('Next on the rota|التكليفات التالية')}
              </h3>
              {tasks.slice(0, 3).map((x) => (
                <button
                  key={x.id}
                  className="witem"
                  onClick={() =>
                    x.kind ? records('work') : location.assign(practiceLink('/farmer/tasks'))
                  }
                >
                  {x.name}
                  <small>{x.day}</small>
                </button>
              ))}
              <div className="wa">
                <button onClick={() => records('asset')}>{t('Maintenance|الصيانة')}</button>
                <A href="/farmer/livestock">{t('Herd overview|نظرة على القطيع')} ↗</A>
              </div>
            </article>
            <article className="wc">
              <h3>
                <Wallet />
                {t('Cash flow this month|تدفق الشهر')}
              </h3>
              <h2>{money(fin.now.net)}</h2>
              <p>
                {fin.now.count} {t('entries · linked inputs this week|سجل · المدخلات لهذا الأسبوع')}{' '}
                {money(f.operating)}
              </p>
              {next('finance', 'See breakdown|التفاصيل')}
            </article>
          </div>
        </>
      )}

      {view === 'map' && (
        <>
          <div className="wh">
            <div className="wk">{t('Linked records / schematic|السجلات المرتبطة')}</div>
            <h2>{t('Farm twin|المزرعة الرقمية')}</h2>
            <p>
              {t(
                'Follow the water from tank to field. Select a record to inspect it.|تتبع المياه من الخزان إلى الحقل وافتح أي سجل.',
              )}
            </p>
          </div>
          {topline}
          {f.fields.length > 0 && (
            <article className="wc">
              <h3>
                <Leaf />
                {t('Field comparison|مقارنة الحقول')}
              </h3>
              {fieldStats(s).map((x) => (
                <div className="wline" key={x.id}>
                  <b>
                    {x.name} · {x.crop}
                  </b>
                  <span>
                    {x.remaining} {t('days to target|أيام للحصاد')} · {fmt(x.irrigated)} L
                  </span>
                  <span>
                    {x.perAcre ?? '—'} kg/ac · {x.perM3 ?? '—'} kg/m³
                  </span>
                </div>
              ))}
              <small>
                {t(
                  'Uses harvest lots when available, otherwise the field yield. Efficiency uses irrigation logs since planting.|كفاءة المياه حسب الحصاد وسجل الري منذ الزراعة.',
                )}
              </small>
            </article>
          )}
          {items('water').map((x) => (
            <article key={x.id} className="wc">
              <div className="wa">
                <A href="/farmer/twin?multi=1">
                  {who(x.resource) || t('Reconnect inventory|ربط المخزون')} ↗
                </A>
                <Waypoints />
                <strong>{x.name}</strong>
                <button onClick={() => records('water')}>{t('Water details|التفاصيل')}</button>
              </div>
              <div className="wgrid">
                {s.items
                  .filter(
                    (i) =>
                      i.id === x.asset ||
                      i.id === s.items.find((a) => a.id === x.asset)?.person ||
                      i.water === x.id,
                  )
                  .map(journal)}
              </div>
            </article>
          ))}
          <div className="wgrid">
            {['field', 'feeding', 'asset', 'staff', 'work', 'purchase'].map((k) => (
              <article key={k} className="wc">
                <div className="wa">
                  <h3>{t(catalog[k][0])}</h3>
                  <button onClick={() => records(k)}>{items(k).length} ↗</button>
                </div>
                {items(k).map(journal)}
              </article>
            ))}
          </div>
          <div className="wa">
            <A href="/farmer/twin">{t('Herd twin|القطيع الرقمي')} ↗</A>
            <A href="/farmer/twin?multi=1">{t('Inventory & sensors|المخزون والمستشعرات')} ↗</A>
            {next('lab', 'Run a scenario|المحاكاة')}
          </div>
        </>
      )}
      {view === 'lab' && (
        <>
          <article className="wc">
            <div className="wa">
              <h2>{t('Scenario Lab|مختبر المحاكاة')}</h2>
              <small>{t('7 days · Estimates only|تقديرات ٧ أيام')}</small>
            </div>
            <div className="wn">
              {Object.entries(presets).map(([k, o], i) => (
                <button
                  key={k}
                  aria-pressed={JSON.stringify(o) === JSON.stringify(v)}
                  onClick={() => change(o, i === 6 ? 2 : 1)}
                >
                  {t(scenarios[i])}
                </button>
              ))}
            </div>
            <div className="wthree">
              {['heat', 'drought', 'feed'].map((k, i) => (
                <label key={k}>
                  {t(
                    [
                      'Water demand|طلب المياه',
                      'Supply loss|نقص المياه',
                      'Feed price increase|زيادة سعر العلف',
                    ][i],
                  )}{' '}
                  <b>{v[k]}%</b>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={v[k]}
                    onChange={(e) => change({ ...v, [k]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <div className="wa">
              {['down', 'crop', 'expansion'].map((k, i) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={v[k]}
                    onChange={() => change({ ...v, [k]: !v[k] })}
                  />
                  {t(scenarios[i + 4])}
                </label>
              ))}
            </div>
          </article>
          <div className="wa">
            <h3>{t('Compare strategies|مقارنة الاستراتيجيات')}</h3>
            <small>
              {t('Baseline · balanced|الأساس · متوازن')} · {fmt(base.water)} L ·{' '}
              {money(base.operating)}
            </small>
          </div>
          <div className="wthree">
            {strategies.map((name, j) => {
              const x = calculate(s, v, j)
              return (
                <button
                  className="wstrat"
                  key={name}
                  aria-pressed={strategy === j}
                  onClick={() => change(v, j)}
                >
                  <b>
                    {t(name)} {strategy === j ? '✓' : ''}
                  </b>
                  <strong>{money(x.operating)}</strong>
                  <span>
                    Δ {money(x.operating - base.operating)} · {fmt(x.water)} L
                  </span>
                  <span>
                    {t('Short|عجز')} {fmt(x.short)} L · {fmt(x.feedGap)} kg
                  </span>
                  <span>
                    {fmt(x.work)} / {fmt(x.capacity)} h · {radar(s, v, j).length}{' '}
                    {t('checks|مراجعات')}
                  </span>
                  <small>{t(goals[j])}</small>
                </button>
              )
            })}
          </div>
          <div className="wgrid">
            {demand}
            <div className="wc">
              <h3>{t('Where it changes|التأثير')}</h3>
              <p>
                {t('Water|الماء')} Δ {fmt(f.water - base.water)} L · {money(f.waterCost)}
                <br />
                {t('Feed|العلف')} {fmt(f.feedKg)} kg · {money(f.feedCost)}
                <br />
                {t('Planned hours|ساعات العمل')} {fmt(f.work)} / {fmt(f.capacity)}
              </p>
              {f.repair && (
                <p>
                  {f.repair.name} · {f.repair.hours} h · {money(f.repair.repair)} ·{' '}
                  {s.items
                    .filter((x) => x.asset === f.repair?.id)
                    .map((x) => x.name)
                    .join(', ')}
                </p>
              )}
              {v.expansion && (
                <p>
                  +{f.extraHeads} {t('animals|حيوان')} · +{f.extraArea} ac ·{' '}
                  {t('Added revenue|الدخل الإضافي')} {money(f.revenue)}
                </p>
              )}
              {f.flows.map((x) => (
                <p key={x.id}>
                  <b>{x.name}</b> · {fmt(x.need)} {x.unit} · {t('Gap|العجز')} {fmt(x.gap)} {x.unit}{' '}
                  {x.first}
                  {!!x.gap && (
                    <small>
                      {t('Stock shortfall|عجز المخزون')} {fmt(x.supplyGap)} {x.unit} ·{' '}
                      {t('Blocked|متعذر')} {fmt(x.blocked)} {x.unit}
                    </small>
                  )}
                </p>
              ))}
              <button onClick={() => records('budget')}>
                {t('Edit assumptions|ضبط الفرضيات')}
              </button>
            </div>
          </div>
          <div className="wa">
            {next('risks', 'Inspect ' + alerts.length + ' risks|مراجعة المخاطر')}
            {next('plan', 'Prepare plan|إعداد الخطة')}
          </div>
          {insight}
        </>
      )}
      {view === 'risks' && (
        <>
          <div className="wa">
            <h2>{t('Risk Radar|رصد المخاطر')}</h2>
            {next('plan', 'Prepare plan|إعداد الخطة')}
          </div>
          {!alerts.length && (
            <p>{t('No risks flagged from the linked records.|لا تحذيرات من السجلات المرتبطة.')}</p>
          )}
          <div className="wgrid">
            {alerts.map((a) => (
              <article key={a.key} className="wc">
                <div className="wk">{a.type}</div>
                <h3>{a.name}</h3>
                <b>{a.evidence}</b>
                <p>{a.impact}</p>
                <small>
                  {t('Verify|تحقق')} · {a.missing}
                </small>
                <p>
                  <b>{a.action}</b>
                </p>
                {a.animal ? (
                  <A href={'/farmer/animals/' + a.animal}>{t('Animal file|سجل الحيوان')} ↗</A>
                ) : s.items.find((x) => x.id === a.item) ? (
                  <button onClick={() => records(s.items.find((x) => x.id === a.item)!.kind)}>
                    {t('Open source|المصدر')}
                  </button>
                ) : null}
              </article>
            ))}
          </div>
          {insight}
        </>
      )}
      {view === 'plan' && (
        <>
          <article className="wc">
            <div className="wa">
              <h2>
                {pending
                  ? t('Review before saving|المراجعة قبل الحفظ')
                  : t('Action plan|خطة العمل')}
              </h2>
              {next('report', 'View report|التقرير')}
            </div>
            <p>
              {t(
                'Choose up to 12. Approval adds internal assignments, follow-up reminders and purchase drafts. Nothing is ordered or sent.|اختر حتى ١٢ لإنشاء تكليفات وتذكيرات ومسودات داخلية دون إرسال أو طلب فعلي.',
              )}
            </p>
            {!drafts.length && (
              <p>
                {t(
                  'Link inventory, fields and equipment to generate suggestions.|اربط المخزون والحقول والمعدات.',
                )}
              </p>
            )}
            {(pending ? (Object.values(pending) as Row[]) : drafts).map((a) => (
              <label className="witem" key={a.key}>
                {!pending && (
                  <input
                    type="checkbox"
                    disabled={!owner || busy || (!picked.includes(a.key) && picked.length >= 12)}
                    checked={picked.includes(a.key)}
                    onChange={() =>
                      select(
                        picked.includes(a.key)
                          ? picked.filter((x) => x !== a.key)
                          : [...picked, a.key],
                      )
                    }
                  />
                )}
                <span>
                  <strong>
                    {a.title} {a.buy ? fmt(a.quantity) + ' ' + a.unit : ''}
                  </strong>
                  <small>
                    {a.due} · {who(a.person) || t('Unassigned|غير مسند')} · {a.evidence}
                  </small>
                </span>
              </label>
            ))}
            {owner && (
              <div className="wa">
                {pending ? (
                  <>
                    <button onClick={() => review(undefined)}>{t('Edit selection|تعديل')}</button>
                    <button
                      className="wg"
                      disabled={busy}
                      onClick={async () => {
                        const ok = await run(
                          'farmApprove',
                          { scenario: v, strategy, keys: picked, preview: pending, confirm: true },
                          undefined,
                          t('Plan saved|تم الحفظ'),
                        )
                        if (ok) {
                          reset()
                          jump('report')
                        }
                      }}
                    >
                      <Check />
                      {t('Approve|موافقة')} ({picked.length})
                    </button>
                  </>
                ) : (
                  <button
                    disabled={!picked.length || busy}
                    className="wg"
                    onClick={() =>
                      review(
                        Object.fromEntries(
                          drafts.filter((x) => picked.includes(x.key)).map((x) => [x.key, x]),
                        ),
                      )
                    }
                  >
                    {t('Review selection|مراجعة الاختيارات')} ({picked.length})
                  </button>
                )}
              </div>
            )}
          </article>
          <article className="wc">
            <div className="wa">
              <h3>{t('Already scheduled|تمت الجدولة')}</h3>
              <A href="/farmer/tasks">{t('Herd tasks|مهام القطيع')} ↗</A>
            </div>
            {tasks.map((x) => (
              <p key={x.id}>
                {x.day} · {x.name}
              </p>
            ))}
            <div className="wa">
              <button onClick={() => records('work')}>{t('Assignments|مهام الفريق')}</button>
              <button onClick={() => records('purchase')}>
                {t('Purchase drafts|مسودات الشراء')}
              </button>
            </div>
          </article>
        </>
      )}
      {view === 'records' && (
        <>
          <div className="wa">
            <h2>{t('Farm records|سجلات المزرعة')}</h2>
            <A href="/farmer/twin?multi=1">{t('Inventory|المخزون')} ↗</A>
          </div>
          <div className="wn">
            {Object.keys(catalog).map((k) => (
              <button key={k} aria-pressed={kind === k} onClick={() => records(k)}>
                {t(catalog[k][0])} · {items(k).length}
              </button>
            ))}
          </div>
          {edit ? (
            <Editor
              s={s}
              kind={kind}
              ar={ar}
              old={edit}
              close={() => {
                editing(undefined)
                reset()
              }}
            />
          ) : (
            <>
              <div className="wa">
                <h3>{t(catalog[kind][0])}</h3>
                {owner && !(kind === 'budget' && items(kind).length > 0) && (
                  <button className="wg" onClick={() => editing({})}>
                    <Plus />
                    {t('Add record|إضافة سجل')}
                  </button>
                )}
              </div>
              {!items(kind).length && (
                <p>
                  {t(
                    'No entries yet. Linked records must already exist in this farm.|لا توجد سجلات. أضف السجلات المرتبطة أولاً.',
                  )}
                </p>
              )}
              {kind === 'asset' && (
                <p>
                  {t(
                    'Record service work, repairs and fuel under Field & service log. Use the cashbook for costs.|سجل الإصلاح والوقود في سجل العمليات والتكاليف في الحسابات.',
                  )}
                </p>
              )}
              {kind === 'cycle' && (
                <p>
                  {fmt(items(kind).reduce((a, x) => a + x.amount * x.factor, 0))} kg CO₂e ·{' '}
                  {money(items(kind).reduce((a, x) => a + x.saved, 0))}{' '}
                  {t('estimated avoided cost · user factors|توفير تقديري حسب المعاملات المدخلة')}
                </p>
              )}
              {kind === 'cycle' && (
                <div className="wc">
                  <h3>{t('Soil and reuse|التربة وإعادة الاستخدام')}</h3>
                  {fieldStats(s).map((x) => (
                    <div key={x.id}>
                      <b>{x.name}</b>
                      <p>{x.soil || t('Add a soil observation|أضف ملاحظة التربة')}</p>
                      {items('cycle')
                        .filter((i) => i.field === x.id)
                        .map((i) => (
                          <p key={i.id}>
                            {i.day} · {i.type} · {i.amount} {i.unit} · {money(i.saved)}
                          </p>
                        ))}
                    </div>
                  ))}
                  <small>
                    {t('Fertiliser spent this month|مصروفات الأسمدة')} ·{' '}
                    {money(fin.now.expenses.Fertiliser || 0)}
                  </small>
                </div>
              )}
              {kind === 'purchase' && (
                <A href="/farmer/market">{t('Compare suppliers|مقارنة الموردين')} ↗</A>
              )}
              <div className="wgrid">
                {items(kind).map((x) => (
                  <article key={x.id} className="wc">
                    <div className="wa">
                      <h3>{x.name}</h3>
                      {owner && <button onClick={() => editing(x)}>{t('Edit|تحرير')}</button>}
                    </div>
                    {Object.entries(catalog[kind][1])
                      .filter(([k]) => k !== 'name' && x[k] !== undefined && x[k] !== '')
                      .map(([k, spec]) => (
                        <div className="wline" key={k}>
                          <small>{t(descriptor(spec).label)}</small>
                          <b>{spec.startsWith('%') ? who(x[k]) || x[k] : x[k]}</b>
                        </div>
                      ))}
                    {x.hasPhoto && (
                      <a
                        href={practiceLink('/api?farmPhoto=' + encodeURIComponent(x.id))}
                        target="_blank"
                        rel="noopener"
                      >
                        {t('View evidence|عرض الصورة')} ↗
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {view === 'finance' && (
        <>
          <div className="wa">
            <h2>{t('Farm economics|اقتصاد المزرعة')}</h2>
            <A href="/farmer/cashbook">{t('Open cashbook|دفتر الحسابات')} ↗</A>
          </div>
          <div className="wgrid">
            {[fin.now, fin.then].map((a, j) => (
              <article className="wc" key={j}>
                <div className="wk">
                  {j ? t('Previous month|الشهر السابق') : t('Month so far|الشهر الحالي')}
                </div>
                <h2>{money(a.net)}</h2>
                <p>
                  {t('Income|الدخل')} {money(a.income)} · {t('Expenses|المصروفات')} {money(a.spent)}
                </p>
                {Object.entries(a.expenses).map(([k, n]) => (
                  <div key={k} className="wline">
                    <b>{k}</b>
                    {money(n)}
                  </div>
                ))}
                <p>
                  {t('Direct margin|الهامش المباشر')} · {t('Herd|القطيع')}{' '}
                  {money(a.margin.livestock)} · {t('Crops|المحاصيل')} {money(a.margin.crops)}
                </p>
              </article>
            ))}
          </div>
          <article className="wc">
            <h3>{t('Planning estimates|التقديرات')}</h3>
            <p>
              {t('Monthly limit|الحد الشهري')} {f.budget ? money(f.budget) : '—'} ·{' '}
              {t('Remaining|المتبقي')} {f.budget ? money(f.budget - fin.now.spent) : '—'}
            </p>
            <p>
              {t('Weekly feed per head|علف أسبوعي للحيوان')}{' '}
              {f.heads ? money(f.feedCost / f.heads) : '—'} ·{' '}
              {t('Average monthly expense per acre across the farm|متوسط مصروف المزرعة للفدان')}{' '}
              {f.acres ? money(fin.now.spent / f.acres) : '—'}
            </p>
            <p>
              {t('7-day extra revenue less linked inputs|دخل إضافي ناقص المدخلات')} {money(f.net)} ·{' '}
              {fin.other} {t('entries in other currencies excluded|سجل بعملات أخرى مستبعد')}
            </p>
            <div className="wa">
              <button onClick={() => records('budget')}>{t('Budget|الميزانية')}</button>
              {next('lab', 'Model expansion|محاكاة التوسع')}
              <A href="/farmer/market">{t('Compare quotes|قارن العروض')} ↗</A>
            </div>
          </article>
        </>
      )}
      {view === 'report' && (
        <>
          <article className="wc">
            <div className="wa">
              <h2>{t('Weekly report|تقرير الأسبوع')}</h2>
              <button
                className="wg"
                onClick={() => {
                  const a = document.createElement('a')
                  a.download = 'HERDORA-' + s.day + '.txt'
                  a.href = URL.createObjectURL(
                    new Blob([latest], { type: 'text/plain;charset=utf-8' }),
                  )
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
                }}
              >
                <FileDown />
                {t('Export|تصدير')}
              </button>
            </div>
            <pre>{latest}</pre>
          </article>
          {insight}
          <div className="wa">
            <button onClick={() => records('work')}>{t('Assignments|التكليفات')}</button>
            <button onClick={() => records('purchase')}>{t('Purchases|المشتريات')}</button>
            <A href="/farmer/tasks">{t('Herd tasks|مهام القطيع')} ↗</A>
          </div>
        </>
      )}
      {f.missing.length > 0 && view !== 'records' && (
        <aside className="ws">
          {t('Incomplete estimate. Check|تقدير غير مكتمل')} · {f.missing.join(' · ')}
        </aside>
      )}
      {view === 'overview' && owner && !s.demo && (
        <div className="wa">
          <button
            disabled={busy}
            onClick={async () => status(await run('farmHealth', { confirm: true }))}
          >
            {t('Test FreeAI connection|اختبار الاتصال')}
          </button>
          {health && (
            <small>
              {health.status} · {health.model} {health.resolved} ·{' '}
              {health.vision ? 'image input advertised' : 'text only'}
            </small>
          )}
        </div>
      )}
    </section>
  )
}
