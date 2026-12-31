import { useRef, useState, useEffect } from 'react'
import { ArrowRight, Check, Droplets, Wheat, Download } from 'lucide-react'
import { A, useApp } from './ui'
import { applyCounts, variances, type Check as Morning, type Count } from '../lib/daily'
import { calculate, fmt, presets, type Snapshot } from '../lib/whole'
import type { Row } from '../lib/common'

export type Translate = (english: string, arabic: string) => string
type Props = { t: Translate; ar: boolean }

function Footer({
  review,
  back,
  t,
  disabled,
}: {
  review: boolean
  back: () => void
  t: Translate
  disabled?: boolean
}) {
  const { busy } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current?.closest('dialog')
    if (root) root.scrollTop = 0
    if (review) root?.querySelector<HTMLElement>('.mr-form h2')?.focus()
  }, [review])
  return (
    <div className="mr-buttons" ref={ref}>
      {review && (
        <button type="button" disabled={busy} onClick={back}>
          {t('Edit', 'تعديل')}
        </button>
      )}
      <button className="mr-cta" type="submit" disabled={busy || disabled}>
        {busy
          ? t('Saving…', 'جارٍ الحفظ')
          : review
            ? t('Confirm and save', 'تأكيد وحفظ')
            : t('Review changes', 'مراجعة التعديلات')}
        {review ? <Check /> : <ArrowRight />}
      </button>
    </div>
  )
}

export function Setup({ ar, t }: Props) {
  const { d, run } = useApp()
  const [start] = useState({ day: d.whole.day, revision: d.resources.revision })
  const [enabled, set] = useState([true, true])
  const [draft, review] = useState<Row[]>()
  const stale = start.day !== d.whole.day || start.revision !== d.resources.revision
  const units = ['L', 'kg']
  return (
    <form
      className="mr-form"
      dir={ar ? 'rtl' : 'ltr'}
      onSubmit={async (e) => {
        e.preventDefault()
        if (draft) {
          await run(
            'setupStock',
            { ...start, entries: draft, confirm: true },
            undefined,
            t('Inventory and links saved.', 'تم حفظ المخزون والروابط'),
          )
          return
        }
        const fields = new FormData(e.currentTarget)
        review(
          units.flatMap((unit, i) => {
            const read = (k: string) => Number(fields.get(i + k))
            return enabled[i]
              ? [
                  {
                    unit,
                    name: String(fields.get(i + 'name')).trim(),
                    stock: read('stock'),
                    daily: read('daily'),
                    lead: read('lead'),
                    reserve: read('reserve'),
                    price: read('price'),
                    ...(i === 0 ? { limit: read('limit') } : {}),
                  },
                ]
              : []
          }),
        )
      }}
    >
      <h2 tabIndex={-1}>
        {draft
          ? t('Review new stock', 'مراجعة المخزون')
          : t('Set up your inventory', 'إعداد المخزون')}
      </h2>
      <p>
        {t(
          'Use opening counts before today’s consumption. Water covers the herd and yard. Add field irrigation separately.',
          'أدخل رصيد بداية اليوم قبل الاستهلاك. تشمل المياه القطيع والساحة ويضاف الري بشكل منفصل.',
        )}
      </p>
      <div hidden={!!draft}>
        {units.map((unit, i) => (
          <fieldset key={unit}>
            <legend>
              <label className="mr-toggle">
                <input
                  type="checkbox"
                  checked={enabled[i]}
                  onChange={() => set(enabled.map((v, j) => (j === i ? !v : v)))}
                />
                {i === 0 ? <Droplets /> : <Wheat />}
                {i === 0 ? t('Water tank', 'خزان المياه') : t('Feed stock', 'مخزون العلف')}
              </label>
            </legend>
            {enabled[i] && (
              <div className="mr-fields">
                <label className="mr-full">
                  {t('Name', 'الاسم')}
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength={48}
                    name={i + 'name'}
                    placeholder={i === 0 ? t('North tank', 'الخزان الشمالي') : t('Hay', 'التبن')}
                  />
                </label>
                {[
                  ['stock', t('Opening count', 'رصيد البداية') + ' (' + unit + ')'],
                  ['daily', t('Daily use', 'الاستهلاك اليومي') + ' (' + unit + ')'],
                  ['reserve', t('Reserve days', 'أيام الاحتياطي')],
                  ['lead', t('Delivery lead days', 'أيام التوصيل')],
                  ['price', d.farm.currency + ' / ' + (i === 0 ? '1,000 L' : 'kg')],
                  ...(i === 0 ? [['limit', t('Heat flag °C', 'تنبيه الحرارة °م')]] : []),
                ].map(([k, label]) => {
                  const days = ['reserve', 'lead'].includes(k)
                  return (
                    <label key={k}>
                      {label}
                      <input
                        name={i + k}
                        required
                        type="number"
                        min={k === 'daily' ? 0.01 : 0}
                        max={days ? 90 : k === 'limit' ? 80 : k === 'daily' ? 1e7 : 1e8}
                        step={days ? 1 : k === 'price' ? 0.0001 : 0.01}
                        inputMode={days ? 'numeric' : 'decimal'}
                      />
                    </label>
                  )
                })}
              </div>
            )}
          </fieldset>
        ))}
      </div>
      {draft?.map((x) => (
        <div className="mr-linebox" key={x.unit}>
          <b>
            {x.name} · {fmt(x.stock)} {x.unit}
          </b>
          <p>
            {fmt(x.daily)} {x.unit} / {t('day', 'يوم')} · {t('Reserve', 'الاحتياطي')} {x.reserve}{' '}
            {t('days', 'يوم')} · {t('Lead time', 'التوصيل')} {x.lead} {t('days', 'يوم')}
          </p>
          <small>
            {d.farm.currency} {x.price} / {x.unit === 'L' ? '1,000 L' : 'kg'}{' '}
            {x.limit !== undefined ? ' · ' + x.limit + ' °C' : ''}
          </small>
        </div>
      ))}
      <small>
        {t(
          'Creates linked inventory and a water source or whole-farm ration. You can edit the links in Records.',
          'ينشئ مخزوناً مرتبطاً بمصدر مياه أو عليقة للمزرعة. يمكن تعديل الروابط في السجلات.',
        )}
      </small>
      {stale && (
        <p role="alert">
          {t('Inventory changed. Reopen this form.', 'تغير المخزون. أعد فتح النموذج.')}
        </p>
      )}
      <Footer
        t={t}
        review={!!draft}
        back={() => review(undefined)}
        disabled={stale || !enabled.some(Boolean)}
      />
    </form>
  )
}

