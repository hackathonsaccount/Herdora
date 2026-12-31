import { Deadline14, Replay14 } from './v14'
import { useState } from 'react'
import type { Row } from '../lib/common'
import { A, useApp } from './ui'
import { fmt } from '../lib/whole'
import { planCard } from '../lib/plan-card'
import { economics13 } from '../lib/decision'
import { Droplets, ClipboardList, MapPin, ChartNoAxesCombined, NotebookText } from 'lucide-react'
import './v13.css'
type Ask = (s: string) => unknown
export function Quick13({
  ar,
  ask,
  more,
  toggle,
}: {
  ar: boolean
  ask: Ask
  more: boolean
  toggle: () => void
}) {
  const { d, busy } = useApp()
  const t = (a: string, b: string) => (ar ? b : a)
  return (
    <div className="v13">
      <div className="q13">
        <button
          disabled={busy}
          onClick={() => ask(t('Compare water plans for a heatwave', 'قارن خطط المياه في موجة حر'))}
        >
          <Droplets />
          {t('Plan for heat', 'خطة الحر')}
        </button>
        <button disabled={busy} onClick={() => ask(t('Plan my day', 'خطة اليوم'))}>
          <ClipboardList />
          {t('Plan today', 'خطة اليوم')}
        </button>
        <button disabled={busy} onClick={() => ask(t('Plan for my area', 'خطط لمنطقتي'))}>
          <MapPin />
          {t('Local risks', 'مخاطر محلية')}
        </button>
        <button onClick={toggle} aria-expanded={more}>
          <NotebookText />
          {more ? t('Simple view', 'عرض مبسط') : t('More tools', 'أدوات إضافية')}
        </button>
      </div>
      {d.whole?.journal?.length > 0 && <Journal ar={ar} />}
    </div>
  )
}
function Journal({ ar }: { ar: boolean }) {
  const { d } = useApp()
  const t = (a: string, b: string) => (ar ? b : a)
  const rows: Row[] = d.whole.journal
  const pairs = rows.filter((r) => r.actual != null)
  return (
    <details className="log13">
      <summary>
        {t('My forecast history', 'سجل توقعاتي')} · {rows.length}
      </summary>
      <p>
        {t(
          'Baseline for each scenario, before new orders. Later deliveries, changed routines and unrecorded movements can explain differences.',
          'الرصيد الأساسي قبل الطلبات. قد تؤثر الشحنات والتغييرات في الفروقات.',
        )}
      </p>
      {pairs.length > 0 && (
        <strong>
          {t('Average absolute difference', 'متوسط الفرق المطلق')} ·{' '}
          {fmt(pairs.reduce((n, r) => n + Math.abs(r.actual - r.forecast), 0) / pairs.length)} L ·{' '}
          {pairs.length} {t('matched', 'مطابق')}
        </strong>
      )}
      {rows.map((r, i) => (
        <div key={i}>
          <b>
            {r.name} · {r.day} · +{r.heat}%
          </b>
          <p>
            {r.until} · {t('Expected', 'متوقع')} {fmt(r.forecast)} L ·{' '}
            {r.actual === null
              ? r.until < d.whole.day
                ? t('Count missing', 'لا يوجد جرد')
                : t('Awaiting count', 'بانتظار الجرد')
              : t('Measured ', 'مقاس ') +
                fmt(r.actual) +
                ' L (' +
                fmt(r.actual - r.forecast) +
                ' L)'}{' '}
            {r.incoming && t('Delivery included', 'مع شحنة')}
          </p>
        </div>
      ))}
    </details>
  )
}
export function Choice13({ current, ask, ar }: { current: Row; ask: Ask; ar: boolean }) {
  const { run, d, busy,m } = useApp()
  const p = current.decision,
    v = p.input,
    B = p.risk.band
  const [tracking, track] = useState(false)
  const t = (a: string, b: string) => (ar ? b : a)
  const money = (v: number | null) =>
    v == null
      ? t('Price missing', 'السعر غير متوفر')
      : p.currency +
        ' ' +
        v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const saved = d.whole.journal?.some((j: Row) => j.resource === p.resource && j.day === p.day)
  return (
    <div className="v13 result13">
      <div className="head13">
        <div>
          <small>
            {t('SEVEN DAYS', 'سبعة أيام')} · {p.day}
          </small>
          <h3>{p.name}</h3>
        </div>
        <span>{p.count > 1 ? t('One of ', 'مصدر من ') + p.count : t('Simulation', 'محاكاة')}</span>
      </div>
      <p>
        {t('Opening', 'أول اليوم')} {fmt(p.opening)} L · {t('Demand', 'الطلب')} {fmt(p.need)} L ·{' '}
        {t('Unmet', 'العجز')} {fmt(p.short + p.blocked)} L
      </p>
      <small>
        {t('Water', 'الماء')} +{v.scenario.heat}% · {t('Feed price', 'سعر العلف')} +
        {v.scenario.feed}% · {t('Supply', 'الإمداد')} −{v.scenario.drought}% ·{' '}
        {t('Lead time', 'التوصيل')} {p.lead + v.delay} {t('days', 'أيام')} ·{' '}
        {t('Reserve target', 'الاحتياطي')} {v.reserve ? fmt(p.reserve) : 0} L ·{' '}
        {t('Delivery fee', 'رسوم التوصيل')} {money(v.fee)}
        {v.cap !== null ? ' · ' + t('Order cap ', 'الحد ') + money(v.cap) : ''}
      </small>
      <div className="grid13">
        {p.choices.map((o: Row) => (
          <article key={o.strategy} className={p.recommended === o.strategy ? 'best13' : ''}>
            <small>
              {o.strategy
                ? t('Current irrigation', 'الري الحالي')
                : t('10% less irrigation', 'خفض الري ١٠٪')}
            </small>
            <b>{fmt(o.litres)} L</b>
            <div>
              {t('Extra supply', 'كمية إضافية')} · {money(o.quote)}
            </div>
            {o.litres > 0 && (
              <div>
                {t('Arrival', 'وصول')} {o.arrival}
              </div>
            )}
            <div>
              {t('Closing stock', 'المتبقي')} · {fmt(o.remaining)} L
            </div>
            <div>
              {t('Weekly costs', 'تكاليف الأسبوع')} · {money(o.operating)}
            </div>
            <strong>
              {!p.current
                ? t('Recount first', 'أعد الجرد')
                : o.blocked
                  ? t('Pump blocked', 'المضخة معطلة')
                  : o.short || (v.reserve && o.below)
                    ? t('Too late', 'متأخر')
                    : o.over
                      ? t('Check budget', 'راجع الميزانية')
                      : p.recommended === o.strategy
                        ? t('Best fit', 'الأنسب')
                        : t('Feasible', 'ممكن')}
            </strong>
            <Deadline14 o={o} currency={p.currency} ar={ar} />
          </article>
        ))}
      </div>
      <details className="log13">
        <summary>{t('Why this plan?', 'لماذا هذه الخطة؟')}</summary>
        <p>
          {t(
            'We check timing, access, your reserve target and purchase limit first, then compare seven-day operating estimates. The reduced-irrigation test uses list feed prices. Current irrigation assumes a 5% feed discount. Verify field needs and prices.',
            'نقارن الوقت والإمداد والميزانية أولاً ثم التكلفة الأسبوعية. الري الحالي يفترض خصماً ٥٪ للعلف. تحقق من احتياج الحقل والسعر.',
          )}
        </p>
        <p>
          {t(
            'Order estimates use the list price plus the fee. Weekly costs already include water consumed across the farm. New orders and simulated changes need separate review.',
            'السعر يشمل الرسوم. تكاليف الأسبوع تشمل الماء المستهلك. راجع الطلبات والتغييرات على حدة.',
          )}
        </p>
      </details>
      <div className="risk13">
        <b>
          <ChartNoAxesCombined size={18} />{' '}
          {t('Shortfall range before new deliveries', 'نطاق العجز قبل التوريد الجديد')}
        </b>
        {B ? (
          <>
            <p>
              {t('Low', 'منخفض')} {fmt(B.p10)} · {t('Median', 'الوسيط')} {fmt(B.p50)} ·{' '}
              {t('High', 'مرتفع')} {fmt(B.p90)} L
            </p>
            <progress max={B.total} value={B.out} />
            <p>
              {B.out} / {B.total} {t('paths had a shortage', 'مسارات ظهر فيها عجز')}
            </p>
            <small>
              {t(
                '10th, 50th and 90th percentiles from resampling adjacent daily errors. Scenario frequencies depend on prior counts. They are not a calibrated probability.',
                'مئينات ١٠ و٥٠ و٩٠ لمحاكاة أخطاء الأيام المتجاورة. النتائج ليست احتمالاً مؤكداً.',
              )}
            </small>
          </>
        ) : (
          <p>
            {p.risk.n}{' '}
            {t(
              'comparable days. Needs seven usable comparisons, recent consecutive counts, current stock and a working pump.',
              'يوم مقارنة. نحتاج سبعة أزواج مع جرد حديث ومضخة تعمل.',
            )}
          </p>
        )}
      </div>
      <Replay14 fit={p.risk.fit} ar={ar} />
      <div className="follow13">
        {current.undoable&&<button disabled={busy} onClick={()=>ask(t('Undo','تراجع'))}>{t('Undo last change','تراجع عن التعديل')}</button>}
        {p.current&&!p.blocked&&p.choices.some((o:Row)=>o.litres>0)&&<button disabled={busy} onClick={()=>ask(t('When must it arrive?', 'متى يجب أن يصل؟'))}>{t('When must it arrive?', 'متى يجب أن يصل؟')}</button>}
        {p.choices.length>1&&p.current&&!p.blocked&&<button disabled={busy} onClick={()=>ask(t('Why is the smaller order more expensive?', 'لماذا يختلف السعر؟'))}>{t('Explain costs','فسّر التكاليف')}</button>}
        {v.cap!==null&&<button disabled={busy} onClick={()=>ask(t('Remove the budget','بدون حد للميزانية'))}>{t('Remove cap','أزل الحد')}</button>}
        {p.current&&!p.blocked&&<button disabled={busy} onClick={()=>ask(t('Minimum budget?', 'ما أقل تكلفة؟'))}>{t('Minimum budget?', 'ما أقل تكلفة؟')}</button>}
        {m.scope&&<button disabled={busy} onClick={()=>ask(t('On time with a budget of 8','في الموعد مع ميزانية 8'))}>{t('On time · cap 8','في الموعد · حد ٨')}</button>}
        {[
          [
            v.reserve ? 'Gap only' : 'Protect the reserve',
            v.reserve ? 'بدون احتياطي' : 'احم الاحتياطي',
          ],
          [
            v.delay ? 'What if it arrives on time?' : 'What if delivery is 6 days late?',
            v.delay ? 'وماذا في الموعد' : 'وماذا لو تأخير 6 أيام',
          ],
          v.scenario.down ? ['What if the pump works?', 'وماذا لو إصلاح المضخة'] : ['What if the pump fails?', 'وماذا لو تعطل المضخة'],
        ].map(([en, arabic]) => (
          <button type="button" key={en} disabled={busy} onClick={() => ask(t(en, arabic))}>
            {t(en, arabic)}
          </button>
        ))}
      </div>
      <small>
        {t(
          'Try “What if delivery is 3 days late with a budget of 20?”',
          'جرّب «وماذا لو تأخير 3 أيام مع ميزانية 20»',
        )}
      </small>
      <button
        className="btn secondary"
        onClick={() => {
          const href = URL.createObjectURL(new Blob([planCard(p)], { type: 'image/svg+xml' }))
          const a = document.createElement('a')
          a.href = href
          a.download = 'HERDORA-water-' + p.day + '.svg'
          a.click()
          setTimeout(() => URL.revokeObjectURL(href), 5000)
        }}
      >
        {t('Export water plan · SVG', 'تصدير خطة المياه')}
      </button>
      {!saved && p.current && (
        <button className="btn secondary" disabled={busy} onClick={() => track(!tracking)}>
          {t('Track this forecast', 'تابع التوقع')}
        </button>
      )}
      {tracking && !saved && (
        <div>
          <p>
            {t(
              'Save this scenario privately and compare its closing stock with your count on ',
              'احفظ السيناريو وقارن الكمية بجرد يوم ',
            )}
            {p.until}.{' '}
            {t(
              'One per tank per day. No order will be sent.',
              'توقع واحد لكل خزان يومياً دون إرسال طلب.',
            )}
          </p>
          <button
            className="btn primary"
            disabled={busy}
            onClick={() =>
              run(
                'trackOutlook',
                { input: v, signature: current.signature, confirm: true },
                undefined,
                t('Outlook saved', 'تم الحفظ'),
              )
            }
          >
            {t('Confirm tracking', 'تأكيد المتابعة')}
          </button>
        </div>
      )}
      {saved && <Journal ar={ar} />}
    </div>
  )
}
export function Economics13() {
  const { d } = useApp()
  const [input, set] = useState(['25', String(d.plans.Practice), '2', '1', '500', '12', '3', '2'])
  const [index, choose] = useState(3)
  const options = ['Starter', 'Growth', 'Professional', 'Practice']
  const labels = [
    'Paying accounts',
    'Monthly price',
    'AI cost per account',
    'Map cost per account',
    'Fixed overhead',
    'Other cost per account',
    'Payment fees %',
    'Refunds %',
  ]
  const vals = input.map((x) => (x.trim() === '' ? NaN : Number(x)))
  const calc = (factor: number) =>
    economics13(
      vals[0],
      vals[1],
      vals[2] * factor,
      vals[3] * factor,
      vals[4],
      vals[5],
      vals[6],
      vals[7],
    )
  const out = calc(1),
    stress = calc(2)
  return (
    <details className="v13 log13 finance13">
      <summary>Can a subscription cover its costs?</summary>
      <p>
        Monthly model in USD. These editable examples are hypothetical. No billing or subscription
        changes.
      </p>
      <div className="follow13">
        {options.map((x, i) => (
          <button
            key={x}
            aria-pressed={i === index}
            onClick={() => {
              choose(i)
              set(input.map((v, k) => (k === 1 ? String(d.plans[x]) : v)))
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="ri-grid">
        {labels.map((name, i) => (
          <label key={name}>
            {name}
            <input
              type="number"
              step={i ? 'any' : 1}
              value={input[i]}
              min="0"
              onChange={(e) => {
                if (i === 1) choose(-1)
                set(input.map((v, k) => (k === i ? e.target.value : v)))
              }}
            />
          </label>
        ))}
      </div>
      {out && stress ? (
        <div aria-live="polite" className="grid13">
          {[out, stress].map((o, i) => (
            <article key={i}>
              <strong>{i ? 'Double AI and map costs' : 'Base case'}</strong>
              <b>USD {fmt(o.net)}</b>
              <span>Monthly balance</span>
              <p>
                Gross sales USD {fmt(o.volume)} · Contribution USD {fmt(o.per)} per account
              </p>
              <p>
                {o.breakEven == null
                  ? 'No positive contribution'
                  : 'Break-even at ' + fmt(o.breakEven) + ' accounts'}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p role="alert">
          Enter non-negative values, whole account counts and combined fees and refunds up to 100%.
        </p>
      )}
      <small>
        Includes the listed inputs only. Taxes, acquisition, churn and transaction-specific costs
        require separate estimates.
      </small>
    </details>
  )
}
