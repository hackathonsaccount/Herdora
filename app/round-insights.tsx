import { useState } from 'react'
import { Bot, GitCompareArrows } from 'lucide-react'
import { A, useApp } from './ui'
import { type Translate } from './morning-forms'
import { uncertainty } from '../lib/decision'
import { assess, illustration, replay, tryDelivery } from '../lib/learning'
import { fmt, r2, radar, type Snapshot } from '../lib/whole'
import { type Check } from '../lib/daily'
import { selected } from '../lib/insights'
import type { Row } from '../lib/common'
import { moveDay } from '../lib/resources'

type Shared = { t: Translate; flow: Row; s: Snapshot }
export function Accuracy({ flow, s, history, t }: { history: Check[] } & Shared) {
  const [example, toggle] = useState(false)
  const res = s.resources.find((x) => x.id === flow.resource)!
  const label = (n: number) => fmt(n) + ' ' + flow.unit
  const series = example ? illustration({ ...flow, need: res.daily * 7 }, s.day, res.name) : history
  const band = example ? uncertainty(flow, series, s.day, res.name, true).band : null
  const a = assess(series, flow, s.day, res.name)
  const estimate = a.better && res.date === s.day ? replay(flow, a.rate) : null
  return (
    <details className="mr-explain">
      <summary>
        {t('Forecast accuracy', 'دقة التوقعات')} · {res.name} ·{' '}
        {example
          ? t('Example', 'مثال')
          : a.ready
            ? a.trials.length + ' ' + t('tests', 'اختبارات')
            : a.points.length + ' / 6'}
      </summary>
      {s.demo && (
        <div className="mr-buttons">
          <button aria-pressed={example} onClick={() => toggle(!example)}>
            {example
              ? t('Return to practice counts', 'العودة لأرصدة التدريب')
              : t('Try 8 sample mornings', 'جرّب ٨ أيام توضيحية')}
          </button>
        </div>
      )}
      {example && (
        <p className="mr-note">
          {t(
            'Illustration only. These invented readings stay separate from farm records.',
            'أرقام توضيحية فقط، لا تضاف إلى السجلات.',
          )}
        </p>
      )}
      {band && (
        <p>
          {t(
            'Sample only · 512 simulated weeks · shortage range (P10 to P90)',
            'مثال · ٥١٢ أسبوعاً · نطاق العجز',
          )}{' '}
          {fmt(band.p10)} – {fmt(band.p90)} {flow.unit}
        </p>
      )}
      {!a.ready ? (
        <p>
          {t(
            'Count before use each morning. We need six comparable pairs to test a change.',
            'سجّل الكميات قبل الاستخدام صباحاً. نحتاج ست مقارنات لاختبار التغيير.',
          )}
        </p>
      ) : (
        <>
          <h3>
            {t('Average absolute error', 'متوسط الخطأ المطلق')} · {label(a.original)} →{' '}
            {label(a.adjusted)}
          </h3>
          <p>
            {a.better
              ? t(
                  'Lower error in these tests. Try modelling a change in daily demand of ',
                  'انخفض الخطأ في الاختبارات. جرّب تغيير الطلب بنسبة ',
                ) +
                (a.rate > 0 ? '+' : '') +
                fmt(a.rate * 100) +
                '%.'
              : t(
                  'Keep the baseline. No consistent adjustment cleared the 10% improvement threshold.',
                  'استمر بالتقدير الأساسي. لم يحقق التعديل تحسناً قدره ١٠٪.',
                )}
          </p>
          {a.better &&
            (estimate ? (
              <p className="mr-note">
                {t(
                  'Seven-day trial using the selected scenario',
                  'تجربة سبعة أيام وفق السيناريو المحدد',
                )}{' '}
                · {t('Shortfall', 'العجز')} {label(flow.supplyGap)} → {label(estimate.gap)} ·{' '}
                {t('Closing stock', 'الرصيد النهائي')} {label(flow.available)} →{' '}
                {label(estimate.stock)}.{' '}
                {t('No records or orders change.', 'لا تتغير السجلات أو الطلبات.')}
              </p>
            ) : (
              <p>
                {t(
                  'Trial paused until stock is current and access is clear.',
                  'التجربة متوقفة حتى تحديث المخزون وإتاحة الوصول.',
                )}
              </p>
            ))}
          <div className="ri-table">
            <table>
              <thead>
                <tr>
                  {[
                    t('Morning', 'الصباح'),
                    t('Baseline', 'الأساس'),
                    t('Trial', 'التجربة'),
                    t('Count', 'الجرد'),
                  ].map((l) => (
                    <th key={l}>{l}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {a.trials.map((r) => (
                  <tr key={r.day}>
                    <td>{r.day.slice(5)}</td>
                    <td>{fmt(r.expected)}</td>
                    <td>{fmt(r.prediction)}</td>
                    <td>{fmt(r.actual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p>
        {a.points.length} {t('clean pairs', 'مقارنات صالحة')} · {a.skipped}{' '}
        {t('excluded', 'مستبعدة')} ·{' '}
        {t(
          '31 days. Tests each next count using the median percentage error from earlier days, limited to ±25%. Deliveries, stockouts and mismatched sources are skipped. Check for missing movements before changing usage.',
          '٣١ يوماً. نستخدم وسيط الخطأ النسبي للأيام السابقة بحد ٢٥٪. نستبعد الشحنات والنفاد وتغير المصدر. تحقق من الحركات المفقودة.',
        )}
      </p>
    </details>
  )
}
export function Cover({ flow, s, t }: Shared) {
  const [delay, wait] = useState(flow.lead)
  const [reserve, include] = useState(false)
  const qty = r2(flow.supplyGap + (reserve ? flow.reserve : 0))
  const x = tryDelivery(flow, s.day, qty, delay)!
  const source = s.items.find((x) => x.id === flow.id)!
  const cost = (qty * source.price) / (flow.unit === 'L' ? 1000 : 1)
  return (
    <details className="mr-explain">
      <summary>
        <span>
          <GitCompareArrows size={16} /> {t('Would a delivery fix it?', 'هل تكفي الشحنة؟')}
        </span>
      </summary>
      <p>
        {t('Order by', 'اطلب قبل')} {moveDay(flow.firstSupply, -flow.lead)} ·{' '}
        {t('Standard lead time', 'مدة التوصيل')} {flow.lead} {t('days', 'أيام')}
      </p>
      <div className="ri-grid">
        <label>
          {t('Delivery from today', 'التوصيل من اليوم')}
          <select value={delay} onChange={(e) => wait(Number(e.target.value))}>
            {[...new Set([flow.lead, 0, 1, 2, 3, 4, 5, 6, 7])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {moveDay(s.day, n)}
                  {n === flow.lead ? ' · ' + t('usual', 'المعتاد') : ''}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t('Amount', 'الكمية')}
          <select value={Number(reserve)} onChange={(e) => include(e.target.value === '1')}>
            <option value="0">{t('Gap only', 'العجز فقط')}</option>
            <option value="1">{t('Gap + reserve', 'العجز والاحتياطي')}</option>
          </select>
        </label>
      </div>
      <p>
        <strong>
          {fmt(qty)} {flow.unit}
        </strong>{' '}
        ·{' '}
        {cost > 0
          ? s.currency +
            ' ' +
            fmt(cost) +
            ' ' +
            t('at list price, excluding fees', 'بسعر القائمة دون رسوم')
          : t('Price missing', 'السعر غير متوفر')}
      </p>
      <div className="mr-note" role="status">
        {t('Stock shortfall', 'عجز المخزون')} {fmt(flow.supplyGap)} →{' '}
        <b>
          {fmt(x.short)} {flow.unit}
        </b>{' '}
        · {t('Closing', 'الرصيد النهائي')} {fmt(x.stock)} {flow.unit}
        {x.first && (
          <p>
            {t('Too late for the first gap on', 'متأخر لأول عجز في')} {x.first}.
          </p>
        )}
        {!!x.blocked && (
          <p>
            {fmt(x.blocked)} {flow.unit}{' '}
            {t('still blocked by equipment.', 'ما زال محجوباً بسبب المعدات.')}
          </p>
        )}
        {x.below && (
          <p>
            {t('Below reserve on', 'تحت الاحتياطي في')} {x.below}
          </p>
        )}
      </div>
      <p>
        {t(
          'Assumes delivery before use. This test leaves the original action plan unchanged.',
          'نفترض التوصيل قبل الاستخدام. تبقى خطة العمل الأصلية دون تغيير.',
        )}
      </p>
    </details>
  )
}
export function RoundOne({
  s,
  v,
  t,
  strategy,
  plan,
}: {
  s: Snapshot
  v: Row
  t: Translate
  strategy: number
  plan: string
}) {
  const { d, run, busy } = useApp()
  const [ai, set] = useState<Row>()
  const site = selected(d.v11.atlas)
  const risks = radar(s, v, strategy)
  const picks: Row[] =
    ai?.status === 'ready'
      ? ai.focus.map((k: string) => risks.find((r) => r.type === k)).filter(Boolean)
      : []
  const top = picks.length ? picks : risks.slice(0, 1)
  return (
    <div className="ri-one">
      <div className="mr-heading">
        <b>
          <Bot size={18} /> HERDORA One
        </b>
        <A href="/farmer/atlas">{site?.name || t('Set area', 'حدد المنطقة')}</A>
      </div>
      <small>
        {d.v11.atlas.goal} ·{' '}
        {picks.length
          ? 'FreeAI' + (ai?.cached ? ' · ' + t('cached', 'محفوظ') : '')
          : t('Local checks', 'فحوصات محلية')}
      </small>
      <div aria-live="polite">
        {top.map((x) => (
          <div key={x.key}>
            <strong>{x.action}</strong>
            <p>{x.evidence}</p>
          </div>
        ))}
        {!top.length && (
          <p>
            {t(
              'No flagged risks from linked records. Check missing inputs.',
              'لا مخاطر مرصودة. تحقق من المدخلات الناقصة.',
            )}
          </p>
        )}
        {ai && ai.status !== 'ready' && (
          <p>
            {t(
              'FreeAI unavailable. Local checks still apply.',
              'الخدمة غير متاحة. الفحوصات المحلية مستمرة.',
            )}{' '}
            · {ai.status}
          </p>
        )}
      </div>
      <div className="mr-buttons">
        {!!risks.length && d.provider && (
          <button
            disabled={busy}
            onClick={async () =>
              set(
                await run('farmExplain', { scenario: v, strategy, confirm: true, regional: true }),
              )
            }
          >
            {t('Prioritise with FreeAI', 'رتّب عبر FreeAI')}
          </button>
        )}
        <A href={plan}>{t('Review plan', 'راجع الخطة')}</A>
        <A href="/farmer/one">{t('Ask One', 'اسأل One')}</A>
      </div>
      {!!risks.length && d.provider && (
        <small>
          {t(
            'FreeAI receives totals, scenario settings, goal, regional guidance, forecast high if available and risk labels. Names, notes and coordinates stay private.',
            'نشارك المجاميع والإعدادات والهدف وإرشادات المنطقة والحرارة القصوى المتاحة وفئات المخاطر فقط دون أسماء أو ملاحظات أو إحداثيات.',
          )}
        </small>
      )}
    </div>
  )
}