export function CountForm({ s, ar, t }: Props & { s: Snapshot }) {
  const { d, run } = useApp()
  const [{ revision, owner }] = useState({ revision: d.resources.revision, owner: d.farm.owner })
  const [draft, review] = useState<Count[]>()
  const [note, setNote] = useState('')
  const [values, set] = useState<Record<string, string>>({})
  const rows = s.resources
    .filter((r) => r.unit === 'kg' || r.unit === 'L')
    .sort((a, b) => Number(b.unit === 'L') - Number(a.unit === 'L'))
  const preview =
    draft && calculate({ ...s, resources: applyCounts(s.resources, draft, s.day) }, presets.normal)
  const stale = d.whole.day !== s.day || revision !== d.resources.revision || d.farm.owner !== owner
  const active = rows.filter((r) => values[r.id]?.trim())
  return (
    <form
      className="mr-form"
      dir={ar ? 'rtl' : 'ltr'}
      onSubmit={async (e) => {
        e.preventDefault()
        if (draft) {
          await run(
            'morningCheck',
            { day: s.day, revision, counts: draft, note, confirm: true },
            undefined,
            t('Opening counts saved. Outlook updated.', 'تم حفظ الأرصدة وتحديث التوقعات.'),
          )
          return
        }
        const data = new FormData(e.currentTarget)
        review(
          active.map((r) => ({
            resource: r.id,
            amount: Number(values[r.id]),
            ...(r.loads.some((l) => l.date === s.day)
              ? { included: data.get('delivery-' + r.id) === 'yes' }
              : {}),
          })),
        )
      }}
    >
      <h2 tabIndex={-1}>
        {draft
          ? t('Review opening counts', 'مراجعة أرصدة البداية')
          : t('Morning check', 'الفحص الصباحي')}
      </h2>
      <small>
        {s.day} · {d.farm.name}
      </small>
      {!draft && (
        <p>
          {t(
            'Enter what you measured before use today. Leave any unmeasured stock blank. Zero means empty.',
            'أدخل الكمية المقاسة قبل الاستهلاك اليوم. اترك غير المقاس فارغاً. الصفر يعني فارغاً.',
          )}
        </p>
      )}
      {draft && (
        <p>
          {t(
            'These counts replace the selected balances. The preview uses routine demand and your field schedule.',
            'ستحل هذه القيم محل الأرصدة المحددة. تستخدم المعاينة الطلب المعتاد وجدول الري.',
          )}
        </p>
      )}
      <div hidden={!!draft}>
        {rows.map((r) => {
          const past = r.loads.filter((l) => l.date < s.day)
          const today = r.loads.filter((l) => l.date === s.day)
          const device = d.resources.devices?.find(
            (x: Row) => x.resource === r.id && x.amount != null,
          )
          return (
            <div className="mr-linebox" key={r.id}>
              <label>
                {r.name} ({r.unit})
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="100000000"
                  name={r.id}
                  placeholder="—"
                  value={values[r.id] ?? ''}
                  onChange={(e) => set({ ...values, [r.id]: e.target.value })}
                />
              </label>
              <small>
                {t('Last count', 'آخر رصيد')} · {fmt(r.stock)} {r.unit} · {r.date}
              </small>
              {device && (
                <small>
                  {t('Sensor', 'المستشعر')} · {fmt(device.amount)} {r.unit} ·{' '}
                  {new Date(device.measured).toLocaleString()}
                </small>
              )}
              {!!past.length && (
                <small>
                  {t(
                    'Saving a new count clears earlier scheduled loads. Reschedule any still due in Inventory.',
                    'يحذف العد الجديد الشحنات المجدولة السابقة. أعد جدولة المتأخر منها في المخزون.',
                  )}
                </small>
              )}
              {!!today.length && values[r.id] && (
                <label>
                  {t(
                    'Does this count include all deliveries due today?',
                    'هل يشمل هذا الرصيد كل شحنات اليوم؟',
                  )}{' '}
                  ({fmt(today.reduce((a, l) => a + l.amount, 0))} {r.unit})
                  <select name={'delivery-' + r.id} required defaultValue="">
                    <option value="">{t('Choose…', 'اختر…')}</option>
                    <option value="yes">{t('Yes, already received', 'نعم، تم الاستلام')}</option>
                    <option value="no">{t('No, still expected', 'لا، لا تزال متوقعة')}</option>
                  </select>
                  <small>
                    {t(
                      'For partial receipts, update the delivery schedule first.',
                      'للاستلام الجزئي حدّث جدول التوصيل أولاً.',
                    )}
                  </small>
                </label>
              )}
            </div>
          )
        })}
        <label>
          {t('Field note (optional)', 'ملاحظة اختيارية')}
          <textarea
            rows={2}
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
      {draft?.map((count) => {
        const r = rows.find((x) => x.id === count.resource)!
        const flow = preview?.flows.find((f) => f.resource === r.id)
        return (
          <div key={r.id} className="mr-linebox">
            <b>{r.name}</b>
            <p>
              {fmt(r.stock)} →{' '}
              <strong>
                {fmt(count.amount)} {r.unit}
              </strong>
            </p>
            {count.included !== undefined && (
              <small>
                {count.included
                  ? t('Today’s deliveries included', 'تشمل شحنات اليوم')
                  : t('Deliveries still expected', 'الشحنات قيد الانتظار')}
              </small>
            )}
            <small>
              {flow
                ? t('Seven-day unmet demand', 'الطلب غير الملبّى خلال أسبوع') +
                  ' · ' +
                  fmt(flow.gap) +
                  ' ' +
                  r.unit
                : t(
                    'Inventory only. Link this stock in Records to include it in the simulation.',
                    'مخزون فقط. اربطه في السجلات لإدراجه في المحاكاة.',
                  )}
            </small>
          </div>
        )
      })}
      {draft && note && <p>{note}</p>}
      {stale && (
        <p role="alert">
          {t(
            'Inventory changed. Close and reopen to see current counts.',
            'تغير المخزون. أعد فتح النافذة.',
          )}
        </p>
      )}
      <Footer
        t={t}
        review={!!draft}
        back={() => review(undefined)}
        disabled={stale || !active.length}
      />
    </form>
  )
}

