'use client'
import { useState, useEffect, useMemo } from 'react'
import {
  BookmarkCheck,
  CalendarCheck,
  ArrowRight,
  ChartNoAxesCombined,
  Layers3,
  TreePine,
} from 'lucide-react'
import { A, Btn, Field, useApp } from './ui'
import { outlook, summary } from '../lib/models'
import { type Row } from '../lib/common'
import { farmDay } from '../lib/farm'
export const words = (ar: boolean) => (en: string, a: string) => (ar ? a : en)
export function useLocale8() {
  const [ar, set] = useState(false)
  useEffect(() => set(localStorage.getItem('herdora.locale') === 'ar'), [])
  function toggle() {
    localStorage.setItem('herdora.locale', ar ? 'en' : 'ar')
    set(!ar)
  }
  return { ar, t: words(ar), toggle }
}
function Memory({ ar }: { ar: boolean }) {
  const { d, busy, run } = useApp(),
    t = words(ar),
    p = d.prefs
  const [forget, confirm] = useState(false)
  return (
    <form
      className="stack"
      dir={ar ? 'rtl' : 'ltr'}
      onSubmit={(e) => {
        e.preventDefault()
        run(
          'setPreferences',
          { ...Object.fromEntries(new FormData(e.currentTarget)), consent: true },
          undefined,
          t('Preferences saved', 'تم الحفظ'),
        )
      }}
    >
      <h2>{t('One memory', 'ذاكرة هيردورا')}</h2>
      <p>
        {t(
          'One keeps these choices for your account on this farm until removed. Other members and the cloud planner do not receive them.',
          'تُحفظ اختياراتك في هذه المزرعة لحسابك حتى تمسحها. ولا تُرسل إلى أعضاء المزرعة أو المخطط السحابي.',
        )}
      </p>
      <Field
        name="watch"
        label={t('Animal to watch first', 'أول حيوان للمتابعة')}
        optional
        value={p?.watch || ''}
        options={[
          ['', t('Use current farm priorities', 'حسب الأولوية')],
          ...d.animals.map((a: Row) => [a.id, a.name + ' · ' + a.tag]),
        ]}
      />
      <div className="duo8">
        {['vet', 'supply'].map((key, i) => (
          <Field
            key={key}
            name={key}
            optional
            type="number"
            min="0.01"
            max="999999.99"
            step=".01"
            label={
              i
                ? t('Quote limit · USD', 'حد المشتريات بالدولار')
                : t('Vet fee limit · USD', 'حد رسوم الطبيب بالدولار')
            }
            value={p?.[key + '_cap'] ? p[key + '_cap'] / 100 : ''}
          />
        ))}
      </div>
      <small>
        {t(
          'A budget in your question overrides a saved limit. Say “no limit” to ignore it. Forget all also clears One questions for this farm.',
          'ميزانية السؤال لها الأولوية. اكتب بدون حد لتجاهل الميزانية. نسيان الكل يمسح أسئلة المزرعة أيضاً.',
        )}
      </small>
      <div className="row">
        <button className="btn primary" disabled={busy}>
          {t('Save for this farm', 'حفظ للمزرعة')}
        </button>
        {p && (
          <Btn
            cls="secondary"
            disabled={busy}
            click={() =>
              forget
                ? run(
                    'forgetPreferences',
                    {},
                    '/farmer/one?memory=cleared',
                    t('Memory cleared', 'تم مسح الذاكرة'),
                  )
                : confirm(true)
            }
          >
            {forget ? t('Confirm forget all', 'تأكيد المسح') : t('Forget all', 'نسيان الكل')}
          </Btn>
        )}
      </div>
    </form>
  )
}
export function CommandBar({
  ask,
  ar,
  blocked,
}: {
  ask: (q: string) => void
  ar: boolean
  blocked: boolean
}) {
  const { d, open } = useApp(),
    t = words(ar)
  const signals = useMemo(() => outlook(d.animals, d.records), [d.animals, d.records])
  const watch = d.animals.find((x: Row) => x.id === d.prefs?.watch)
  return (
    <div className="command8">
      <button disabled={blocked} onClick={() => ask(t('Plan my day', 'خطة اليوم'))}>
        <CalendarCheck />
        <span>
          {t('Plan my day', 'خطة اليوم')}
          <small>{t('Care, visits & stock', 'العناية والزيارات والمخزون')}</small>
        </span>
        <ArrowRight />
      </button>
      <A href="/farmer/forecast">
        <ChartNoAxesCombined />
        <span>
          {t('Herd forecast', 'توقعات القطيع')}
          <small>
            {signals.some((x) => x.flagged)
              ? t('Review changes', 'راجع التغيّرات')
              : t('Weekly trends', 'اتجاهات أسبوعية')}
          </small>
        </span>
      </A>
      <A href="/farmer/twin?multi=1">
        <Layers3 />
        <span>
          {t('Digital twin', 'التوأم الرقمي')}
          <small>
            {d.resources?.rows.length
              ? d.resources.rows.length + t(' resources', ' موارد')
              : t('Add supplies', 'إضافة موارد')}
          </small>
        </span>
      </A>
      <button disabled={blocked} onClick={() => open(<Memory ar={ar} />)}>
        <BookmarkCheck />
        <span>
          {t('One memory', 'ذاكرة هيردورا')}
          <small>
            {watch?.name ||
              (d.prefs ? t('Saved limits', 'حدود محفوظة') : t('Set preferences', 'ضبط التفضيلات'))}
          </small>
        </span>
      </button>
    </div>
  )
}
export function ForecastPanel({ data: r, ar }: { data: Row; ar: boolean }) {
  const t = words(ar),
    max = Math.max(2, ...r.counts.map((n: number) => n || 0), r.estimate || 0, r.threshold || 0)
  return (
    <article className="panel8">
      <div className="spread">
        <b>
          {r.herd} · {r.species} · {r.category}
        </b>
        <span className="status8" data-alert={r.flagged}>
          {r.flagged
            ? t('Review increase', 'راجع الزيادة')
            : r.estimate === null
              ? t('Learning baseline', 'جمع البيانات')
              : t('Within baseline', 'ضمن المعتاد')}
        </span>
      </div>
      <p>
        {r.estimate === null
          ? t(
              'Forecast paused. Log observations in the latest two weeks and at least four prior weeks in total.',
              'التنبؤ متوقف. يلزم التسجيل في آخر أسبوعين وأربعة أسابيع سابقة على الأقل.',
            )
          : t('Current', 'الآن') +
            ' ' +
            r.current +
            ' · ' +
            t('Prior median', 'الوسيط السابق') +
            ' ' +
            r.center +
            ' · ' +
            t('Review at', 'حد المراجعة') +
            ' ' +
            r.threshold +
            ' · ' +
            t('Next 7 days, estimated animals with notes', 'تقدير الأسبوع القادم') +
            ' ' +
            r.estimate}
      </p>
      {r.checks > 0 && (
        <small>
          {t('Average miss in past tests', 'متوسط الخطأ في الاختبارات السابقة')} · {r.error}{' '}
          {t('animals across', 'حيوان خلال')} {r.checks} {t('weeks', 'أسابيع')}
          {r.method && (
            <>
              <br />
              {t('Repeating the last count missed by ', 'متوسط الخطأ عند تكرار آخر عدد ')}
              {r.previousError} · {t('Next estimate uses ', 'التقدير القادم يستخدم ')}
              {r.method === 'weighted'
                ? t('recent weeks weighted more', 'ترجيح الأسابيع الأخيرة')
                : r.method === 'median'
                  ? t('four-report median', 'وسيط آخر أربع فترات')
                  : t('last count', 'آخر عدد')}
            </>
          )}
        </small>
      )}
      <div
        className="columns8"
        dir="ltr"
        role="img"
        aria-label={
          t('Weekly counts followed by estimate', 'الأعداد الأسبوعية ثم التقدير') +
          ' ' +
          [...r.counts, r.estimate].map((n) => (n === null ? '—' : n)).join(', ')
        }
      >
        {[...r.counts, r.estimate].map((n: number | null, i: number) => (
          <div key={i}>
            <b>{n ?? '–'}</b>
            <i style={{ height: n ? Math.round((n / max) * 85) + 'px' : '3px' }} />
            <small>
              {i === 9 ? t('Next', 'التالي') : i === 8 ? t('Now', 'الآن') : '−' + (8 - i)}
            </small>
          </div>
        ))}
      </div>
      <small>
        {t('Weekly animal counts ending', 'أعداد أسبوعية تنتهي في')} {r.now} UTC.{' '}
        {t(
          'Stripes show estimates. Dashes mean missing data. These trends reflect reporting habits and cannot predict illness.',
          'العمود المخطط تقدير والشرطة بيانات مفقودة. التوقعات للملاحظات المسجلة ولا تتنبأ بالمرض.',
        )}
      </small>
      <details>
        <summary>{t('How reliable is this?', 'كيف حُسب التقدير؟')}</summary>
        <p>
          {t(
            'Each animal counts once per category and week in its current group. Weeks with no reports are skipped. After three historical checks, the method with the lowest prior absolute error supplies the next estimate. Earlier estimates weight recent reports more. Review starts at the previous median plus two animals or twice the median absolute deviation, whichever is larger.',
            'يُحسب الحيوان مرة في كل أسبوع لكل فئة ضمن مجموعته الحالية. بعد ثلاث مقارنات تاريخية نختار الطريقة ذات أقل خطأ. حد المراجعة هو الوسيط السابق مضافاً إليه اثنان أو ضعفا الانحراف المطلق الوسيط، أيهما أكبر.',
          )}
        </p>
        <p>
          {r.checks
            ? t('Mean absolute error on earlier predictions', 'متوسط الخطأ المطلق') +
              ' · ' +
              r.error +
              ' ' +
              t('animals over', 'حيوان في') +
              ' ' +
              r.checks +
              ' ' +
              t(
                'tests. Each uses only earlier observed weeks.',
                'اختبارات باستخدام الأسابيع السابقة فقط.',
              )
            : t('Too few reports for a historical test.', 'لا توجد بيانات كافية للاختبار.')}
        </p>
      </details>
      {r.peers.length > 0 && (
        <details>
          <summary>
            {t('Check recent notes', 'راجع الملاحظات الأخيرة')} · {r.peers.length}
          </summary>
          {r.peers.map((p: Row) => (
            <A key={p.id} href={'/farmer/animals/' + p.id} cls="sourceNote">
              <b>
                {p.name} · {p.tag} · {p.day}
              </b>
              <span>{p.description}</span>
            </A>
          ))}
        </details>
      )}
    </article>
  )
}
export function ForecastPage() {
  const { d, m, busy, run } = useApp(),
    { t, ar, toggle } = useLocale8()
  const [filter, set] = useState('')
  const rows = useMemo(() => outlook(d.animals, d.records), [d.animals, d.records])
  const list = rows.filter((r) => !filter || filter === r.herd)
  return (
    <section className="page8" dir={ar ? 'rtl' : 'ltr'}>
      <div className="spread">
        <h1>{t('Herd forecast', 'توقعات القطيع')}</h1>
        <button className="plain" onClick={toggle}>
          {ar ? 'English' : 'العربية'}
        </button>
      </div>
      <div className="band8">
        <TreePine size={34} />
        <div>
          <b>{t('Predictive Herd Intelligence', 'تحليل القطيع التنبؤي')}</b>
          <p>
            {t(
              'Compare similar observations with the group’s previous eight weeks.',
              'قارن الملاحظات المتشابهة داخل كل مجموعة بتاريخها في الأسابيع الثمانية الماضية.',
            )}
          </p>
        </div>
        <A cls="btn secondary small" href="/farmer/one?mode=round">
          {t('Plan my day', 'خطة اليوم')}
        </A>
      </div>
      <select
        style={{ width: 'auto', maxWidth: '100%' }}
        value={filter}
        onChange={(e) => set(e.target.value)}
        aria-label={t('Herd', 'القطيع')}
      >
        <option value="">{t('All groups', 'كل المجموعات')}</option>
        {[...new Set(rows.map((r) => r.herd))].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {m.scope && !d.records.some((n: Row) => n.notes?.v8) && (
        <Btn
          disabled={busy}
          click={() =>
            run('seedOutlook', {}, undefined, t('Sample observations added', 'تمت الإضافة'))
          }
        >
          {t('Add 8 weeks of fictional history', 'أضف ٨ أسابيع من الملاحظات التجريبية')}
        </Btn>
      )}
      {!list.length && (
        <A href="/farmer/herd">
          {t(
            'No recent tagged observations. Open herd records.',
            'لا توجد ملاحظات مصنفة. افتح سجلات القطيع.',
          )}
        </A>
      )}
      <div className="forecastGrid">
        {list.map((x) => (
          <ForecastPanel key={JSON.stringify([x.herd, x.category, x.species])} data={x} ar={ar} />
        ))}
      </div>
    </section>
  )
}
export function AdvancedResult({ r, ar, ask }: { r: Row; ar: boolean; ask: (q: string) => void }) {
  const { busy } = useApp(),
    t = words(ar),
    x = r.twin,
    s = x?.scenario
  return (
    <>
      {r.usedPreferences && (
        <small>
          {t(
            'Saved limits applied. Add “no limit” to search without them.',
            'تم تطبيق الميزانية المحفوظة. اكتب بدون حد لتجاهلها.',
          )}
        </small>
      )}
      {r.round && (
        <section className="panel8">
          <div className="spread">
            <b>{t('Today’s work list', 'مهام اليوم')}</b>
            <small>{r.round.day}</small>
          </div>
          {r.round.entries.map((e: Row) => (
            <div className="spread line8" key={e.title}>
              <span>{e.title}</span>
              <b>{e.due}</b>
            </div>
          ))}
          {r.round.pending > 10 && (
            <small>
              {t(
                'First ten review gaps shown. Run again after saving.',
                'يُعرض أول ١٠ فقط. أعد تشغيل الخطة بعد الحفظ.',
              )}
            </small>
          )}
          {r.round.entries.length ? (
            <Btn
              disabled={busy}
              click={() => ask(t('Review round reminders', 'راجع تذكيرات الجولة'))}
            >
              {t('Review reminders', 'راجع التذكيرات')} ({r.round.entries.length})
            </Btn>
          ) : (
            <span>{t('No new internal reminders needed.', 'لا توجد تذكيرات جديدة.')}</span>
          )}
          <small>
            {t(
              'Appointments and supply requests require separate approval.',
              'طلبات الطبيب والشراء تحتاج موافقة منفصلة.',
            )}
          </small>
        </section>
      )}
      {r.prediction && <ForecastPanel data={r.prediction} ar={ar} />}
      {x && (
        <section className="panel8">
          <b>
            {t('Farm Digital Twin', 'التوأم الرقمي للمزرعة')} ·{' '}
            {x.feed.sample ? t('Demo inputs', 'بيانات تجريبية') : x.feed.day}
          </b>
          {r.round && <p>{summary(x.feed, x.sim, ar)}</p>}
          {x.sim.firstGap && (
            <small>
              {t(
                'Compare by arrival date. Confirm the product and kg per unit with the supplier before ordering.',
                'قارن موعد الوصول وتحقق من نوع العلف ووزن الوحدة لدى المورد قبل الطلب.',
              )}
            </small>
          )}
          {!r.round && x.sim.firstGap && (
            <Btn
              disabled={busy}
              cls="secondary small"
              click={() =>
                ask(t('Compare feed quotes by ', 'قارن عروض العلف بحلول ') + x.sim.firstGap)
              }
            >
              {t('Find quotes by ', 'قارن العروض بحلول ')}
              {x.sim.firstGap}
            </Btn>
          )}
          <small>
            {s.delay +
              t(' extra days · ', ' أيام تأخير · ') +
              s.delivery +
              ' kg · ' +
              t('demand ', 'الاستهلاك ') +
              s.demand +
              '% · ' +
              t('price ', 'السعر ') +
              s.price +
              '%'}
          </small>
          <A
            cls="btn secondary small"
            href={
              '/farmer/twin?' +
              new URLSearchParams(Object.entries(s).map(([k, v]) => [k, String(v)]))
            }
          >
            {t('Adjust scenario', 'تعديل السيناريو')} ↗
          </A>
          {!r.round && (
            <div className="row">
              <Btn
                cls="secondary small"
                disabled={busy}
                click={() =>
                  ask(t('What if the delivery is 10 days late?', 'ماذا لو تأخر التوريد ١٠ أيام؟'))
                }
              >
                {t('10 days late', 'تأخر ١٠ أيام')}
              </Btn>
              <Btn
                cls="secondary small"
                disabled={busy}
                click={() => ask(t('What about 3600 kg on time?', 'ماذا عن ٣٦٠٠ كغ دون تأخير؟'))}
              >
                {t('3,600 kg on time', '٣٦٠٠ كغ في الموعد')}
              </Btn>
            </div>
          )}
        </section>
      )}
      {r.saved && r.intent === 'approve_round' && (
        <Btn cls="secondary" disabled={busy} click={() => ask(t('Plan my day', 'خطة اليوم'))}>
          {t('Recheck my plan', 'راجع الخطة')}
        </Btn>
      )}
    </>
  )
}
