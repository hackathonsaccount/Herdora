'use client'
import { Quick13, Choice13 } from './v13'
import { CommandBar, AdvancedResult } from './advanced'
import { FieldHeader, Radar, Evidence } from './evidence'
import { Connections } from './bridge'
import { useEffect, useState, useRef } from 'react'
import { Sunrise, Mic, Volume2, Globe2, Check, Plus, NotebookPen } from 'lucide-react'
import { A, Btn, Empty, Field, Form, Heading, Panel, Sprite, Tag, useApp } from './ui'
import { dueRecords, type Row, dateLabel } from '../lib/common'
import { farmDay, currencies, categoriesCash, money, totals } from '../lib/farm'

function Confirm({ result, after }: { result: Row; after?: (ok: boolean) => void }) {
  const { busy, run } = useApp()
  const ar = result.lang === 'ar'
  const [failed, fail] = useState(false)
  async function decide(ok: boolean) {
    const r = await run(
      ok ? 'confirmOne' : 'cancelOne',
      { id: result.draft, confirm: ok },
      undefined,
      ok
        ? result.external
          ? 'Request sent'
          : ar
            ? 'تم الحفظ'
            : 'Saved to your farm'
        : 'Preview discarded',
    )
    if (r) after?.(ok)
    else fail(true)
  }
  return (
    <div className="row">
      <Btn disabled={busy} click={() => decide(true)}>
        <Check size={17} />
        {result.external
          ? ar
            ? 'تأكيد وإرسال'
            : 'Confirm and send request'
          : ar
            ? 'تأكيد الحفظ'
            : 'Confirm and save'}
      </Btn>
      <Btn cls="secondary" disabled={busy} click={() => decide(false)}>
        {ar ? 'إلغاء' : 'Discard'}
      </Btn>
      {failed && after && (
        <button className="plain" disabled={busy} onClick={() => after(false)}>
          {ar ? 'العودة إلى السؤال' : 'Return to question'}
        </button>
      )}
    </div>
  )
}
function Editor({ cash = false }: { cash?: boolean }) {
  const { d, run, open, params } = useApp()
  const day = farmDay(d.farm.zone)
  return (
    <>
      <h2>{cash ? 'Add a cashbook entry' : 'New reminder'}</h2>
      <Form
        button="Review details"
        submit={async (p: Row) => {
          const r = await run('planAction', {
            ...p,
            intent: cash ? 'record_expense' : 'create_reminder',
          })
          if (r)
            open(
              <>
                <h2>{r.draft ? 'Review before saving' : 'Check details'}</h2>
                <p>{r.answer}</p>
                {r.draft ? (
                  <Confirm result={r} />
                ) : (
                  <Btn click={() => open(<Editor cash={cash} />)}>Edit details</Btn>
                )}
              </>,
            )
        }}
      >
        {cash ? (
          <>
            <Field
              name="animal"
              label="Link to animal (optional)"
              optional
              value={params.get('animal') || ''}
              options={[
                ['', 'Whole farm'],
                ...d.animals.map((a: Row) => [a.id, a.name + ' · ' + a.tag]),
              ]}
            />
            <Field name="direction" label="Type" options={['Expense', 'Income']} />
            <Field name="category" label="Category" options={categoriesCash} />
            <Field
              name="amount"
              label="Amount"
              type="number"
              min="0.01"
              step="0.01"
              max="9999999.99"
            />
            <Field name="currency" label="Currency" options={currencies} value={d.farm.currency} />
            <Field name="day" type="date" label="Transaction date" max={day} value={day} />
            <Field name="memo" label="Description" wide maxLength={300} />
          </>
        ) : (
          <>
            <Field name="title" label="What do you need to do?" wide maxLength={200} />
            <Field
              name="due"
              type="date"
              label="Due date"
              min={day}
              value={farmDay(d.farm.zone, 1)}
            />
            <Field
              name="animal"
              label="Animal (optional)"
              optional
              options={[
                ['', 'Whole farm'],
                ...d.animals.map((a: Row) => [a.id, a.name + ' · ' + a.tag]),
              ]}
            />
          </>
        )}
      </Form>
    </>
  )
}
export function Tasks() {
  const { d, open, run, busy } = useApp()
  const care = dueRecords(d.records),
    day = farmDay(d.farm.zone)
  return (
    <>
      <Heading title="Reminders" desc={d.farm.zone}>
        {d.access !== 'Worker' && (
          <Btn click={() => open(<Editor />)}>
            <Plus size={18} />
            Add reminder
          </Btn>
        )}
      </Heading>
      <div className="two">
        <Panel title="Farm tasks">
          {d.tasks.map((t: Row) => (
            <div className="listrow" key={t.id}>
              <div className="grow">
                <b>{t.title}</b>
                <small>
                  {t.animalName || 'Whole farm'} · {dateLabel(t.due)}
                  {!t.done && t.due < day ? ' · Overdue' : ''}
                </small>
              </div>
              {t.done ? (
                <Tag>Done</Tag>
              ) : (
                <Btn
                  disabled={busy}
                  cls="secondary small"
                  click={() => run('finishTask', { id: t.id }, undefined, 'Reminder completed')}
                >
                  Mark done
                </Btn>
              )}
            </div>
          ))}
          {!d.tasks.length && <Empty>No farm tasks yet.</Empty>}
        </Panel>
        <Panel title="Care dates">
          {care.map((r) => (
            <A href={'animals/' + r.animal} key={r.id} cls="listrow">
              <span className="grow">
                <b>
                  {r.animalName} · {r.kind}
                </b>
                <small>{r.description}</small>
              </span>
              <Tag>{dateLabel(r.due)}</Tag>
            </A>
          ))}
          {!care.length && <Empty>No upcoming care dates.</Empty>}
        </Panel>
      </div>
    </>
  )
}
export function Cashbook() {
  const { d, open, params } = useApp()
  const selected = d.animals.find((a: Row) => a.id === params.get('animal'))
  const [month, set] = useState(farmDay(d.farm.zone).slice(0, 7))
  const entries: Row[] = d.cash.filter(
    (r: Row) => r.day.startsWith(month) && (!selected || r.animal === selected.id),
  )
  const last = month ? new Date(Date.parse(month + '-01') - 86400000).toISOString().slice(0, 7) : ''
  return (
    <>
      <Heading
        title="Cashbook"
        desc={
          selected ? selected.name + ' · ' + selected.tag : 'Farm income and expenses by currency'
        }
      >
        <Btn click={() => open(<Editor cash />)}>
          <Plus size={18} />
          Add entry
        </Btn>
      </Heading>
      {selected && <A href="cashbook">View whole farm</A>}
      <Panel
        title="Monthly totals"
        action={
          <input
            type="month"
            aria-label="Month"
            value={month}
            onChange={(e) => set(e.target.value)}
          />
        }
      >
        {['Income', 'Expense', 'Feed'].map((t) => {
          const match = (r: Row) =>
            t === 'Feed' ? r.direction === 'Expense' && r.category === t : r.direction === t
          return (
            <div className="detail" key={t}>
              <div>
                {t === 'Feed' ? 'Of which feed' : t}
                {last && (
                  <small>
                    Previous month ·{' '}
                    {totals(
                      d.cash.filter(
                        (r: Row) =>
                          r.day.startsWith(last) &&
                          (!selected || r.animal === selected.id) &&
                          match(r),
                      ),
                    )}
                  </small>
                )}
              </div>
              <b>{totals(entries.filter(match))}</b>
            </div>
          )
        })}
      </Panel>
      <Panel title="Entries">
        {entries.map((r) => (
          <div className="listrow" key={r.id}>
            <div className="grow">
              <b>{r.memo}</b>
              <small>
                {r.day} · {r.direction} · {r.category}
              </small>
            </div>
            <strong>{money(r.amount, r.currency)}</strong>
          </div>
        ))}
        {!entries.length && <Empty>No entries for this period.</Empty>}
      </Panel>
    </>
  )
}
export function One({ home = false }: { home?: boolean }) {
  const { d, m, run, busy, flash, params } = useApp()
  const [ar, setAr] = useState(false),
    [query, set] = useState(()=>params.get('topic')==='cost'?'How can I reduce my feed spending?':sessionStorage.getItem('one11prompt:'+d.farm?.owner)||''),
    [started, tick] = useState(false),
    [retry, again] = useState(''),
    [log, update] = useState<Row[]>([]),
    [cloud, opt] = useState(false),
    [voice, setVoice] = useState(false),
    [speaks, tts] = useState(false),
    [listening, listen] = useState(false)
  const [advanced,expand]=useState(false)
  const [elapsed, setElapsed] = useState(0)
  const resultRef = useRef<HTMLDivElement>(null)
  const caseStarted = useRef(false)
  const [localeReady, ready] = useState(false)
  const mic = useRef<any>(null),
    lang = ar ? 'ar' : 'en'
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const sample = d.animals.some((a: Row) => a.name === 'Bella')
  const selected = d.animals.find((a: Row) => a.id === params.get('animal'))
  const target = selected?.tag || (sample ? t('Bella', 'بيلا') : d.animals[0]?.name)
  const visit = t(
    'Show ' + target + "'s history and help me request a vet appointment.",
    'سجل ' + target + ' وموعد طبيب',
  )
  const feed = t(
    'Find cattle feed suppliers and compare their quotations.',
    'ابحث عن مورد علف وقارن عروض الأسعار',
  )
  const previous = d.thread || []
  const examples = [
    t('Show me all my animals.', 'اعرض حيواناتي'),
    ...(target
      ? [
          t('How is ' + target + ' doing?', 'كيف حال ' + target + '؟'),
          t(
            'Record that ' + target + " hasn't been eating properly.",
            'سجل أن ' + target + ' لا تأكل جيداً',
          ),
        ]
      : []),
    ...(target ? [visit] : []),
    feed,
    ...(!home ? [t('Feed spending this month', 'مصاريف العلف هذا الشهر')] : []),
  ]
  const short = [
    t('My herd', 'قطيعي'),
    ...(target
      ? [
          t('Check ' + target, 'حال ' + target),
          t('Log a change', 'سجّل ملاحظة'),
          t('History & vet', 'السجل والطبيب'),
        ]
      : []),
    t('Feed quotes', 'عروض العلف'),
    t('Feed costs', 'تكاليف العلف'),
  ]
  useEffect(() => {
    setAr(localStorage.getItem('herdora.locale') === 'ar')
    ready(true)
    setVoice(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition))
    tts(!!window.speechSynthesis)
    return () => {
      mic.current?.abort()
      window.speechSynthesis?.cancel()
    }
  }, [])
  function dictation() {
    if (listening) {
      mic.current?.stop()
      return
    }
    try {
      const w = window as any,
        r = new (w.SpeechRecognition || w.webkitSpeechRecognition)()
      mic.current = r
      r.lang = ar ? 'ar-AE' : 'en-US'
      r.onresult = (e: any) => set(e.results[0][0].transcript.slice(0, 400))
      r.onerror = () =>
        flash(t('Voice unavailable. Type your request instead.', 'تعذر التسجيل. اكتب الطلب.'))
      r.onend = () => listen(false)
      r.start()
      listen(true)
    } catch {
      flash('Voice input is unavailable. Type your question.')
    }
  }
  const accessible = (link: string) =>
    link &&
    (d.access !== 'Manager' ||
      !['market', 'intelligence', 'veterinarians', 'appointments'].includes(link.split('?')[0]))
  const current = log[0]
  const simple=!home&&d.whole?.owner&&!advanced
  useEffect(() => {
    if (!current) return
    const node = resultRef.current
    if (node) {
      const pos = node.getBoundingClientRect()
      if (pos.top < 72 || pos.top > window.innerHeight * 0.63)
        node.scrollIntoView({ block: 'start' })
    }
    const timer = setTimeout(() => update([]), 1800000)
    return () => clearTimeout(timer)
  }, [current])
  async function runCase() {
    if (busy || current?.draft || !m.scope) return
    const start = performance.now()
    if (!d.listings.some((l: Row) => l.supplier === 'hay-' + m.id)) {
      if (!(await run('demoOffers', {}))) return
    }
    const ok = await ask(
      t(
        'Investigate Bella, check who else showed the same pattern, find the earliest vet and compare feed quotes.',
        'حلل حالة بيلا وابحث عن طبيب وقارن عروض العلف',
      ),
    )
    if (ok) setElapsed(performance.now() - start)
  }
  useEffect(() => {
    const mode = params.get('mode')
    if (
      localeReady &&
      !busy &&
      !caseStarted.current &&
      !home &&
      !selected &&
      ['round', 'supply', 'twin', 'forecast', 'risks', 'review','water13'].includes(mode || '')
    ) {
      caseStarted.current = true
      const by = params.get('by') || ''
      ask(
        mode==='water13'?t('Compare water plans for a heatwave','قارن خطط المياه في موجة حر'):mode === 'risks'
          ? t('Which resources run out first?', 'مخاطر المخزون')
          : mode === 'review'
            ? t('Who needs attention first?', 'ملخص الحالة ' + (d.animals[0]?.tag || ''))
            : mode === 'round'
              ? t('Plan my day', 'خطة اليوم')
              : mode === 'twin'
                ? t('Run my digital twin', 'المخزون')
                : mode === 'forecast'
                  ? t('Show the herd forecast', 'توقعات القطيع')
                  : /^\d{4}-\d{2}-\d{2}$/.test(by)
                    ? t('Compare feed quotes by ', 'قارن عروض العلف بحلول ') + by
                    : feed,
      )
      return
    }
    if (
      localeReady &&
      !busy &&
      !caseStarted.current &&
      m.scope &&
      !home &&
      !selected &&
      params.get('demo') === 'case'
    ) {
      caseStarted.current = true
      runCase()
    }
  }, [localeReady, busy, m.scope])
  async function ask(s: string, members?: string[]) {
    if (!s.trim() || busy || current?.draft) return
    if (
      !home &&
      m.scope &&
      /^(?:plan my day|خطة اليوم|compare feed quotes by|قارن عروض العلف بحلول)/i.test(s) &&
      !d.listings.some((l: Row) => l.supplier === 'hay-' + m.id)
    ) {
      if (!(await run('demoOffers', {}))) return
    }
    again('')
    const context =
      !current && selected && /\b(he|she|his|her|it|its|him)\b/i.test(s) ? selected.id : undefined
    const r = await run('one', { query: s, cloud, lang, context, turn: current?.turn, members })
    if (!r) {
      set(s)
      again(s)
      return
    }
    if (r) {
      update([{ ...r, query: s, lang }, ...log.filter((x) => x.query !== s)].slice(0, 8))
      set('')
      return true
    }
  }
  useEffect(() => {
    if (selected && !home && !started && !busy) {
      tick(true)
      const flow = params.get('flow')
      ask(
        flow === 'feed'
          ? feed + ' For ' + selected.tag
          : flow === 'visit'
            ? visit
            : 'How is ' + selected.tag + ' doing?',
      )
    }
  }, [selected?.id, busy, started])
  const titles: Row = {
    one: t('HERDORA One', 'هيردورا'),
    twin: t('Farm Digital Twin', 'التوأم الرقمي'),
    forecast: t('Herd forecast', 'توقعات القطيع'),
    herd: t('My herd', 'القطيع'),
    cashbook: t('Cashbook', 'الحسابات'),
    veterinarians: t('Find a vet', 'ابحث عن طبيب'),
    market: t('Open market', 'السوق'),
    appointments: t('Appointments', 'المواعيد'),
    tasks: t('Reminders', 'التذكيرات'),
    animals: t('Animal profile', 'ملف الحيوان'),
  }
  useEffect(()=>{sessionStorage.removeItem('one11prompt:'+d.farm?.owner)},[])
  const link = (r: Row) => titles[r.link?.split(/[/?]/)[0]]
  return (
    <div className={home ? 'homeOne' : 'oneDesk'} lang={lang} dir={ar ? 'rtl' : 'ltr'}>
      {!home && (
        <>
          <FieldHeader ar={ar} />
          {d.whole?.owner&&!current?.draft&&<Quick13 ar={ar} ask={ask} more={advanced} toggle={()=>expand(!advanced)}/>}
          {!simple&&<CommandBar ar={ar} ask={ask} blocked={busy || !!current?.draft} />}
          {!simple&&d.v11&&!ar&&<div className="h11"><div className="nrow">{[...(d.whole?.owner?['Check forecast accuracy']:[]),'Plan for my area','How can I reduce feed costs?','Show production changes','Prepare for summer'].map(x=><button className="nchip" key={x} onClick={()=>set(x)}>{x}</button>)}</div></div>}
        </>
      )}
      <div className={home ? 'homeBody' : 'deskBody'}>
        <section className="oneBox">
          <div className="spread">
            <div className="row">
              {home && <Sprite n={3} size={50} />}
              <div>
                {home && <small className="oneBrand">HERDORA ONE</small>}
                <h2>{t('Ask about your farm', 'اسأل عن مزرعتك')}</h2>
              </div>
            </div>
            <div className="row">
              {!current?.draft && (
                <button
                  className="roundsBtn"
                  onClick={() => ask(t('What needs my attention today?', 'ملخص اليوم'))}
                  disabled={busy}
                >
                  <Sunrise size={18} />
                  {t('Daily brief', 'ملخص اليوم')}
                </button>
              )}
              <button
                className="plain row"
                onClick={() => {
                  localStorage.setItem('herdora.locale', ar ? 'en' : 'ar')
                  setAr(!ar)
                }}
              >
                <Globe2 size={16} />
                {ar ? 'English' : 'العربية'}
              </button>
            </div>
          </div>
          <form
            className="oneAsk"
            onSubmit={(e) => {
              e.preventDefault()
              ask(query)
            }}
          >
            <input
              dir="auto"
              aria-label={t('Ask HERDORA One', 'اسأل هيردورا')}
              value={query}
              maxLength={400}
              disabled={!!current?.draft}
              onChange={(e) => {
                again('')
                set(e.target.value)
              }}
              placeholder={
                target
                  ? t('What changed for ' + target + '?', 'ماذا تغير لدى ' + target + '؟')
                  : examples[0]
              }
            />
            {voice && (
              <button
                className="icon"
                type="button"
                title={t('Dictate with your browser', 'تحدث')}
                aria-label={listening ? 'Stop microphone' : 'Dictate request'}
                onClick={dictation}
                disabled={!!current?.draft}
              >
                <Mic color={listening ? '#d55237' : undefined} />
              </button>
            )}
            <button className="btn primary" disabled={!!current?.draft || busy || !query.trim()}>
              {busy ? '…' : t('Ask', 'اسأل')}
            </button>
          </form>
          {retry && !busy && (
            <div className="spread">
              <span role="alert">
                {t('Request failed. Your text is still here.', 'تعذّر الطلب. النص محفوظ هنا.')}
              </span>
              <Btn cls="secondary small" click={() => ask(retry)}>
                {t('Retry', 'إعادة المحاولة')}
              </Btn>
            </div>
          )}
          {listening && <span role="status">Listening… Press the microphone to stop.</span>}
          {busy && (
            <small role="status">
              {current?.draft
                ? t('Updating your farm…', 'جارٍ التحديث')
                : t('Checking farm records…', 'جارٍ مراجعة السجلات')}
            </small>
          )}
          {!home && m.scope && !current && (
            <button className="mobileCase" disabled={busy} onClick={runCase}>
              {t('Run Bella’s case with sample quotes', 'تجربة حالة بيلا مع عروض تجريبية')} ↗
            </button>
          )}
          {!simple && !current && !home && (
            <div className="v9ask">
              <span>ONE / V14</span>
              <button
                disabled={busy}
                onClick={() =>
                  ask(
                    t(
                      target
                        ? 'Case review for ' +
                            (selected?.tag || (sample ? 'COW-001' : d.animals[0]?.tag))
                        : 'Who needs attention first?',
                      'ملخص الحالة ' + (selected?.tag || d.animals[0]?.tag || ''),
                    ),
                  )
                }
              >
                {t('Review a case', 'ملخص الحالة')}
              </button>
              <button
                disabled={busy}
                onClick={() => ask(t('Which resources run out first?', 'مخاطر المخزون'))}
              >
                {t('Check supplies', 'توقع المخزون')}
              </button>
            </div>
          )}
          {!simple && !current?.draft && (
            <div className="oneChips" data-active={!!current}>
              {examples.map((s, i) => (
                <button key={s} disabled={busy} onClick={() => ask(s)} title={s}>
                  <span>{!home ? short[i] : s}</span>
                  <span>{short[i]}</span>
                </button>
              ))}
            </div>
          )}
          {!simple && !home && d.whole && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBlock: 10 }}>
              {[
                ['Which fields need attention?', 'أي الحقول تحتاج اهتماماً؟'],
                ['What if water demand rises 20%?', 'ماذا لو زاد استهلاك المياه 20%؟'],
                ['Prepare tomorrow’s operational plan', 'خطة الغد'],
              ].map((pair) => (
                <button
                  className="btn outline"
                  key={pair[0]}
                  disabled={busy}
                  onClick={() => ask(pair[ar ? 1 : 0])}
                >
                  {pair[ar ? 1 : 0]}
                </button>
              ))}
            </div>
          )}
          {d.provider && (
            <label className="cloudOpt">
              <input type="checkbox" checked={cloud} onChange={(e) => opt(e.target.checked)} />
              {t(
                'Use ' +
                  d.provider.name +
                  ' for planning. Shares the masked question and prior topic or scenario totals, supply options, goal, regional guidance and risk types. Omit private details.',
                'استخدم ' +
                  d.provider.name +
                  ' للتخطيط. يُرسل السؤال بعد الإخفاء والموضوع السابق أو التقديرات وأنواع المخاطر. تجنّب التفاصيل الخاصة.',
              )}
            </label>
          )}
          <div ref={resultRef} className="oneAnswer" role="status" aria-live="polite">
            {current && (
              <div className="oneResult" key={'response-'+(current.turn||current.query)}>
                <div className="spread">
                  <small dir="auto">{current.query}</small>
                  <Tag>{current.source}</Tag>
                  {!current.draft && (
                    <button
                      className="plain"
                      disabled={busy}
                      onClick={() => {
                        update([])
                        set('')
                        again('')
                        window.speechSynthesis?.cancel()
                      }}
                    >
                      {t('Show shortcuts', 'عرض الاختصارات')}
                    </button>
                  )}
                </div>
                {current.draft && <strong>{t('Review before saving', 'راجع قبل الحفظ')}</strong>}
                <p dir="auto" style={{whiteSpace:"pre-line"}}>{current.answer}</p>
                {current.decision&&<Choice13 key={'water13-'+current.turn} current={current} ask={ask} ar={ar}/>}

                {current.steps?.length > 0 && (
                  <ol className="reasonSteps">
                    {current.steps.map((step: string) => (
                      <li key={step}>
                        <Check size={14} />
                        {step}
                      </li>
                    ))}
                  </ol>
                )}
                {current.sourceNote && (
                  <blockquote className="v9source">
                    <b>{t('Source observation', 'الملاحظة الأصلية')}</b>
                    <span>{current.sourceNote}</span>
                  </blockquote>
                )}
                {current.signal && (
                  <div className="v9source">
                    <b>{t('Weekly reports · oldest first', 'البلاغات الأسبوعية')}</b>
                    <div className="v9hist">
                      {current.signal.counts.map((v: number | null, i: number) => (
                        <span key={i} title={v == null ? 'No reports' : String(v)}>
                          <i
                            style={{
                              height:
                                (v == null
                                  ? 1
                                  : 4 + (44 * v) / Math.max(1, ...current.signal.counts)) + 'px',
                            }}
                          />
                          {v ?? '–'}
                        </span>
                      ))}
                    </div>
                    {current.signal.checks > 0 && (
                      <span>
                        {t('Next reporting estimate', 'تقدير التقارير القادمة')} ·{' '}
                        {current.signal.estimate} · {t('Last-count baseline error', 'خطأ الأساس')}{' '}
                        {current.signal.previousError}
                      </span>
                    )}
                    <small>
                      {current.signal.checks
                        ? t(
                            'Average forecast error across ' +
                              current.signal.checks +
                              ' historical checks: ' +
                              current.signal.error +
                              ' animals.',
                            'متوسط خطأ التوقع ' + current.signal.error,
                          )
                        : t('A dash means no reports.', 'الشرطة تعني عدم وجود تقارير.')}
                    </small>
                  </div>
                )}
                {current.variant && (
                  <div className="row">
                    {[
                      ['All deliveries 10 days late', 'كل الموارد مع تأخر 10 أيام'],
                      ['What if usage rises 20%?', 'ماذا لو ارتفع الاستهلاك 20%'],
                      ['Reset to baseline', 'كل الموارد حسب الأساس'],
                    ].map(([en, arab]) => (
                      <Btn
                        key={en}
                        disabled={busy}
                        cls="small secondary"
                        click={() => ask(t(en, arab))}
                      >
                        {t(en, arab)}
                      </Btn>
                    ))}
                  </div>
                )}
                <AdvancedResult r={current} ar={ar} ask={ask} />
                <Evidence key={'evidence-'+(current.turn || current.query)} r={current} ask={ask} ar={ar} />
                {!current.subjects?.length &&
                  current.items?.map((r: Row, i: number) => {
                    const row = (
                      <>
                        <b>{r.label}</b>
                        <span dir="auto">{r.detail}</span>
                        {r.tag && (
                          <button
                            className="plain"
                            onClick={() => ask(current.query + ' ' + r.tag)}
                          >
                            Use {r.tag}
                          </button>
                        )}
                      </>
                    )
                    return accessible(r.link) ? (
                      <A key={i} href={r.link} cls="oneItem">
                        {row}
                      </A>
                    ) : (
                      <div key={i} className="oneItem">
                        {row}
                      </div>
                    )
                  })}
                <Connections
                  key={current.query}
                  r={current}
                  ask={ask}
                  show={(r) => update([r, ...log].slice(0, 8))}
                />
                {current.draft ? (
                  <Confirm
                    result={current}
                    after={(ok) => {
                      if (ok)
                        update([
                          {
                            ...current,
                            draft: null,
                            saved: true,
                            answer:
                              (current.external
                                ? t('Request sent', 'تم إرسال الطلب')
                                : t('Saved', 'تم الحفظ')) +
                              ' · ' +
                              current.answer
                                .replace(/^Review (\d+ reminders?)/, '$1')
                                .replace(/^راجع (\d+ تذكيرات)/, '$1'),
                          },
                          ...log.slice(1),
                        ])
                      else {
                        set(current.query)
                        update(
                          log
                            .slice(1)
                            .map((x, i) =>
                              !i && current.intent === 'group_reminders'
                                ? { ...x, turn: current.turn }
                                : x,
                            ),
                        )
                      }
                    }}
                  />
                ) : (
                  <div className="row">
                    {accessible(current.link) && (
                      <A cls="btn secondary small" href={current.link}>
                        {link(current)}
                      </A>
                    )}
                    {current.saved && current.intent === 'group_reminders' && (
                      <Btn
                        cls="secondary small"
                        disabled={busy}
                        click={() =>
                          ask(
                            t(
                              'Which of them still need follow-up?',
                              'من في المجموعة يحتاج إلى متابعة؟',
                            ),
                          )
                        }
                      >
                        {t('Check remaining gaps', 'راجع المتابعات المتبقية')}
                      </Btn>
                    )}
                    {current.saved && current.intent === 'create_observation' && (
                      <Btn
                        cls="secondary small"
                        click={() =>
                          ask(
                            t(
                              'Show its history and help me request a vet appointment.',
                              'اعرض سجلها وموعد طبيب',
                            ),
                          )
                        }
                      >
                        {t('Check available visits', 'عرض المواعيد')}
                      </Btn>
                    )}
                    {d.access !== 'Manager' &&
                      current.link?.startsWith('animals/') &&
                      !current.vets &&
                      !current.saved && (
                        <A cls="plain" href="veterinarians">
                          {titles.veterinarians}
                        </A>
                      )}
                    {speaks && (
                      <button
                        className="icon"
                        aria-label="Read response aloud"
                        onClick={() => {
                          const sp = window.speechSynthesis
                          if (sp.speaking) {
                            sp.cancel()
                            return
                          }
                          const msg = new SpeechSynthesisUtterance(
                            [
                              current.answer,
                              ...(current.items || []).map((i: Row) => i.label + ' ' + i.detail),
                            ].join('. '),
                          )
                          msg.lang = current.lang
                          sp.speak(msg)
                        }}
                      >
                        <Volume2 size={19} />
                      </button>
                    )}
                    <button
                      className="plain"
                      onClick={() => {
                        run('clearOne', {}).then((r) => {
                          if (r) update([])
                        })
                        window.speechSynthesis?.cancel()
                      }}
                    >
                      {t('Clear history', 'مسح المحادثة')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          {!log.length && previous.length > 0 && (
            <details>
              <summary>
                {t('Recent questions', 'الطلبات السابقة')} · {previous.length}
              </summary>
              {previous.map((x: Row) => (
                <p key={x.id}>
                  {x.question}
                  <br />
                  {x.answer}
                </p>
              ))}
              <button className="plain" onClick={() => run('clearOne', {})}>
                {t('Clear history', 'مسح المحادثة')}
              </button>
            </details>
          )}
          {log.length > 1 && (
            <details>
              <summary>
                {t('Earlier on this page', 'الطلبات السابقة')} ({log.length - 1})
              </summary>
              {log.slice(1).map((r, i) => (
                <p key={i}>
                  {r.query}
                  <br />
                  {r.answer}
                </p>
              ))}
            </details>
          )}
          {!home && (
            <small>
              {t(
                'One keeps eight recent turns for 30 minutes. Use One memory to manage saved preferences. Saved records stay. Voice features may use your browser’s speech service. For urgent care, contact a qualified vet immediately.',
                'يتم تذكر آخر ثمانية طلبات لمدة ٣٠ دقيقة وتبقى السجلات المحفوظة. قد يستخدم الصوت خدمة المتصفح. اتصل بطبيب بيطري فوراً في الحالات العاجلة.',
              )}
            </small>
          )}
        </section>
        {!home && (
          <Radar
            ar={ar}
            ask={ask}
            blocked={!!current?.draft || busy}
            runCase={runCase}
            elapsed={elapsed}
          />
        )}
      </div>
    </div>
  )
}
export function OnePage() {
  const { d } = useApp()
  return (
    <>
      <One />
      <div className="oneLinks">
        <A href="tasks">Reminders</A>
        <A href="cashbook">Cashbook</A>
        {d.access !== 'Manager' && (
          <>
            <A href="market">Supply market</A>
            <A href="assistant">
              <NotebookPen size={18} /> Guided intake
            </A>
          </>
        )}
      </div>
    </>
  )
}
