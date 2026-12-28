'use client'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ClipboardCopy,
  FileText,
  ListChecks,
  Sprout,
  Stethoscope,
  TrendingUp,
  UsersRound,
  Wheat,
} from 'lucide-react'
import { A, Btn, Sprite, Tag, useApp } from './ui'
import { today, type Row, dueRecords } from '../lib/common'
import { money, farmDay } from '../lib/farm'

type Ask = (s: string, members?: string[]) => void
export const translator = (ar: boolean) => (en: string, arabic: string) => (ar ? arabic : en)
export function FieldHeader({ ar }: { ar: boolean }) {
  const { d } = useApp(),
    t = translator(ar)
  return (
    <header className="deskSky">
      <div>
        <div className="skyName">
          <Sprout size={17} />
          {d.farm.name} · {d.animals.length} {t('animals', 'حيوان')}
        </div>
        <h1>
          HERDORA <span>One</span> <span className="v8badge">Advanced · V9</span>
        </h1>
        <p>
          {t(
            'Track changes, plan care and test feed supply scenarios.',
            'راجع التغيّرات وخطّط للرعاية واختبر سيناريوهات توريد العلف.',
          )}
        </p>
      </div>
    </header>
  )
}
export function Radar({
  ask,
  ar,
  blocked,
  runCase,
  elapsed,
}: {
  ask: Ask
  ar: boolean
  blocked: boolean
  runCase: () => void
  elapsed: number
}) {
  const { d, m } = useApp(),
    t = translator(ar)
  const signal = d.patterns?.find((x: Row) => x.flag)
  const noVisit = d.animals.filter(
    (a: Row) =>
      a.status === 'Needs attention' &&
      !d.appointments.some(
        (v: Row) =>
          v.animal === a.id &&
          ['Confirmed', 'Requested', 'Rescheduled'].includes(v.status) &&
          Date.parse(v.start) > Date.now(),
      ),
  )
  const due =
    dueRecords(d.records).filter((e: Row) => e.due <= today()).length +
    d.tasks.filter((task: Row) => !task.done && task.due <= farmDay(d.farm.zone)).length
  const selected = d.animals.find((a: Row) => a.id === signal?.evidence[0].animal) || noVisit[0]
  const pending = d.enquiries.filter(
    (e: Row) => e.state === 'Quoted' && (!e.expires || e.expires >= today()),
  ).length
  return (
    <div className="radar">
      {m.scope && (
        <section className="caseLaunch">
          <div className="spread">
            <span className="oneBrand">{t('LIVE DEMO', 'تجربة تفاعلية')}</span>
            <Sprite n={3} size={46} />
          </div>
          <h3>{t('Bella left her feed.', 'تركت بيلا علفها.')}</h3>
          <p>
            {t(
              'Check her group, find a vet and compare two fictional feed offers in one request.',
              'قارن ملاحظات القطيع ومواعيد الأطباء وعرضَي علف تجريبيين بطلب واحد.',
            )}
          </p>
          <Btn disabled={blocked} click={runCase}>
            {elapsed ? t('Run again', 'إعادة التجربة') : t('Run Bella’s case', 'راجع حالة بيلا')}{' '}
            <ArrowRight size={16} />
          </Btn>
          {elapsed > 0 && (
            <small>
              {t('Last lookup', 'الاستعلام الأخير')} · {(elapsed / 1000).toFixed(1)}{' '}
              {t('seconds', 'ثوانٍ')}
            </small>
          )}
        </section>
      )}
      <section className="radarPanel">
        <h3>{t('On your farm', 'في مزرعتك')}</h3>
        {signal && selected && (
          <button
            disabled={blocked}
            onClick={() =>
              ask(
                t(
                  'Who else showed the same pattern as ' + selected.tag + '?',
                  'من أيضًا لديه نفس الحالة مثل ' + selected.tag + '؟',
                ),
              )
            }
          >
            <UsersRound />
            <span>
              {signal.herd}
              <small>
                {signal.count} {t('with similar notes', 'لديها ملاحظات مشابهة')} · 3{' '}
                {t('days', 'أيام')}
              </small>
            </span>
            <ArrowUpRight />
          </button>
        )}
        <button
          disabled={blocked}
          onClick={() =>
            ask(t('Which reminders are overdue or due today?', 'تذكيرات اليوم والمتأخرة'))
          }
        >
          <ListChecks />
          <span>
            {t('Due or overdue', 'مستحق الآن')}
            <small>
              {due} {t('tasks and care dates', 'تذكيرات ومواعيد')}
            </small>
          </span>
          <ArrowUpRight />
        </button>
        <button
          disabled={blocked}
          onClick={() =>
            ask(
              t(
                'Which animals need attention without a vet visit?',
                'حيوانات بحاجة إلى اهتمام دون موعد',
              ),
            )
          }
        >
          <Stethoscope />
          <span>
            {t('No visit booked', 'لا يوجد موعد')}
            <small>
              {noVisit.length} {t('flagged animals', 'حيوانات للمتابعة')}
            </small>
          </span>
          <ArrowUpRight />
        </button>
        <button
          disabled={blocked}
          onClick={() => ask(t('Compare feed quotes by delivered cost', 'قارن عروض العلف'))}
        >
          <Wheat />
          <span>
            {t('Feed & supplies', 'الأعلاف واللوازم')}
            <small>
              {pending} {t('quotes to review', 'عروض للمراجعة')}
            </small>
          </span>
          <ArrowUpRight />
        </button>
      </section>
      <section className="radarPanel">
        <h3>{t('Plan ahead', 'التخطيط')}</h3>
        <button
          disabled={blocked}
          onClick={() => ask(t('What changed this week?', 'ماذا تغير هذا الأسبوع؟'))}
        >
          <ListChecks />
          <span>
            {t('Weekly review', 'ملخص الأسبوع')}
            <small>{t('Find animals without a follow-up', 'حيوانات دون متابعة')}</small>
          </span>
          <ArrowUpRight />
        </button>
        <button
          disabled={blocked}
          onClick={() =>
            ask(
              t(
                'What if feed prices rise 12% this month?',
                'ماذا لو ارتفع سعر العلف بنسبة ١٢٪ هذا الشهر؟',
              ),
            )
          }
        >
          <TrendingUp />
          <span>{t('What if feed goes up 12%?', 'ماذا لو ارتفع العلف بنسبة ١٢٪؟')}</span>
          <ArrowUpRight />
        </button>
        <button
          disabled={blocked}
          onClick={() => ask(t('Show my upcoming appointments', 'مواعيدي القادمة'))}
        >
          <CalendarDays />
          <span>{t('Upcoming visits', 'المواعيد القادمة')}</span>
          <ArrowUpRight />
        </button>
      </section>
    </div>
  )
}
function Weights({ subject: a, ar }: { subject: Row; ar: boolean }) {
  const t = translator(ar)
  const values = a.weights.map((x: Row) => x.kg)
  const lo = Math.min(...values),
    hi = Math.max(...values)
  const coord = values.map((n: number, i: number) => [
    6 + (i * 188) / Math.max(values.length - 1, 1),
    hi === lo ? 23 : 40 - ((n - lo) / (hi - lo)) * 32,
  ])
  return (
    <div className="weightEvidence">
      <div>
        <small>
          {t('Last weight', 'آخر وزن')} · {a.weights.at(-1).day}
        </small>
        <b>{values.at(-1)} kg</b>
        {a.delta != null && (
          <small>
            {a.delta > 0 ? '+' : ''}
            {a.delta} kg {t('since', 'منذ')} {a.weights.at(-2).day}
          </small>
        )}
      </div>
      {values.length > 1 && (
        <svg
          role="img"
          aria-label={t('Recorded weights in kg', 'الأوزان المسجلة') + ' ' + values.join(', ')}
          viewBox="0 0 200 48"
        >
          <path d="M6 42H194" stroke="var(--card-line)" />
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            points={coord.map((p: number[]) => p.join(',')).join(' ')}
          />
          {coord.map(([x, y]: number[], i: number) => (
            <circle key={i} cx={x} cy={y} r="3.5" fill="currentColor">
              <title>{a.weights[i].day + ' · ' + values[i] + ' kg'}</title>
            </circle>
          ))}
        </svg>
      )}
    </div>
  )
}
function Signal({ a, ar }: { a: Row; ar: boolean }) {
  const t = translator(ar),
    s = a.signal
  if (!s) return null
  const max = Math.max(1, ...s.days.map((r: Row) => r.count))
  return (
    <section className="signalStrip">
      <div className="spread">
        <b>
          {s.category} · {a.herd}
        </b>
        <small>
          {s.count} / {s.total} {t('animals', 'حيوان')}
        </small>
      </div>
      <div
        className="signalPlot"
        role="img"
        aria-label={
          t('Daily distinct animals, oldest first', 'عدد الحيوانات يومياً') +
          ' ' +
          s.days.map((x: Row) => x.count).join(', ')
        }
      >
        {s.days.map((x: Row, i: number) => (
          <div
            key={x.day}
            title={x.day + ' · ' + x.count}
            data-period={i >= 11 ? 'new' : i >= 8 ? 'old' : 'base'}
            style={{ height: Math.max(5, (x.count * 100) / max) + '%' }}
          />
        ))}
      </div>
      <div className="spread">
        <small>{t('13 days ago', 'قبل ١٣ يوماً')}</small>
        <small>{t('Today', 'اليوم')} · UTC</small>
      </div>
      <p>
        {t('Different animals in the last three days', 'حيوانات مختلفة خلال آخر ثلاثة أيام')}{' '}
        <b>{s.count}</b> · {t('previous three', 'الثلاثة السابقة')} <b>{s.previous}</b>
      </p>
      <details>
        <summary>
          {t('Read the matched observations', 'عرض الملاحظات المطابقة')} ({s.peers.length})
        </summary>
        {s.peers.map((p: Row) => (
          <A cls="sourceNote" key={p.id} href={'animals/' + p.id}>
            <b>
              {p.name} · {p.tag}
            </b>
            <small>{p.date}</small>
            <span>{p.description}</span>
          </A>
        ))}
        <small>
          {t(
            'Counts use one animal per window. Related notes do not establish a common cause.',
            'يُحسب كل حيوان مرة واحدة في الفترة. التشابه لا يثبت وجود سبب مشترك.',
          )}
        </small>
      </details>
    </section>
  )
}
export function Evidence({ r, ask, ar }: { r: Row; ask: Ask; ar: boolean }) {
  const { d, flash, busy } = useApp(),
    t = translator(ar),
    [copied, copy] = useState(false)
  const subjects: Row[] = r.subjects || [],
    single = subjects.length === 1 ? subjects[0] : null
  const group: Row[] = r.members || []
  const [included, include] = useState<string[]>(group.map((x) => x.id))
  const [due, schedule] = useState(farmDay(d.farm.zone, 1))
  const canGroup =
    (group.length > 1 || (!!r.coverage && group.length === 1)) && d.access !== 'Worker'
  async function copyCase() {
    try {
      await navigator.clipboard.writeText(subjects.map((a) => a.report).join('\n\n'))
      copy(true)
    } catch {
      flash(t('Open the summary and select the text to copy.', 'افتح الملخص وحدد النص لنسخه.'))
    }
  }
  return (
    <>
      {subjects.length > 0 && (
        <>
          <div className="subjectGrid" data-count={subjects.length}>
            {subjects.map((a) => (
              <article className="caseCard" key={a.id}>
                <A href={'animals/' + a.id} cls="caseName">
                  <Sprite n={a.species === 'Sheep' ? 4 : 3} size={40} />
                  <div>
                    <b>
                      {a.name} · {a.tag}
                    </b>
                    <small>
                      {a.herd} · {a.status}
                    </small>
                  </div>
                  <ArrowUpRight size={18} />
                </A>
                <div className="caseMetric">
                  <span>{t('Observations · 7 days', 'ملاحظات خلال ٧ أيام')}</span>
                  <b>
                    {a.recent}{' '}
                    <small>
                      {t('vs', 'مقابل')} {a.previous}
                    </small>
                  </b>
                </div>
                {!!a.weights.length && <Weights subject={a} ar={ar} />}
                {a.due[0] && (
                  <div className="caseMetric">
                    <span>{a.due[0].title}</span>
                    <b>{a.due[0].due}</b>
                  </div>
                )}
                {!single && (
                  <small>
                    {a.visit
                      ? a.visit.status + ' · ' + a.visit.start.slice(0, 10)
                      : t('No upcoming visit', 'لا يوجد موعد قادم')}
                  </small>
                )}
                {a.spending && (
                  <div className="caseMetric">
                    <span>
                      {t('Linked expenses · 30 days', 'المصروفات المرتبطة خلال ٣٠ يوماً')}
                    </span>
                    <b>{a.spending}</b>
                  </div>
                )}
                {single && <Signal a={a} ar={ar} />}
                <details>
                  <summary>
                    {t('Source records', 'السجلات الأصلية')} · {a.history.length}
                  </summary>
                  {a.history.map((h: Row) => (
                    <A href={'animals/' + a.id} cls="sourceNote" key={h.id}>
                      <b>
                        {h.kind} · {h.day}
                      </b>
                      <span>{h.description}</span>
                    </A>
                  ))}
                </details>
              </article>
            ))}
          </div>
          <div className="row decisionActions">
            {single && (
              <Btn
                disabled={busy}
                cls="secondary small"
                click={() =>
                  ask(
                    t(
                      'What did the vet say at the last consultation for ' + single.tag + '?',
                      'ماذا قال الطبيب في زيارة سابقة للحيوان ' + single.tag + '؟',
                    ),
                  )
                }
              >
                {t('Last vet notes', 'آخر ملاحظات الطبيب')}
              </Btn>
            )}
            {single && (
              <Btn
                disabled={busy}
                cls="secondary small"
                click={() =>
                  ask(
                    t(
                      'Show next follow-up for ' + single.tag,
                      'متابعة قادمة للحيوان ' + single.tag,
                    ),
                  )
                }
              >
                {t('Open follow-ups', 'المتابعات القادمة')}
              </Btn>
            )}
            {single && !r.vets && (
              <Btn
                cls="secondary small"
                disabled={busy}
                click={() =>
                  ask(
                    t(
                      'Find the earliest vet for ' + single.tag,
                      'ابحث عن طبيب للحيوان ' + single.tag,
                    ),
                  )
                }
              >
                <Stethoscope size={17} />
                {t('Find a vet', 'ابحث عن طبيب')}
              </Btn>
            )}
          </div>
          <details className="briefCopy">
            <summary>
              <FileText size={16} /> {t('Private farm summary', 'ملخص المزرعة الخاص')}
            </summary>
            <p>{subjects.map((x) => x.report).join('\n\n')}</p>
            <Btn cls="secondary small" click={copyCase}>
              {copied ? <Check size={16} /> : <ClipboardCopy size={16} />}
              {copied ? t('Copied', 'تم النسخ') : t('Copy summary', 'نسخ الملخص')}
            </Btn>
          </details>
        </>
      )}
      {r.coverage?.total > 0 && (
        <section className="caseCard">
          <div className="spread">
            <b>{t('Scheduled this week or overdue', 'لها متابعة قريبة أو متأخرة')}</b>
            <b>
              {r.coverage.total - r.coverage.pending} / {r.coverage.total}
            </b>
          </div>
          <progress
            style={{ width: '100%', accentColor: 'var(--green)' }}
            max={r.coverage.total}
            value={r.coverage.total - r.coverage.pending}
            aria-label={t('Open follow-ups', 'المتابعات المفتوحة')}
          />
          {r.coverage.categories.length > 0 && (
            <>
              <small>
                {t(
                  'Animals per category · previous 7 days → latest 7 days',
                  'حيوانات لكل فئة · ٧ أيام سابقة ← ٧ أيام أخيرة',
                )}
              </small>
              {r.coverage.categories.map((x: Row) => (
                <div key={x.label} className="caseMetric">
                  <span>{x.label}</span>
                  <b dir="ltr">
                    {x.previous} → {x.current}
                  </b>
                </div>
              ))}
            </>
          )}
          <small>
            {t(
              'Each animal counts once per category. A scheduled task or visit does not establish recovery.',
              'يُحسب الحيوان مرة واحدة لكل فئة. تحديد موعد لا يعني التعافي.',
            )}
          </small>
        </section>
      )}
      {canGroup && !r.coverage && (
        <button
          className="plain"
          disabled={busy}
          onClick={() =>
            ask(t('Which of them still need follow-up?', 'من في المجموعة يحتاج إلى متابعة؟'))
          }
        >
          {t('Who still needs a follow-up?', 'من يحتاج إلى متابعة؟')} ↗
        </button>
      )}
      {canGroup && (
        <details className="groupSchedule">
          <summary>
            <ListChecks size={17} />
            {t('Plan group reminders', 'تخطيط تذكيرات المجموعة')} · {included.length}/{group.length}
          </summary>
          <div className="row">
            {group.map((x) => (
              <label key={x.id}>
                <input
                  type="checkbox"
                  checked={included.includes(x.id)}
                  onChange={(e) =>
                    include(
                      e.target.checked ? [...included, x.id] : included.filter((y) => y !== x.id),
                    )
                  }
                />
                {x.name} · {x.tag}
              </label>
            ))}
          </div>
          <div className="row">
            <label>
              {t('Due date', 'تاريخ المتابعة')}
              <input
                type="date"
                min={farmDay(d.farm.zone)}
                value={due}
                onChange={(e) => schedule(e.target.value)}
              />
            </label>
            <Btn
              cls="primary small"
              disabled={busy || !included.length || !due || due < farmDay(d.farm.zone)}
              click={() =>
                ask(t('Remind me to check them on ', 'ذكرني بتفقد المجموعة في ') + due, included)
              }
            >
              {t('Review group reminders', 'تذكيرات المجموعة')}
            </Btn>
          </div>
        </details>
      )}
      {r.scenario?.lines.map((l: Row) => (
        <section className="caseCard" key={l.currency}>
          <b>
            {l.count} {t('feed entries', 'قيود علف')} · {l.currency}
          </b>
          {[
            [t('Prior period', 'الفترة السابقة'), l.prior],
            [t('Recorded', 'مسجل'), l.base],
            [String(r.scenario.rate) + '%', l.scenario],
          ].map(([label, value], i) => (
            <div className="projection" key={i}>
              <span>{label}</span>
              <div>
                <i
                  style={{
                    width: (Number(value) / Math.max(l.base, l.scenario, l.prior, 1)) * 100 + '%',
                  }}
                />
              </div>
              <b>{money(Number(value), l.currency)}</b>
            </div>
          ))}
        </section>
      ))}
      {r.scenario && (
        <div className="row">
          {[5, 10, 20].map((p) => (
            <Btn
              key={p}
              cls="secondary small"
              disabled={busy}
              click={() =>
                ask(
                  t('What if feed prices rise ' + p + '%', 'ماذا لو ارتفع سعر العلف ' + p + '%') +
                    (r.scenario.period === 30 ? t(' this month', ' هذا الشهر') : '') +
                    (r.animal ? ' ' + d.animals.find((a: Row) => a.id === r.animal)?.tag : ''),
                )
              }
            >
              +{p}%
            </Btn>
          ))}
        </div>
      )}
    </>
  )
}