export function Outcome({ w, ar, t }: Props & { w: Row }) {
  const { run, d } = useApp()
  const [day] = useState(d.whole.day)
  const [review, setReview] = useState(false)
  const [note, write] = useState(''),
    [state, setState] = useState('In progress')
  return (
    <form
      className="mr-form"
      dir={ar ? 'rtl' : 'ltr'}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!review) return setReview(true)
        await run(
          'finishWork',
          { day, revision: w.revision, id: w.id, note, state, confirm: true },
          undefined,
          t('Outcome saved to the field log.', 'تم حفظ النتيجة في السجل.'),
        )
      }}
    >
      <h2 tabIndex={-1}>
        {review ? t('Review outcome', 'مراجعة النتيجة') : t('Record outcome', 'تسجيل النتيجة')}
      </h2>
      <b>{w.name}</b>
      <small>
        {day} · {w.note}
      </small>
      <label>
        {t('Status', 'الحالة')}
        <select value={state} disabled={review} onChange={(e) => setState(e.target.value)}>
          <option value="In progress">{t('In progress', 'قيد التنفيذ')}</option>
          <option value="Done">{t('Done', 'تم')}</option>
        </select>
      </label>
      <label>
        {t('What happened?', 'ماذا حدث؟')}
        <textarea
          required
          readOnly={review}
          rows={3}
          maxLength={400}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <small>
        {t(
          'Updates the assignment and adds a dated field log entry. Inventory and deliveries stay unchanged.',
          'يحدّث المهمة ويضيف ملاحظة مؤرخة دون تغيير المخزون أو الشحنات.',
        )}
      </small>
      <Footer t={t} review={review} back={() => setReview(false)} disabled={!note.trim()} />
    </form>
  )
}

