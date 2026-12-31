import { Accuracy, Cover, RoundOne } from './round-insights'
import { useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Check,
  ClipboardCheck,
  Clock3,
  Droplets,
  Wheat,
  Plus,
  History as Timeline,
  SlidersHorizontal,
  Sun,
  ArrowUpRight,
  ClipboardList,
  CircleAlert,
  Wrench,
  CloudSun,
  RotateCcw,
} from 'lucide-react'
import { A, useApp } from './ui'
import { CountForm, Setup, Outcome, History, type Translate } from './morning-forms'
import { calculate, fmt, presets, validScenario, type Snapshot } from '../lib/whole'
import { projectionLink, type Check as Morning, variances } from '../lib/daily'
import type { Row } from '../lib/common'
import './morning.css'

function when(day: string, ar: boolean, dayOnly = false) {
  return new Intl.DateTimeFormat(
    ar ? 'ar' : 'en-GB',
    dayOnly
      ? { weekday: 'short', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', timeZone: 'UTC' },
  ).format(new Date(day + 'T12:00Z'))
}
function isoScenario(p: URLSearchParams) {
  const v = Object.fromEntries(
    Object.entries(presets.normal).map(([k, x]) => [
      k,
      typeof x === 'boolean' ? p.get(k) === 'true' : Number(p.get(k) || 0),
    ]),
  )
  return validScenario(v) ? v : presets.normal
}
function Bars({
  flow,
  base,
  ar,
  t,
  sim,
}: {
  flow: Row
  base: Row
  ar: boolean
  t: Translate
  sim: boolean
}) {
  const [choice, pick] = useState<number>()
  const days: Row[] = flow.daily
  const focus = choice ?? days.findIndex((x) => x.shortage || x.blocked)
  const index = focus === -1 ? 6 : focus
  const current = days[index]
  const max = Math.max(
    1,
    flow.opening,
    base.opening,
    ...[...days, ...base.daily].map((x) => x.stock),
  )
  const pct = (n: number) => (100 * n) / max + '%'
  return (
    <>
      <div className="mr-key">
        <span>
          <i />
          {t('Closing stock', 'رصيد الإغلاق')} · {flow.unit}
        </span>
        {flow.gap > 0 && <span className="mr-warn">! {t('Unmet demand', 'طلب غير ملبى')}</span>}
        {sim && (
          <span>
            <i className="mr-base" />
            {t('Routine', 'المعتاد')}
          </span>
        )}
        {flow.reserve > 0 && (
          <span>
            <i className="mr-floor" />
            {t('Reserve', 'الاحتياطي')} {fmt(flow.reserve)}
          </span>
        )}
      </div>
      <div
        className="mr-chart"
        role="group"
        aria-label={t('Choose a day to inspect', 'اختر يوماً للمراجعة')}
      >
        {days.map((x, i) => {
          const short = x.shortage + x.blocked
          const label = fmt(x.stock) + (short ? ' !' : '')
          return (
            <button
              key={x.day}
              type="button"
              className={short ? 'mr-red' : x.stock < flow.reserve ? 'mr-amber' : ''}
              aria-pressed={index === i}
              onClick={() => pick(i)}
              aria-describedby={'mr-day-' + i}
            >
              <span className="mr-num">{label}</span>
              <span className="mr-plot">
                <span className="mr-stick" style={{ height: pct(x.stock) }} />
                {flow.reserve > 0 && flow.reserve <= max && (
                  <span className="mr-target" style={{ bottom: pct(flow.reserve) }} />
                )}
                {sim && (
                  <span className="mr-compare" style={{ bottom: pct(base.daily[i].stock) }} />
                )}
              </span>
              <span className="mr-wday">{when(x.day, ar, true)}</span>
            </button>
          )
        })}
      </div>
      {days.map((x, i) => (
        <span hidden key={x.day} id={'mr-day-' + i}>
          {x.day} · {t('Closing stock', 'رصيد الإغلاق')} {fmt(x.stock)} {flow.unit} ·{' '}
          {t('Unmet', 'العجز')} {fmt(x.shortage + x.blocked)} {flow.unit}
        </span>
      ))}
      <div className="mr-readout" aria-live="polite">
        <strong>{when(current.day, ar)}</strong>
        <span>
          {t('Demand', 'الطلب')} <b>{fmt(current.demand)}</b>
        </span>
        <span>
          {t('Arrivals', 'الوارد')} <b>{fmt(current.incoming)}</b>
        </span>
        <span>
          {t('Close', 'المتبقي')} <b>{fmt(current.stock)}</b>
        </span>
        {!!current.shortage && (
          <strong className="mr-warn">
            {fmt(current.shortage)} {t('short', 'عجز')}
          </strong>
        )}
        {!!current.blocked && (
          <strong className="mr-warn">
            {fmt(current.blocked)} {t('blocked', 'متعذر')}
          </strong>
        )}
      </div>
    </>
  )
}

export function MorningHome() {
  const { d, m, open, params } = useApp()
  const [ar, lang] = useState(() => {
    try {
      return localStorage.getItem('herdora.brief.ar') === '1'
    } catch {
      return false
    }
  })
  const t: Translate = (en, arabic) => (ar ? arabic : en)
  const s: Snapshot = {
    ...d.whole,
    animals: d.animals,
    tasks: d.tasks,
    cash: d.cash,
    currency: d.farm.currency,
    resources: d.resources.rows,
    demo: !!m.scope,
  }
  const [v, scenario] = useState<Row>(() => isoScenario(params))
  const [strategy, choose] = useState(
    ['0', '1', '2'].includes(params.get('strategy') || '') ? Number(params.get('strategy')) : 1,
  )
  const [selected, select] = useState('')
  const [all, show] = useState(false)
  const history: Morning[] = d.whole.history || []
  const last = history.find((h) => h.day === s.day)
  const measured = s.resources.filter((x) => ['L', 'kg'].includes(x.unit))
  const checked = (r: (typeof measured)[number]) =>
    r.date === s.day &&
    last?.readings.some(
      (x) => x.resource === r.id && x.name === r.name && x.unit === r.unit && x.amount === r.stock,
    )
  const count = measured.filter(checked).length
  const baseline = calculate(s, presets.normal)
  const sim = strategy !== 1 || Object.entries(presets.normal).some(([k, x]) => v[k] !== x)
  const model = sim ? calculate(s, v, strategy) : baseline
  const flow =
    model.flows.find((f) => f.id === selected) || model.flows.find((f) => f.gap) || model.flows[0]
  const base = baseline.flows.find((f) => f.id === flow?.id)
  const unit = flow?.unit
  const water = unit === 'L'
  const eta = flow?.first || flow?.below
  const resource = measured.find((r) => r.id === flow?.resource)
  const overdueLoads = resource?.loads.filter((l) => l.date < s.day).length || 0
  const reviewNeeded = resource && (resource.date !== s.day || overdueLoads > 0)
  const options = [
    ['normal', t('Routine', 'المعتاد')],
    ['heat', t('Heatwave', 'موجة حر')],
    ['dry', t('Drought', 'جفاف')],
    ['repair', t('Pump outage', 'تعطل المضخة')],
  ]
  const active = (k: string) => Object.entries(presets[k]).every(([key, n]) => v[key] === n)
  const setScenario = (key: string) => {
    scenario(presets[key])
    choose(1)
  }
  const detail = (view: string, kind = '') => projectionLink(view, v, strategy, kind)
  const currency = (n: number) =>
    s.currency +
    ' ' +
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const works = s.items
    .filter((w) => w.kind === 'work')
    .sort(
      (a, b) =>
        Number(a.state === 'Done') - Number(b.state === 'Done') || a.day.localeCompare(b.day),
    )
  const pending = works.filter((w) => w.state !== 'Done')
  const visible = all ? works : pending.slice(0, 4)
  const link = (id: string) => s.items.find((i) => i.id === id)
  const priorities = d.v11.brief.rows
    .filter(
      (x: Row) =>
        !d.v11.feedback.some(
          (q: Row) =>
            q.code === x.code && q.until_day > s.day && ['Later', 'Dismiss'].includes(q.state),
        ),
    )
    .slice(0, 3)
  const variance = variances(history).filter((x) => x.day === s.day)
  const update = () =>
    open(measured.length ? <CountForm s={s} t={t} ar={ar} /> : <Setup ar={ar} t={t} />)
  const add = () => open(<Setup t={t} ar={ar} />)
  const unlinked = measured.filter((r) => !model.flows.some((f) => f.resource === r.id))
  const changes = [
    v.heat ? t('Demand', 'الطلب') + ' +' + v.heat + '%' : '',
    v.drought ? t('Water supply', 'المياه') + ' −' + v.drought + '%' : '',
    v.feed ? t('Feed price', 'سعر العلف') + ' +' + v.feed + '%' : '',
    v.down ? t('Pump outage', 'تعطل المضخة') : '',
    v.expansion ? t('Expansion', 'توسع') : '',
    v.crop ? t('Crop stress', 'إجهاد المحاصيل') : '',
  ].filter(Boolean)
  return (
    <section className="mr" lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'}>
      <div className="mr-top">
        <div className="mr-label">
          <Sun />
          {d.farm.name} <span>·</span> {s.day}
        </div>
        <div className="mr-toplinks">
          <button
            onClick={() => {
              lang(!ar)
              try {
                localStorage.setItem('herdora.brief.ar', ar ? '0' : '1')
                localStorage.setItem('herdora.whole.ar', ar ? '0' : '1')
              } catch {}
            }}
          >
            {ar ? 'English' : 'العربية'}
          </button>
          <A href="/farmer/one?mode=water13">{t('Compare water plans','قارن خطط المياه')}</A>
          <A href="/farmer/dashboard?view=simple">
            {t('Daily brief', 'ملخص اليوم')} <ArrowUpRight />
          </A>
          <A href={detail('overview')}>
            {t('Advanced view', 'العرض المتقدم')} <ArrowUpRight />
          </A>
        </div>
      </div>
      <section className="mr-hero">
        <div className="mr-label">
          {t('FARM OUTLOOK', 'توقعات المزرعة')} / {when(s.day, ar)} – {when(model.days[6].day, ar)}
        </div>
        <h1>{t('Morning rounds', 'الجولة الصباحية')}</h1>
        <p>
          {!measured.length
            ? t(
                'Start with a tank or feed count to see the week ahead.',
                'أضف خزاناً أو علفاً لمراجعة توقعات الأسبوع.',
              )
            : count < measured.length
              ? t(
                  'Check your stock, then test the week ahead.',
                  'تحقق من المخزون ثم اختبر توقعات الأسبوع.',
                )
              : t(
                  'Opening counts saved. Review the forecast and today’s work.',
                  'حُفظت الأرصدة. راجع التوقعات ومهام اليوم.',
                )}
        </p>
        <div className="mr-buttons">
          <button className="mr-cta" onClick={update}>
            <ClipboardCheck />
            {!measured.length
              ? t('Set up inventory', 'إعداد المخزون')
              : count === measured.length
                ? t('Update counts', 'تحديث الأرصدة')
                : t('Check stock', 'فحص المخزون')}
          </button>
          <button onClick={() => open(<History ar={ar} t={t} />)}>
            <Timeline />
            {t('History', 'السجل')}
          </button>
        </div>
      </section>

      <div className="mr-grid">
        <section className="mr-card mr-outlook">
          <div className="mr-heading">
            <h2>{t('Seven-day outlook', 'توقعات سبعة أيام')}</h2>
            <A href={detail('lab')}>
              <SlidersHorizontal />
              {t('Scenario Lab', 'المحاكاة')}
            </A>
          </div>
          {flow && base ? (
            <>
              <div className="mr-pills">
                {options.map(([k, label]) => (
                  <button
                    key={k}
                    aria-pressed={active(k) && strategy === 1}
                    onClick={() => setScenario(k)}
                  >
                    {k === 'heat' ? (
                      <Sun />
                    ) : k === 'repair' ? (
                      <Wrench />
                    ) : k === 'normal' ? (
                      <RotateCcw />
                    ) : (
                      <CloudSun />
                    )}
                    {label}
                  </button>
                ))}
              </div>
              {sim && (
                <div className="mr-note">
                  {t('Simulation only', 'محاكاة فقط')} · {changes.join(' · ')}{' '}
                  {strategy === 0
                    ? t(' · Irrigation −10%, list feed price', ' · الري −١٠٪، سعر العلف كامل')
                    : strategy === 2
                      ? t(' · Growth', ' · نمو')
                      : ''}
                </div>
              )}
              <div className="mr-heading mr-resource">
                <label>
                  {water ? <Droplets /> : <Wheat />}
                  <select
                    aria-label={t('Modelled stock', 'المخزون المتوقع')}
                    value={flow.id}
                    onChange={(e) => select(e.target.value)}
                  >
                    {model.flows.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · {x.unit}
                      </option>
                    ))}
                  </select>
                </label>
                <b className={flow.gap ? 'mr-warn' : flow.below ? 'mr-low' : ''} role="status">
                  {flow.gap
                    ? fmt(flow.gap) + ' ' + unit + ' ' + t('unmet', 'عجز')
                    : flow.below
                      ? t('Below reserve', 'أقل من الاحتياطي')
                      : t('Demand covered', 'الطلب مغطى')}
                  {eta ? ' · ' + when(eta, ar) : ''}
                </b>
              </div>
              {reviewNeeded && (
                <div className="mr-note" role="status">
                  {t('Estimate based on a count from ', 'تقدير مبني على رصيد بتاريخ ')}
                  {resource.date}.{' '}
                  {overdueLoads
                    ? t('Past deliveries are excluded.', 'لا يشمل الشحنات السابقة.')
                    : ''}{' '}
                  <button onClick={update}>{t('Recheck before acting', 'أعد الفحص أولاً')} →</button>
                </div>
              )}
              <div className="mr-metrics">
                <div>
                  <small>{t('Opening', 'البداية')}</small>
                  <b>
                    {fmt(flow.opening)} <em>{unit}</em>
                  </b>
                </div>
                <div>
                  <small>{t('Demand', 'الطلب')}</small>
                  <b>
                    {fmt(flow.need)} <em>{unit}</em>
                  </b>
                </div>
                <div>
                  <small>{t('Week end', 'نهاية الأسبوع')}</small>
                  <b>
                    {fmt(flow.available)} <em>{unit}</em>
                  </b>
                </div>
              </div>
              <Bars
                key={flow.id + JSON.stringify(v) + strategy + d.resources.revision}
                flow={flow}
                base={base}
                ar={ar}
                t={t}
                sim={sim}
              />
              {flow.gap > 0 && (
                <p className="mr-note">
                  {!!flow.blocked && (
                    <>
                      {fmt(flow.blocked)} {unit}{' '}
                      {t(
                        'blocked by equipment. Check access first.',
                        'بسبب المعدات. تحقق من إمكانية التوصيل أولاً.',
                      )}{' '}
                    </>
                  )}
                  {!!flow.supplyGap && (
                    <>
                      {fmt(flow.supplyGap)} {unit}{' '}
                      {t(
                        'stock shortfall. Confirm reserves and delivery timing.',
                        'عجز بالمخزون. تحقق من الاحتياطي ووقت التوصيل.',
                      )}
                    </>
                  )}
                </p>
              )}
              <div className="mr-heading mr-cost">
                <div>
                  <small>{t('Linked costs · 7 days', 'تكاليف مرتبطة · أسبوع')}</small>
                  <b>{currency(model.operating)}</b>
                  {sim && (
                    <small>
                      {' '}
                      {t('Routine', 'المعتاد')} {currency(baseline.operating)}
                    </small>
                  )}
                </div>
                <A cls="mr-cta" href={detail('plan')}>
                  {t('Review actions', 'مراجعة الإجراءات')} <ArrowRight />
                </A>
              </div>
              {flow.supplyGap > 0 && (
                <p className="mr-due">
                  <Clock3 />
                  {t('Delivery needed by ', 'موعد الحاجة ')}
                  {when(flow.firstSupply, ar)} · {t('Lead time', 'مدة التوصيل')} {flow.lead}{' '}
                  {t('days', 'أيام')}
                </p>
              )}
              {water && model.fields.length > 0 && !v.expansion && strategy !== 2 && (
                <button className="mr-switch" onClick={() => choose(strategy === 0 ? 1 : 0)}>
                  {strategy === 0
                    ? t('Return to balanced plan', 'العودة للخطة المتوازنة')
                    : t(
                        'Test 10% less irrigation at list feed prices',
                        'جرّب خفض الري ١٠٪ مع سعر العلف الكامل',
                      )}{' '}
                  <ChevronRight />
                </button>
              )}
              {flow.supplyGap > 0 && (
                <Cover key={flow.id + detail('lab')} s={s} t={t} flow={flow} />
              )}
              <Accuracy key={flow.id} s={s} t={t} flow={flow} history={history} />
              <RoundOne
                key={JSON.stringify([
                  d.resources.revision,
                  d.v11.atlas.revision,
                  d.v11.weather?.at,
                  d.whole.items.map((i: Row) => [i.id, i.revision]),
                  v,
                  strategy,
                ])}
                s={s}
                v={v}
                t={t}
                strategy={strategy}
                plan={detail('plan')}
              />
              <details className="mr-explain">
                <summary>
                  {t('Assumptions and missing inputs', 'الافتراضات والبيانات الناقصة')}
                </summary>
                <p>
                  {t(
                    'Uses opening stock, expected deliveries and daily use. Water includes scheduled irrigation. Unlinked inventory is excluded. A blocked pump limits access.',
                    'يعتمد على المخزون والشحنات المتوقعة والاستهلاك والري المجدول. يستبعد المخزون غير المرتبط. يؤثر تعطل المضخة في الإمداد.',
                  )}
                </p>
                <p>
                  {t('Water', 'المياه')} {currency(model.waterCost)} · {t('Feed', 'العلف')}{' '}
                  {currency(model.feedCost)} · {t('Repairs', 'الصيانة')} {currency(model.repairs)}.{' '}
                  {strategy === 1
                    ? t('Includes a target 5% feed discount.', 'يفترض خصم ٥٪ للعلف.')
                    : t('Uses list feed prices.', 'يستخدم سعر العلف الكامل.')}
                </p>
                {model.flows.map((f) => (
                  <p key={f.id}>
                    {f.name} · {fmt(f.gap)} {f.unit} {t('unmet', 'عجز')} · {fmt(f.available)}{' '}
                    {f.unit} {t('remaining', 'متبقٍ')}
                  </p>
                ))}
                {model.missing.length > 0 && (
                  <p>
                    {t('Check', 'تحقق من')} · {model.missing.join(' · ')}
                  </p>
                )}
                <A href={detail('report')}>{t('Full report and export', 'تقرير كامل وتصدير')} →</A>
              </details>
            </>
          ) : (
            <div className="mr-blank">
              <Droplets />
              <h3>{t('Build your first outlook', 'أنشئ أول توقع')}</h3>
              <p>
                {t(
                  'Link a tank or ration to model demand, incoming deliveries and reserve levels.',
                  'اربط خزاناً أو عليقة لتقدير الطلب والشحنات والاحتياطي.',
                )}
              </p>
              {!measured.length ? (
                <button className="mr-cta" onClick={add}>
                  {t('Add a tank or feed', 'إضافة خزان أو علف')}
                </button>
              ) : (
                <A
                  href={detail(
                    'records',
                    measured.some((x) => x.unit === 'L') ? 'water' : 'feeding',
                  )}
                >
                  {t('Link existing stock', 'ربط المخزون الحالي')} →
                </A>
              )}
            </div>
          )}
        </section>
        <div className="mr-stack">
          <section className="mr-card">
            <div className="mr-heading">
              <h2>{t('Opening counts', 'أرصدة البداية')}</h2>
              <button aria-label={t('Add stock', 'إضافة مخزون')} onClick={add}>
                <Plus />
              </button>
            </div>
            {!!measured.length && (
              <>
                <small>
                  {count} / {measured.length} {t('checked today', 'تم فحصها اليوم')}
                </small>
                <progress
                  value={count}
                  max={measured.length}
                  aria-label={t('Checks completed', 'الفحوص المكتملة')}
                />
              </>
            )}
            {[...measured]
              .sort((a, b) => Number(b.unit === 'L') - Number(a.unit === 'L'))
              .map((r) => {
                const x = model.flows.find((x) => x.resource === r.id)
                const diff = variance.find((a) => a.name === r.name)
                return (
                  <div key={r.id} className="mr-row">
                    <i className={'mr-icon ' + (r.unit === 'L' ? 'water' : 'grain')}>
                      {r.unit === 'L' ? <Droplets /> : <Wheat />}
                    </i>
                    <div>
                      <b>{r.name}</b>
                      <small>
                        {checked(r)
                          ? t('Checked today', 'تم الفحص')
                          : r.date !== s.day
                            ? t('Last count', 'آخر رصيد') + ' · ' + when(r.date, ar)
                            : t('Awaiting check', 'بانتظار الفحص')}
                      </small>
                      {diff && (
                        <small>
                          Δ {fmt(diff.difference)} {r.unit} {t('vs expected', 'مقارنة بالتوقع')}
                        </small>
                      )}
                    </div>
                    <div className="mr-end">
                      <b>
                        {fmt(r.stock)} {r.unit}
                      </b>
                      {x && x.gap > 0 ? (
                        <button
                          className="mr-warn"
                          onClick={() => {
                            select(x.id)
                            document.querySelector<HTMLElement>('.mr-resource select')?.focus()
                          }}
                        >
                          {fmt(x.gap)} {x.unit} {t('unmet', 'عجز')}
                        </button>
                      ) : checked(r) ? (
                        <Check />
                      ) : (
                        <span />
                      )}
                    </div>
                  </div>
                )
              })}
            {unlinked.length > 0 && (
              <small>
                {t('Inventory only', 'مخزون فقط')} · {unlinked.map((x) => x.name).join(', ')}.{' '}
                <A href={detail('records', unlinked[0].unit === 'L' ? 'water' : 'feeding')}>
                  {t('Link stock', 'ربط المخزون')}
                </A>
              </small>
            )}
            {last?.note && <p className="mr-note">{last.note}</p>}
            <A cls="mr-switch" href="/farmer/twin?multi=1">
              {t('Inventory & deliveries', 'المخزون والشحنات')} <ChevronRight />
            </A>
          </section>
          <section className="mr-card">
            <div className="mr-heading">
              <h2>{t('Assignments', 'المهام')}</h2>
              <A
                aria-label={t('Manage assignments', 'إدارة المهام')}
                href={detail('records', 'work')}
              >
                <ClipboardList />
              </A>
            </div>
            {visible.map((w) => {
              const blocked = w.before && link(w.before)?.state !== 'Done'
              return (
                <button
                  key={w.id}
                  className="mr-row"
                  disabled={!!blocked || w.state === 'Done'}
                  onClick={() => open(<Outcome w={w} t={t} ar={ar} />)}
                >
                  <i className="mr-icon">
                    {w.state === 'Done' ? <Check /> : w.day < s.day ? <CircleAlert /> : <Clock3 />}
                  </i>
                  <div>
                    <b>{w.name}</b>
                    <small>
                      {link(w.person)?.name || t('Unassigned', 'دون تعيين')} · {when(w.day, ar)} ·{' '}
                      {w.state === 'Done'
                        ? t('Done', 'تم')
                        : w.state === 'Planned'
                          ? t('Planned', 'مخطط')
                          : t('In progress', 'قيد التنفيذ')}
                    </small>
                    {blocked && (
                      <small>
                        {t('After', 'بعد')} {link(w.before)?.name}
                      </small>
                    )}
                  </div>
                  {!blocked && w.state !== 'Done' && <ChevronRight />}
                </button>
              )
            })}
            {!visible.length && <p>{t('No open assignments.', 'لا مهام مفتوحة.')}</p>}
            {(pending.length > 4 || works.length > pending.length) && (
              <button className="mr-switch" onClick={() => show(!all)}>
                {all
                  ? t('Show open work', 'إظهار العمل المفتوح')
                  : t('All assignments', 'كل المهام') + ' · ' + works.length}
                <ChevronRight />
              </button>
            )}
            <A cls="mr-switch" href={detail('records', 'log')}>
              {t('Field log', 'السجل الميداني')} <ChevronRight />
            </A>
          </section>
        </div>
      </div>
      <section className="mr-card">
        <div className="mr-heading">
          <h2>{t('Today’s priorities', 'أولويات اليوم')}</h2>
          <A href="/farmer/dashboard?view=simple">{t('View daily brief', 'ملخص اليوم')} →</A>
        </div>
        <div className="mr-priorities">
          {!priorities.length && <p>{t('No active priorities.', 'لا توجد أولويات حالياً.')}</p>}
          {priorities.map((x: Row) => (
            <A key={x.code} href={'/farmer/' + x.link}>
              <strong>{x.title}</strong>
              <small>{x.next}</small>
              <ArrowUpRight />
            </A>
          ))}
        </div>
      </section>
    </section>
  )
}
