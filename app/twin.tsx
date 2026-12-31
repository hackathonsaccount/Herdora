'use client'
import { useState, useEffect } from 'react'
import { Layers3 } from 'lucide-react'
import { useLocale8, words } from './advanced'
import { A, Btn, Field, useApp } from './ui'
import { money, currencies, farmDay } from '../lib/farm'
import { type Row } from '../lib/common'
import { type Scenario, simulate, defaults, valid, keys, limits } from '../lib/models'
function Count({ ar }: { ar: boolean }) {
  const { d, run, busy } = useApp(),
    f = d.feed,
    t = words(ar)
  return (
    <form
      dir={ar ? 'rtl' : 'ltr'}
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          'recordStock',
          {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            confirm: true,
            revision: f?.revision || 0,
          },
          undefined,
          t('Inventory updated', 'تم تحديث المخزون'),
        )
      }}
    >
      <h2>{t('Record today’s count', 'تسجيل مخزون اليوم')}</h2>
      <p>
        {t(
          'Count one supply for the whole farm. This replaces the active estimate and keeps the previous count in history.',
          'سجل صنفاً واحداً للمزرعة. يُستبدل التقدير وتُحفظ الأعداد السابقة.',
        )}
      </p>
      <Field name="product" value={f?.product} maxLength={60} label={t('Feed name', 'نوع العلف')} />
      <div className="duo8">
        <Field
          name="stock"
          type="number"
          min="0"
          max="10000000"
          label={t('Measured stock · kg', 'المخزون الفعلي · كغ')}
        />
        <Field
          name="daily"
          value={f?.daily}
          type="number"
          min="1"
          max="100000"
          label={t('Farm use · kg/day', 'الاستهلاك اليومي · كغ')}
        />
        <Field
          name="price"
          value={f ? f.cost / 100 : ''}
          type="number"
          min=".01"
          step=".01"
          max="99999.99"
          label={t('Price per kg', 'سعر الكيلو')}
        />
        <Field
          name="currency"
          options={currencies}
          value={f?.currency}
          label={t('Currency', 'العملة')}
        />
        <Field
          name="lead"
          value={f?.lead}
          type="number"
          min="0"
          max="90"
          label={t('Delivery time · days', 'أيام التوصيل')}
        />
        <Field
          name="buffer"
          value={f?.buffer}
          type="number"
          min="0"
          max="60"
          label={t('Reserve · days', 'أيام الاحتياطي')}
        />
      </div>
      <button className="btn primary" disabled={busy}>
        {t('Confirm stock count', 'تأكيد الجرد')}
      </button>
    </form>
  )
}
function WhatIf({
  value,
  min,
  max,
  change,
}: {
  value: number
  min: number
  max: number
  change: (n: number) => void
}) {
  const [local, write] = useState(String(value))
  useEffect(() => write(String(value)), [value])
  return (
    <input
      type="number"
      min={min}
      max={max}
      value={local}
      onChange={(e) => {
        const v = e.currentTarget
        write(v.value)
        if (v.value && v.validity.valid) change(+v.value)
      }}
      onBlur={() => {
        const next = local ? Math.max(min, Math.min(max, Math.round(Number(local)))) : value
        write(String(next))
        change(next)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
export function TwinPage() {
  const { t, ar, toggle } = useLocale8(),
    { d, open, run, busy, params } = useApp(),
    n = d.animals.length,
    f = d.feed,
    day = farmDay(d.farm.zone)
  const [s, set] = useState<Scenario>(() => {
    const p = { ...defaults }
    for (const k of keys) if (params.has(k)) p[k] = Number(params.get(k))
    return valid(p, n) ? p : defaults
  })
  const [pos, seek] = useState(0)
  const top = (
    <div className="spread">
      <h1>{t('Farm Digital Twin', 'التوأم الرقمي للمزرعة')}</h1>
      <div className="row">
        <A cls="btn secondary" href="/farmer/twin?multi=1">
          {t('Multiple resources', 'موارد متعددة')}
        </A>
        <button className="plain" onClick={toggle}>
          {ar ? 'English' : 'العربية'}
        </button>
        {n > 0 && d.access !== 'Manager' && (
          <Btn click={() => open(<Count ar={ar} />)}>{t('Record stock', 'تسجيل المخزون')}</Btn>
        )}
      </div>
    </div>
  )
  if (!n || !f)
    return (
      <section dir={ar ? 'rtl' : 'ltr'} className="page8">
        {top}
        <div className="panel8">
          <Layers3 />
          <h2>{t('Start with a real count', 'ابدأ بالجرد الفعلي')}</h2>
          {!n ? (
            <A href="/farmer/herd">{t('Add your first animal', 'أضف أول حيوان')}</A>
          ) : (
            t(
              'The farm owner can record feed, daily usage, cost and lead time to start modelling supply.',
              'بإمكان المالك تسجيل العلف والاستهلاك والسعر ومدة التوصيل لبدء المحاكاة.',
            )
          )}
        </div>
      </section>
    )
  const a = simulate(f, n, day, { ...defaults, horizon: s.horizon }),
    b = simulate(f, n, day, s)
  const names = {
    delay: t('Extra days late', 'أيام التأخير'),
    extra: t('Change in animals', 'تغيّر عدد الحيوانات'),
    price: t('Price change %', 'تغيّر السعر ٪'),
    demand: t('Use per head Δ %', 'تغيّر استهلاك الفرد ٪'),
    delivery: t('Incoming kg', 'كمية الشحنة بالكيلو'),
    horizon: t('Days to model', 'مدة النموذج بالأيام'),
  }
  const max = Math.max(1, ...b.points.map((p) => p.kg)),
    at = Math.min(pos, s.horizon)
  const xy = (i: number, v: number) => [(i * 600) / s.horizon, 150 - (v / max) * 138].join(',')
  const line = (r: typeof a) => r.points.map((p, i) => xy(i, p.kg)).join(' ')
  const cost = (c: number) => money(c, f.currency)
  const csv = () => {
    const link = document.createElement('a')
    link.download = 'HERDORA-' + day + '.csv'
    link.href = URL.createObjectURL(
      new Blob(
        [
          [
            'date,baseline_opening_kg,scenario_opening_kg,scenario_gap_previous_day_kg',
            ...b.points.map((p, i) => [p.day, a.points[i].kg, p.kg, p.gap].join(',')),
          ].join('\r\n'),
        ],
        { type: 'text/csv' },
      ),
    )
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 500)
  }
  return (
    <section className="page8" dir={ar ? 'rtl' : 'ltr'}>
      {top}
      <div className="band8">
        <Layers3 size={32} />
        <div>
          <b>
            {f.sample ? t('Sample farm', 'مزرعة تجريبية') : f.day} · {f.product} · {a.stock} kg ·{' '}
            {a.cover} {t('days of feed', 'يوم علف')}
          </b>
          <p>
            {n} {t('animals', 'حيوان')} · {a.daily} kg/{t('day', 'يوم')} · {cost(f.cost)}/kg ·{' '}
            {f.lead} {t('days to deliver', 'أيام للتوصيل')} · {f.buffer}{' '}
            {t('reserve days', 'أيام احتياط')}
          </p>
        </div>
      </div>
      <div className="row">
        <Btn
          cls="secondary small"
          click={() =>
            set({ ...defaults, delay: 10, delivery: Math.min(10000000, Math.round(f.daily * 15)) })
          }
        >
          {t('Late delivery', 'تأخر التوصيل')}
        </Btn>
        <Btn cls="secondary small" click={() => set({ ...defaults, extra: 10, price: 20 })}>
          {t('10 more animals · +20% price', '١٠ حيوانات إضافية وارتفاع السعر ٢٠٪')}
        </Btn>
        <Btn
          cls="secondary small"
          click={() =>
            set({
              ...defaults,
              delivery: Math.min(
                10000000,
                Math.max(0, Math.ceil(a.daily * (30 + f.buffer) - a.stock)),
              ),
            })
          }
        >
          {t('Cover 30 days + reserve', 'احتياجات ٣٠ يوماً والاحتياطي')}
        </Btn>
        <Btn cls="secondary small" click={() => set(defaults)}>
          {t('Reset', 'إعادة ضبط')}
        </Btn>
      </div>
      <div className="studio8">
        <article className="panel8">
          <b>{t('What if…', 'ماذا لو…')}</b>
          <div className="duo8">
            {keys.map((k) => {
              const min = k === 'extra' ? Math.max(limits.extra[0], 1 - n) : limits[k][0],
                max = limits[k][1]
              return (
                <label key={k}>
                  {names[k]}
                  <WhatIf
                    min={min}
                    max={max}
                    value={s[k]}
                    change={(x) => set((prev) => ({ ...prev, [k]: x }))}
                  />
                </label>
              )
            })}
          </div>
          <small>
            {t(
              'Enter whole numbers. Projections update as you type and never change stock.',
              'أدخل أعداداً صحيحة للتحديث الفوري. المحاكاة لا تغيّر المخزون.',
            )}
          </small>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              run(
                'saveScenario',
                {
                  scenario: s,
                  title: new FormData(e.currentTarget).get('title'),
                  revision: f.revision,
                },
                undefined,
                t('Scenario saved', 'تم الحفظ'),
              )
            }}
          >
            <Field
              name="title"
              maxLength={55}
              label={t('Private scenario name', 'اسم السيناريو الخاص')}
            />
            <button className="btn primary" disabled={busy || d.saves.length >= 8}>
              {t('Save scenario', 'حفظ السيناريو')} · {d.saves.length}/8
            </button>
          </form>
        </article>
        <article className="panel8">
          <div className="spread">
            <b>
              {t('Feed projection', 'توقعات العلف')} · {b.daily} kg/{t('day', 'يوم')}
            </b>
            <Btn cls="secondary small" click={csv}>
              {t('Export CSV', 'تنزيل CSV')}
            </Btn>
          </div>
          <small>
            {t(
              'Solid green shows your scenario. Dashes show current usage without deliveries. Amber marks a shortfall.',
              'الأخضر للمحاكاة والمتقطع للاستهلاك الحالي دون توصيل. البرتقالي للعجز.',
            )}
          </small>
          <div dir="ltr" className="plot8">
            <svg viewBox="0 0 600 170" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <path key={i} d={'M0 ' + (150 - i * 46) + 'h600'} stroke="#c2cdb0" />
              ))}
              <polyline fill="none" stroke="#247446" strokeWidth={5} points={line(b)} />
              <polyline
                fill="none"
                stroke="#52675c"
                strokeWidth={2.5}
                strokeDasharray="7 7"
                points={line(a)}
              />
              {b.points.map(
                (p, i) =>
                  p.gap > 0 && (
                    <rect
                      key={i}
                      x={((i - 1) * 600) / s.horizon}
                      width={600 / s.horizon}
                      y={156}
                      height={10}
                      fill="#cf7910"
                    />
                  ),
              )}
              <path d={'M' + (600 * at) / s.horizon + ' 0v150'} stroke="#123e31" strokeWidth={2} />
              <circle
                cx={(at * 600) / s.horizon}
                cy={150 - (b.points[at].kg / max) * 138}
                r={7}
                fill="#ffc844"
                stroke="#123e31"
                strokeWidth="3"
              />
            </svg>
            <input
              aria-label={t('Projection day', 'يوم التوقع')}
              type="range"
              value={at}
              min={0}
              max={s.horizon}
              onChange={(e) => seek(+e.target.value)}
            />
            <div className="spread">
              <b>
                {b.points[at].day} · {b.points[at].kg} kg
              </b>
              <small>
                {t('Baseline', 'الأساس')} · {a.points[at].kg} kg
              </small>
            </div>
          </div>
          <div aria-live="polite" className="line8">
            <b>
              {b.firstGap
                ? t('First shortage', 'أول عجز') +
                  ' · ' +
                  b.firstGap +
                  ' · ' +
                  b.unserved +
                  ' kg ' +
                  t('unmet in total', 'إجمالي العجز')
                : t('No shortage in this period', 'لا عجز في هذه الفترة')}
            </b>
            <p>
              {s.delivery
                ? t('Delivery expected', 'التوصيل المتوقع') + ' · ' + b.arrival
                : t('No delivery planned', 'لا توجد شحنة مخططة')}
              {b.shortage > 0
                ? ' · ' + b.shortage + ' kg ' + t('needed to bridge the wait', 'لتغطية الانتظار')
                : ''}
            </p>
            <p>
              {t('Order by', 'آخر موعد للطلب')} ·{' '}
              {b.safe < 0 ? t('Review now', 'راجع الآن') : b.orderDay || '100y+'} ·{' '}
              {t('Additional kg for period and reserve', 'الكمية الإضافية مع الاحتياطي')} · {b.need}{' '}
              kg ({cost(b.needCost)})
            </p>
            <p>
              {t('Total demand value', 'قيمة الطلب الكلي')} · {cost(a.cost)} → {cost(b.cost)}
            </p>
          </div>
          <details>
            <summary>{t('How it works', 'طريقة الحساب')}</summary>
            <p>
              {t(
                'Opening stock is estimated from the last count and daily usage. Future use scales evenly with headcount. One shipment arrives before that day’s consumption. Gaps count as unmet demand. Demand value includes missing feed. Recount after deliveries or changes to the herd.',
                'يُقدّر المخزون من آخر جرد والاستهلاك اليومي. يتغير الاستهلاك بالتناسب مع عدد الحيوانات وتصل شحنة واحدة قبل استهلاك ذلك اليوم. تشمل القيمة كامل الطلب حتى العجز. حدّث الجرد بعد التوصيل أو تغيّر القطيع.',
              )}
            </p>
          </details>
          <small>
            {t(
              'One can filter quotes by the first day of shortage. Check the feed type and weight per unit separately.',
              'يمكن تصفية العروض حسب أول يوم عجز. تحقق من نوع العلف ووزن الوحدة.',
            )}
          </small>
          <div className="row">
            <A
              cls="btn secondary small"
              href={'/farmer/one?mode=supply' + (b.firstGap ? '&by=' + b.firstGap : '')}
            >
              {t('Compare feed quotes', 'قارن عروض العلف') + (b.firstGap ? ' · ' + b.firstGap : '')}
            </A>
            <A cls="btn secondary small" href="/farmer/one?mode=round">
              {t('Plan my day', 'خطة اليوم')}
            </A>
          </div>
        </article>
      </div>
      {!!d.saves.length && (
        <article className="panel8">
          <b>{t('Saved scenarios', 'السيناريوهات المحفوظة')}</b>
          {d.saves.map((p: Row) => (
            <div key={p.id} className="spread line8">
              <span>
                {p.title} · {p.body.product} · {p.body.day} · {money(p.body.cost, p.body.currency)}{' '}
                · {p.body.unserved} kg {t('unmet', 'عجز')}
              </span>
              <div className="row">
                <Btn
                  cls="secondary small"
                  disabled={!valid(p.body.scenario, n)}
                  click={() => {
                    set(p.body.scenario)
                    window.scrollTo(0, 0)
                  }}
                >
                  {t('Apply to current count', 'استخدم مع الجرد الحالي')}
                </Btn>
                <Btn
                  cls="secondary small"
                  disabled={busy}
                  click={() => run('removeScenario', { id: p.id })}
                >
                  {t('Remove', 'إزالة')}
                </Btn>
              </div>
            </div>
          ))}
        </article>
      )}
      {!!d.stockHistory.length && (
        <details>
          <summary>{t('Recent stock counts', 'الجرد الأخير')}</summary>
          {d.stockHistory.map((c: Row) => (
            <p key={c.revision}>
              {c.day} · {c.product} · {c.stock} kg · {c.heads} {t('animals', 'حيوان')} ·{' '}
              {costOrUnit(c)}
            </p>
          ))}
        </details>
      )}
    </section>
  )
}
function costOrUnit(c: Row) {
  return money(c.cost, c.currency) + '/kg'
}