export function History({ ar, t }: Props) {
  const { d } = useApp()
  const history: Morning[] = d.whole.history || []
  const values = variances(history)
  const scores = ['L', 'kg']
    .map((unit) => {
      const comparable = values.filter((v) => v.unit === unit)
      return {
        unit,
        n: comparable.length,
        mae:
          comparable.reduce((n, v) => n + Math.abs(v.difference), 0) /
          Math.max(1, comparable.length),
      }
    })
    .filter((x) => x.n)
  function save() {
    const a = document.createElement('a')
    const file = {
      farm: d.farm.name,
      fictional: !!d.me.scope,
      asOf: d.whole.day,
      checks: history,
      openingVariances: values,
      meanAbsoluteDifferenceByUnit: scores,
      outcomes: d.whole.items.filter((x: Row) => x.assignment && x.day >= history.at(-1)!.day),
    }
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
    )
    a.download = 'HERDORA-checks-' + d.whole.day + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }
  return (
    <div className="mr-form" dir={ar ? 'rtl' : 'ltr'}>
      <h2>{t('Morning history', 'سجل الصباح')}</h2>
      <p>
        {history.length} {t('days with checks in the last 31 days', 'يوم فحص خلال آخر ٣١ يوماً')}
      </p>
      {!!history.length && (
        <button className="mr-cta" onClick={save}>
          <Download />
          {t('Export checks and outcomes', 'تصدير الفحوص والنتائج')}
        </button>
      )}
      <small>
        {t(
          'Compare each opening count with yesterday’s projected close. Differences may reflect receipts or timing. Days with expected arrivals are skipped.',
          'قارن رصيد البداية بتوقع نهاية الأمس. قد تعكس الفروق توقيت الشحنات. يتم استبعاد أيام الشحنات المتوقعة.',
        )}
      </small>
      {scores.map((x) => (
        <div className="mr-linebox" key={x.unit}>
          <small>
            {t('Mean absolute difference', 'متوسط الفرق المطلق')} · {x.n}{' '}
            {t('comparisons', 'مقارنات')}
          </small>
          <b>
            {fmt(x.mae)} {x.unit}
          </b>
        </div>
      ))}
      {!scores.length && (
        <p>
          {t(
            'Check the same linked stock on consecutive mornings to see the difference.',
            'أعد فحص نفس المخزون صباح الغد لمراجعة الفرق.',
          )}
        </p>
      )}
      {history.map((h) => (
        <div className="mr-linebox" key={h.day}>
          <b>{h.day}</b>
          {h.readings.map((x) => {
            const v = values.find((y) => y.day === h.day && y.name === x.name)
            return (
              <div key={x.resource}>
                {x.name} · {fmt(x.amount)} {x.unit}
                {v && (
                  <small>
                    {t('Expected', 'المتوقع')} {fmt(v.expected)} · Δ {fmt(v.difference)} {v.unit}
                  </small>
                )}
              </div>
            )
          })}
          {h.note && <p>{h.note}</p>}
        </div>
      ))}
      <A href="/farmer/dashboard?view=records&kind=log">{t('Open field log', 'فتح السجل')} →</A>
    </div>
  )
}
