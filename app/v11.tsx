import { unitComparison } from '../lib/learning'
import { useState, useEffect, useRef } from 'react'
import { A, icons, titles, useApp, Sprite } from './ui'
import {
  ArrowUpRight,
  ArrowRight,
  MapPinned,
  Sparkles,
  Search,
  Plus,
  ClipboardList,
  Sun,
  Menu,
  Check,
  Printer,
  ChartColumn,
  Mic,
  ChevronDown,
} from 'lucide-react'
import {
  declines,
  events,
  profit,
  modelMoney,
  selected,
  areas,
  type Decision,
  type Profile,
} from '../lib/insights'
import { fmt, type Snapshot } from '../lib/whole'
import type { Row } from '../lib/common'
const url = (k: string) => '/farmer/' + k
const pages = ['dashboard', 'herd', 'atlas', 'one', 'profit']
const nav = ['Home', 'Herd', 'Atlas', 'Copilot', 'Business']
function snapshot(d: Row): Snapshot {
  return {
    ...d.whole,
    animals: d.animals,
    tasks: d.tasks,
    cash: d.cash,
    currency: d.farm.currency,
    resources: d.resources.rows,
    demo: !!d.me?.scope,
  }
}
export function Dock({ more }: { more: () => void }) {
  const { page } = useApp()
  return (
    <nav aria-label="Farm shortcuts" className="ndock">
      {pages.map((k, i) => {
        const Icon = icons[k]
        return (
          <A key={k} cls={page === k ? 'isnow' : ''} href={url(k)}>
            <Icon size={20} />
            {nav[i]}
          </A>
        )
      })}
      <button onClick={more}>
        <Menu size={20} />
        More
      </button>
    </nav>
  )
}
function Find({ quick = false }: { quick?: boolean }) {
  const { d, go } = useApp(),
    [q, set] = useState('')
  const links = quick
    ? [
        ['Record a farm event', 'production'],
        ['Register animals', 'herd'],
        ['Enter income or expenses', 'cashbook'],
        ['Schedule a reminder', 'tasks'],
        ['Map a resource', 'atlas'],
        ['Request a visit', 'veterinarians'],
        ['Describe a task', 'one'],
      ]
    : [
        ...[
          ...pages,
          'production',
          'appointments',
          'tasks',
          'vaccinations',
          'livestock',
          'twin',
          'market',
          'cashbook',
          'intelligence',
          'forecast',
          'health-records',
          'farms',
          'settings',
        ].map((x) => [titles[x], x]),
        ...d.animals.map((x: Row) => [x.tag + ' · ' + x.name + ' · ' + x.herd, 'animals/' + x.id]),
        ...d.whole.items.map((x: Row) => [x.name + ' · ' + x.kind, 'dashboard?view=overview']),
        ...d.tasks.filter((x: Row) => !x.done).map((x: Row) => [x.title + ' · ' + x.due, 'tasks']),
      ]
  const rows = links.filter(([name]) => name.toLowerCase().includes(q.toLowerCase())).slice(0, 14)
  return (
    <div className="h11">
      <h2>{quick ? 'Quick add' : 'Find on this farm'}</h2>
      {!quick && (
        <input
          autoFocus
          placeholder="Search names, tags, tasks or tools"
          aria-label="Search farm"
          value={q}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && rows.length) go(url(rows[0][1]))
          }}
        />
      )}
      {rows.map(([name, path], i) => (
        <A cls="nline" key={i} href={url(path)}>
          {name}
          <ArrowRight size={15} />
        </A>
      ))}
      {!rows.length && <p>No matches. Try a shorter name or tag.</p>}
    </div>
  )
}
export function Tools() {
  const { open, d } = useApp()
  return (
    <>
      <button className="icon" aria-label="Search farm" onClick={() => open(<Find />)}>
        <Search size={18} />
      </button>
      {d.whole.owner && (
        <button className="icon" aria-label="Quick add" onClick={() => open(<Find quick />)}>
          <Plus size={19} />
        </button>
      )}
    </>
  )
}
export function Stats({ data }: { data: Array<[string, any, string?]> }) {
  return (
    <div className="nstats">
      {data.map(([name, value, detail]) => (
        <div key={name}>
          <small>{name}</small>
          <b>{value}</b>
          {detail && <small>{detail}</small>}
        </div>
      ))}
    </div>
  )
}
export function Home11() {
  const { d, busy, run, go, open } = useApp()
  const { brief, prior, feedback, weather, tier, usage } = d.v11,
    p: Profile = d.v11.atlas,
    site = selected(p),
    day = d.whole.day,
    owner = d.whole.owner
  const fin = profit(snapshot(d)),
    currency = d.farm.currency
  const pref = 'herdora.auto.priority.' + d.farm.owner
  const [auto, enable] = useState(() => localStorage.getItem(pref) === 'yes')
  const [result, out] = useState<Row>(),
    [all, show] = useState(false),
    [past, archive] = useState(false),
    [ask, set] = useState('')
  const [ar, lang] = useState(() => localStorage.getItem('herdora.brief.ar') === '1'),
    tr = (en: string, arabic: string) => (ar ? arabic : en)
  const b = brief.counts
  const explain = (k: string) =>
    prior
      ? (b[k] - prior[k] > 0 ? '+' : '') + (b[k] - prior[k]) + tr(' since ', ' منذ ') + prior.day
      : tr('First daily snapshot', 'أول ملخص يومي')
  const status = (x: Decision) =>
    feedback.find((y: Row) => x.code === y.code && y.until_day > day)?.state || 'Reset'
  const hidden = (x: Decision) => ['Dismiss', 'Later'].includes(status(x))
  const focus: string[] = result?.focus || []
  const score = (x: Decision) =>
    x.rank * 10 +
    (status(x) === 'Investigate' ? 0.5 : 0) +
    (focus.includes(x.code) ? 4 - focus.indexOf(x.code) : 0)
  const rows: Decision[] = brief.rows
    .filter((x: Decision) => hidden(x) === past)
    .sort((a: Decision, b: Decision) => score(b) - score(a))
  const attempts = useRef('')
  const signature = JSON.stringify([
    day,
    p.goal,
    p.revision,
    brief.counts,
    weather?.at,
    brief.rows.map((x: Decision) => [x.code, x.rank]),
  ])
  useEffect(() => {
    if (!owner || !auto || busy || attempts.current === day || !rows.length || past) return
    attempts.current = day
    let remembered
    try {
      remembered = JSON.parse(sessionStorage.getItem(pref + '.rank') || 'null')
    } catch {}
    if (remembered?.day === day) {
      if (remembered.signature === signature && Array.isArray(remembered.focus))
        out({ status: 'ready', focus: remembered.focus, cached: true })
      return
    }
    void runAI()
  }, [owner, auto, day, busy, past, signature])
  const runAI = async () => {
    const r = await run('insightAI', { share: true, confirm: true })
    if (r) {
      out(r)
      if (r.status === 'ready' && auto)
        sessionStorage.setItem(pref + '.rank', JSON.stringify({ day, signature, focus: r.focus }))
    }
  }
  const talk = () => {
    if (ask.trim()) sessionStorage.setItem('one11prompt:' + d.farm.owner, ask.trim())
    go(url('one'))
  }
  const used = Number(usage.find((v: Row) => v.service === 'ai')?.total || 0)
  return (
    <div className="h11" dir={ar ? 'rtl' : 'ltr'}>
      <div className="spread">
        <span className="nlabel">
          <Sun size={15} />
          {day} · {d.farm.name}
        </span>
        <div className="nrow">
          <button
            className="nlink"
            onClick={() => {
              lang(!ar)
              localStorage.setItem('herdora.brief.ar', ar ? '0' : '1')
            }}
          >
            {ar ? 'English' : 'عربي'}
          </button>
          {owner&&<A cls="nlink" href={url('dashboard?view=morning')}>{tr('Morning rounds','الجولة الصباحية')} <ArrowUpRight size={16}/></A>}
          <A cls="nlink" href={url('dashboard?view=overview')}>
            {tr('Advanced view', 'العرض المتقدم')} <ArrowUpRight size={16} />
          </A>
        </div>
      </div>
      <section className="nmorning">
        <div>
          <span className="nlabel">{tr('HERDORA ONE • DAILY BRIEF', 'ملخص اليوم')}</span>
          <h1>{tr('Today on the farm', 'اليوم في المزرعة')}</h1>
          <p>
            {rows.length && !past
              ? ar
                ? 'راجع أولويات المزرعة حسب سجلات اليوم.'
                : rows[0].title + '. ' + rows[0].next
              : tr('Review your records or ask about tomorrow.', 'راجع السجلات أو اسأل عن الغد.')}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              talk()
            }}
          >
            <Sparkles size={19} />
            <input
              maxLength={380}
              value={ask}
              onChange={(e) => set(e.target.value)}
              placeholder={tr('Ask about your farm…', 'اسأل عن مزرعتك…')}
              aria-label="Ask HERDORA One"
            />
            <button aria-label="Open Copilot">
              <ArrowRight size={20} />
            </button>
          </form>
          <div className="nrow">
            <A cls="nlink" href={url('one')}>
              <Mic size={15} />
              {tr('Voice & text', 'الصوت والنص')}
            </A>
            {owner && (
              <button className="nlink" onClick={() => open(<Find quick />)}>
                <Plus size={16} />
                {tr('Quick add', 'إضافة سريعة')}
              </button>
            )}
          </div>
        </div>
      </section>
      <Stats
        data={[
          [tr('Animals', 'الحيوانات'), b.animals, explain('animals')],
          [tr('Tasks due', 'مهام مستحقة'), b.due, explain('due')],
          [tr('Follow-up gaps', 'متابعات ناقصة'), b.followUps, explain('followUps')],
          [tr('Upcoming visits', 'المواعيد'), b.visits, explain('visits')],
        ]}
      />
      <div className="nmain">
        <section className="ncard">
          <div className="spread">
            <div>
              <span className="nlabel">{tr('Decision centre', 'مركز القرار')}</span>
              <h2>{tr('Your priorities', 'أولوياتك')}</h2>
            </div>
            <button className="nlink" onClick={() => archive(!past)}>
              {past ? tr('Active', 'نشط') : tr('Set aside', 'مؤجل')}
            </button>
          </div>
          {owner && !past && (
            <div className="nai">
              <div className="spread">
                <button className="btn primary" disabled={busy || !rows.length} onClick={runAI}>
                  <Sparkles size={16} />
                  {tr('Prioritise with FreeAI', 'رتّب مع FreeAI')}
                </button>
                <small>
                  {Math.min(tier.ai, used + (result?.status === 'ready' && !result.cached ? 1 : 0))}{' '}
                  / {tier.ai} · {tier.plan}
                </small>
              </div>
              <small>
                {tr(
                  'Share task counts, goal, regional guidance, forecast high and spending trend. Names, notes and coordinates stay private.',
                  'يشارك أعداد المهام والهدف وإرشادات المنطقة والحرارة واتجاه الإنفاق دون أسماء أو مواقع دقيقة.',
                )}
              </small>
              <label className="ncheck">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={(e) => {
                    const yes = e.target.checked
                    enable(yes)
                    if (yes) localStorage.setItem(pref, 'yes')
                    else {
                      localStorage.removeItem(pref)
                      sessionStorage.removeItem(pref + '.rank')
                      attempts.current = ''
                    }
                  }}
                />{' '}
                {tr(
                  'Share this summary with FreeAI when I first open Home each day on this device.',
                  'شارك هذا الملخص مع FreeAI عند فتح الصفحة الرئيسية يومياً على هذا الجهاز.',
                )}
              </label>
              {result && (
                <p role="status">
                  {result.status === 'ready'
                    ? (result.cached ? 'Saved AI ranking · ' : 'FreeAI selected · ') +
                      focus
                        .map((k) => rows.find((x) => x.code === k)?.title)
                        .filter(Boolean)
                        .join(' • ')
                    : 'Local priorities active · ' + String(result.status).replaceAll('_', ' ')}
                </p>
              )}
            </div>
          )}
          <small>
            {tr(
              'Based on saved records. Urgent items stay first. Decisions never change the source records.',
              'مبني على السجلات المحفوظة. لا يتم تعديلها عند اختيار قرار.',
            )}
          </small>
          {(all ? rows : rows.slice(0, 4)).map((x) => (
            <article className="nissue" key={x.code}>
              <div className="nrow">
                <span className={'nrisk r' + x.rank}>
                  {['', 'Review', 'Soon', 'Today'][x.rank]}
                </span>
                {focus.includes(x.code) && <b className="nlabel">✦ AI pick</b>}
                {status(x) !== 'Reset' && <small>{status(x)}</small>}
              </div>
              <h3 dir="auto">{x.title}</h3>
              <p dir="auto">{x.next}</p>
              <details>
                <summary>{tr('Why this matters', 'السبب')}</summary>
                <p>{x.why}</p>
                <small>
                  Recorded cost · {x.cost}.{' '}
                  {['cost', 'vaccines', 'visits', 'tasks', 'output'].includes(x.code)
                    ? 'Based on dated entries. Check for missing updates.'
                    : x.code === 'area'
                      ? weather
                        ? 'Forecast estimate. Conditions can change.'
                        : 'Regional guidance only. No current forecast.'
                      : 'Planning estimate. Verify missing inputs before acting.'}
                </small>
              </details>
              <div className="nrow">
                <A cls="nlink" href={url(x.link)}>
                  {tr('Open', 'افتح')} <ArrowRight size={14} />
                </A>
                {owner &&
                  (past ? ['Reset'] : ['Accept', 'Investigate', 'Later', 'Dismiss']).map((k) => (
                    <button
                      className="nchip"
                      key={k}
                      disabled={busy || status(x) === k}
                      onClick={() =>
                        run(
                          'decide11',
                          { state: k, code: x.code, evidence: x.why, confirm: true },
                          undefined,
                          k === 'Later'
                            ? 'Hidden until tomorrow.'
                            : k === 'Dismiss'
                              ? 'Set aside for seven days.'
                              : 'Decision saved.',
                        )
                      }
                    >
                      {k === 'Later' ? 'Tomorrow' : k}
                    </button>
                  ))}
              </div>
            </article>
          ))}
          {!rows.length && <p>{tr('Nothing here for now.', 'لا توجد عناصر.')}</p>}
          {rows.length > 4 && (
            <button className="nlink" onClick={() => show(!all)}>
              {all ? 'Show less' : 'All ' + rows.length + ' priorities'}
              <ChevronDown size={14} />
            </button>
          )}
        </section>
        <div className="nside">
          <A cls="ncard area11" href={url('atlas')}>
            <span className="nlabel">
              <MapPinned size={17} />
              HERDORA ATLAS
            </span>
            <h2>{site?.name || tr('Map your farm', 'حدد مزرعتك')}</h2>
            {site && (
              <b>
                {site.area} · {site.features.length} features
              </b>
            )}
            <p>
              {site
                ? areas[site.region][5]
                : tr(
                    'Set your area to see local planning prompts and request a forecast.',
                    'حدّد منطقتك للحصول على توقعات الطقس.',
                  )}
            </p>
            {weather && (
              <small>
                MET Norway · {weather.max}°C high · {weather.rain} mm · {weather.hours} h
              </small>
            )}
            <span className="nlink">
              {tr('Explore map', 'افتح الخريطة')} <ArrowRight size={16} />
            </span>
          </A>
          <section className="ncard">
            <span className="nlabel">{tr('Next 7 days', 'الأيام السبعة القادمة')}</span>
            <h2>{tr('Feed & water', 'العلف والماء')}</h2>
            <b>
              {brief.feed ? fmt(brief.feed) + ' kg' : '—'} ·{' '}
              {brief.water ? fmt(brief.water) + ' L' : '—'}
            </b>
            <small>
              Estimate from linked rations and water sources. Missing links can understate demand.
            </small>
            <A cls="nlink" href={url('dashboard?view=lab')}>
              Simulate a change →
            </A>
          </section>
          <section className="ncard">
            <span className="nlabel">{tr('Cash position', 'التدفق النقدي')}</span>
            <h2>{fin.now.count ? currency + ' ' + fmt(fin.now.net) : 'No entries'}</h2>
            <p>
              {fin.now.count
                ? 'Income less expenses this month.'
                : 'Record a sale or expense to start.'}
            </p>
            <A cls="nlink" href={url('profit')}>
              {tr('Profit Engine', 'الأرباح')} →
            </A>
          </section>
          <section className="ncard">
            <span className="nlabel">{tr('Farm goal', 'هدف المزرعة')}</span>
            <h3>{p.goal}</h3>
            <A cls="nlink" href={url('atlas')}>
              Edit preferences →
            </A>
            <A cls="nlink" href={url('production')}>
              Breeding & production →
            </A>
            <A cls="nlink" href={url('intelligence')}>
              Herd Intelligence →
            </A>
            <A cls="nlink" href={url('market')}>
              Supply market →
            </A>
          </section>
        </div>
      </div>
    </div>
  )
}
const sliders: Record<string, [string, number, number, number]> = {
  growth: ['Herd size', -50, 100, 5],
  price: ['Sale price', -50, 60, 5],
  feed: ['Feed price', -50, 100, 5],
  waste: ['Feed spend saved', 0, 50, 1],
  labour: ['Extra labour', 0, 5000, 50],
  capital: ['One-off investment', 0, 20000, 100],
}
const baseline = { growth: 0, price: 0, feed: 0, waste: 0, labour: 0, capital: 0 }
function download(name: string, data: string) {
  const href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })),
    a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 3000)
}
function InvoiceTest({s}:{s:Snapshot}) {
 const expenses=s.cash.filter(x=>x.direction==='Expense'&&x.currency===s.currency&&x.day<=s.day&&x.amount>0)
 const [a,selectA]=useState(''),[b,selectB]=useState('')
 const [qa,setA]=useState(''),[qb,setB]=useState(''),[unit,choose]=useState('kg')
 const [ok,confirm]=useState(false)
 const previous=expenses.find(x=>x.id===a)
 const next=expenses.filter(x=>x.id!==a&&x.day>=previous?.day&&x.category===previous?.category)
 const current=next.find(x=>x.id===b)
 const price=(n:number)=>s.currency+' '+n.toLocaleString('en-US',{maximumFractionDigits:6})
 const out=previous&&current&&ok?unitComparison(previous,current,Number(qa),Number(qb)):null
 const option=(x:Row)=><option key={x.id} value={x.id}>{x.day} · {x.memo||x.category} · {price(x.amount/100)}</option>
 return <details className="ncard invoice-test">
  <summary>Compare two purchases by unit price</summary>
  <p>Compare recorded expenses in {s.currency} for the same product. Enter both quantities in the same unit, including delivery in both costs.</p>
  {expenses.length<2?<A cls="nlink" href={url('cashbook')}>Record two expenses in the same category to begin</A>:<>
   <div className="ri-grid">
    <label>Earlier payment<select value={a} onChange={e=>{selectA(e.target.value);selectB('');setA('');setB('');confirm(false)}}><option value="">Choose an expense</option>{expenses.map(option)}</select></label>
    <label>Later payment<select value={b} disabled={!next.length} onChange={e=>{selectB(e.target.value);setB('');confirm(false)}}><option value="">{a&&!next.length?'No later match':'Choose an expense'}</option>{next.map(option)}</select></label>
   </div>
   <div className="ri-grid">
   <label>Unit<select value={unit} onChange={e=>{choose(e.target.value);setA('');setB('');confirm(false)}}>{['kg','L','tonne','bale','bag','item'].map(x=><option key={x}>{x}</option>)}</select></label>
   <label>Earlier quantity<input type="number" min="0" step="any" value={qa} onChange={e=>setA(e.target.value)}/></label>
   <label>Later quantity<input type="number" min="0" step="any" value={qb} onChange={e=>setB(e.target.value)}/></label>
   </div>
   <label><input type="checkbox" checked={ok} onChange={e=>confirm(e.target.checked)}/> I checked that the product, unit size, delivery and taxes are comparable.</label>
   {out&&current&&previous?<div role="status">
     <h3>{price(out.before)} to {price(out.after)} per {unit}</h3>
     <p>{out.delta===0?'No price difference.':price(Math.abs(out.delta))+(out.delta>0?' less':' more')+' on the later quantity compared with the earlier unit price.'} Unit price change {fmt(out.change)}%. This comparison excludes other operating costs.</p>
     <button className="btn secondary" onClick={()=>download('Price-comparison-'+s.day+'.csv',[
       ['Purchase','Day','Currency','Paid','Quantity','Unit','Unit price'],
       ['Earlier',previous.day,s.currency,previous.amount/100,Number(qa),unit,out.before],
       ['Later',current.day,s.currency,current.amount/100,Number(qb),unit,out.after],
       ['Price difference on later quantity',out.delta],['Change percent',out.change]
     ].map(r=>r.join(',')).join('\n'))}>Export comparison</button>
   </div>:ok?<small>Choose two payments and enter positive quantities.</small>:null}
  </>}
 </details>
}
export function ProfitEngine() {
  const { d } = useApp(),
    s = snapshot(d),
    f = profit(s),
    n = f.now,
    c = s.currency
  const [v, set] = useState<Row>(baseline),
    cases = modelMoney(s, v),
    values = ['Cautious', 'Base case', 'Optimistic']
  const money = (n: number) => c + ' ' + fmt(n),
    signed = (n: number) => (n > 0 ? '+' : '') + fmt(n)
  const sales = s.cash.filter((x) => x.currency === c && x.direction === 'Income' && x.day <= s.day)
  const life = d.v11.life.filter((x: Row) => x.day.slice(0, 7) === s.day.slice(0, 7))
  const mins = life
    .filter((a: Row) => a.kind === 'Admin time')
    .reduce((sum: number, x: Row) => sum + x.amount, 0)
  const unitSavings = n.spent ? f.feed * 0.05 : 0
  const report = () =>
    download(
      'HERDORA-' + s.day + '.csv',
      [
        ['Period', s.day.slice(0, 7), 'Through', s.day, 'Currency', c],
        ['Income', 'Direct costs', 'Gross estimate', 'Expenses', 'Net'],
        [n.income, f.direct, f.gross, n.spent, n.net],
        ['Prior income', 'Prior expenses', 'Prior net'],
        [f.then.income, f.then.spent, f.then.net],
        ['Admin minutes recorded', mins],
        ['Illustrative 5% feed saving', unitSavings],
        ...Object.keys(v).map((k) => [
          sliders[k][0],
          v[k],
          sliders[k][1] < 0 || k === 'waste' ? '%' : c,
        ]),
        ['Scenario', 'Income', 'Running cost', 'After investment', 'Change'],
        ...cases.map((x, i) => [values[i], x.sales, x.expenses, x.net, x.delta]),
      ]
        .map((r) => r.join(','))
        .join('\n'),
    )
  return (
    <div className="h11">
      <div className="spread">
        <div>
          <span className="nlabel">Business · {s.day.slice(0, 7)} to date</span>
          <h1>Profit Engine</h1>
        </div>
        <div className="nrow">
          <button className="btn secondary" onClick={report}>
            Export report
          </button>
          <A cls="btn primary" href={url('cashbook')}>
            Open cashbook
          </A>
        </div>
      </div>
      <Stats
        data={[
          [c + ' income', fmt(n.income), sales.length ? 'Cash received' : 'No recorded sales'],
          ['Expenses', fmt(n.spent), n.count + ' total entries'],
          ['Gross estimate', fmt(f.gross), 'Less direct costs'],
          [
            'Net cash',
            fmt(n.net),
            n.income ? fmt((n.net * 100) / n.income) + '% of revenue' : 'No revenue ratio',
          ],
        ]}
      />
      <InvoiceTest s={s}/>
      {!n.count && (
        <p className="ncard">
          Record sales and expenses to compare your costs. The simulator starts from actual entries
          only.
        </p>
      )}
      <div className="nmain">
        <section className="ncard">
          <span className="nlabel">Cost breakdown</span>
          <h2>Where the money goes</h2>
          {Object.entries(n.expenses)
            .sort((a, b) => b[1] - a[1])
            .map(([k, value]) => (
              <div key={k}>
                <div className="spread">
                  <b>{k}</b>
                  <span>{money(value)}</span>
                </div>
                <meter value={value} max={Math.max(n.spent, 1)} />
              </div>
            ))}
          <p>
            Feed spending is {money(f.feed)} so far, versus {money(f.old)} over the full previous
            month. {f.change !== null && signed(f.change) + '% change.'}
          </p>
          <small>
            Direct costs include feed, livestock, veterinary care, seed, fertiliser, crops,
            irrigation and water. Other currencies, outstanding invoices and depreciation are
            excluded.
          </small>
          <h3>Cash per animal</h3>
          <p>
            {f.per.length
              ? 'Across ' +
                s.animals.length +
                ' animals · ' +
                money(f.per[0]) +
                ' spent · ' +
                money(f.per[1]) +
                ' on feed · ' +
                money(f.per[2]) +
                ' earned.'
              : 'Add an animal first.'}
          </p>
          {f.groups.map((x) => (
            <div className="nline" key={x.name}>
              <span>
                {x.name} · {x.heads} head
              </span>
              <b>{x.count ? money(x.net / x.heads) + ' net / head' : 'No linked entries'}</b>
            </div>
          ))}
          <small>Group results include only entries linked to an animal in its current herd.</small>
        </section>
        <div className="nside">
          <section className="ncard area11">
            <span className="nlabel">Profit advisor</span>
            <h2>
              {n.largest ? 'Review ' + n.largest[0].toLowerCase() + ' first' : 'Build a baseline'}
            </h2>
            <p>
              {unitSavings
                ? 'A 5% reduction in the feed bill would keep ' +
                  money(unitSavings) +
                  ' in the business this period. Compare supplier quotes for the same quantity and quality.'
                : 'Record feed purchases to compare quotes against your baseline.'}
            </p>
            <small>Illustrative opportunity. No savings have been assumed in your cashbook.</small>
            <A cls="nlink" href={url('one?topic=cost')}>
              Ask Copilot →
            </A>
            <A cls="nlink" href={url('market')}>
              Compare suppliers →
            </A>
          </section>
          <div className="ncard">
            <h3>Time & return</h3>
            <p>
              {mins
                ? fmt(mins) + ' admin minutes logged this month.'
                : 'Log admin time to begin measuring work.'}
            </p>
            <small>
              Track actual changes in hours and costs before attributing returns to HERDORA.
            </small>
            <A cls="nlink" href={url('production')}>
              Log time or waste →
            </A>
          </div>
        </div>
      </div>
      <section className="ncard">
        <div className="spread">
          <div>
            <span className="nlabel">What if?</span>
            <h2>Test a business decision</h2>
          </div>
          <button className="nlink" onClick={() => set(baseline)}>
            Reset assumptions
          </button>
        </div>
        <div className="nfields">
          {Object.entries(sliders).map(([k, [title, min, max, step]]) => (
            <label key={k}>
              {title} · {max > 100 ? money(v[k]) : signed(v[k]) + '%'}
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={v[k]}
                onChange={(e) => set({ ...v, [k]: +e.target.value })}
              />
            </label>
          ))}
        </div>
        <Stats
          data={cases.map((x, i) => [
            values[i],
            money(x.net),
            signed(x.delta) + ' vs recorded net',
          ])}
        />
        <p>
          Base case includes {money(cases[1].sales)} income, {money(cases[1].expenses)} running
          costs and {money(v.capital)} investment.{' '}
          {v.capital > 0 &&
            'Illustrative return after investment ' +
              fmt((cases[1].delta / v.capital) * 100) +
              '%.'}
        </p>
        <small>
          Scenario for an equivalent period. Herd size scales existing income and costs
          proportionally. Cautious and optimistic cases change projected sales by −20% and +20%. No
          entries will be posted.
        </small>
      </section>
      <div className="nrow">
        <A cls="btn secondary" href={url('dashboard?view=finance')}>
          Farm reports
        </A>
        <A cls="btn secondary" href={url('dashboard?view=lab')}>
          Digital twin
        </A>
        <A cls="btn secondary" href={url('billing')}>
          Plans & billing
        </A>
      </div>
    </div>
  )
}
function csv(text: string) {
  const rows: string[][] = []
  let row: string[] = [],
    word = '',
    quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        word += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (ch === ',' || ch === '\n')) {
      row.push(word.trim())
      word = ''
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else if (ch !== '\r') word += ch
  }
  if (quoted) throw Error('Unclosed quote')
  if (word.trim() || row.length) rows.push([...row, word.trim()])
  if (
    rows.shift()?.join(',').toLowerCase() !== 'tag,name,species,breed,herd' ||
    !rows.length ||
    rows.length > 100 ||
    rows.some((x) => x.length !== 5)
  )
    throw Error('Invalid columns')
  return rows.map(([tag, name, species, breed, herd]) => ({ tag, name, species, breed, herd }))
}
export function Production() {
  const { d, run, busy, flash } = useApp(),
    list: Row[] = d.animals,
    life: Row[] = d.v11.life
  const [animal, pick] = useState(''),
    [kind, select] = useState(events[0]),
    [rows, preview] = useState<Row[]>([]),
    [review, check] = useState<Row>(),
    [labels, show] = useState(false)
  const name = (id: string) => list.find((a) => a.id === id)?.tag || '—',
    names = list.map((a) => (
      <option value={a.id} key={a.id}>
        {a.name} · {a.tag}
      </option>
    ))
  const changed = declines(life),
    visible = life.filter((a) => !animal || a.animal === animal),
    quant = ['Production', 'Waste', 'Admin time', 'Feeding'].includes(kind)
  const aggregation = new Map<string, number>()
  for (const a of visible)
    if (a.unit && a.day.startsWith(d.whole.day.slice(0, 7))) {
      const k = a.kind + ' · ' + a.unit
      aggregation.set(k, (aggregation.get(k) || 0) + a.amount)
    }
  return (
    <div className={'h11 ' + (labels ? 'labelmode' : '')}>
      <div className="spread">
        <div>
          <span className="nlabel">Herd · field records</span>
          <h1>Production & breeding</h1>
        </div>
        <A cls="btn secondary" href={url('herd')}>
          Manage herd
        </A>
      </div>
      <section className="ncard">
        <div className="nrow">
          <label>
            Animal
            <select
              value={animal}
              onChange={(e) => {
                pick(e.target.value)
                check(undefined)
              }}
            >
              <option value="">All animals</option>
              {names}
            </select>
          </label>
          <button className="btn secondary" disabled={!list.length} onClick={() => show(!labels)}>
            <Printer size={16} /> {labels ? 'Hide labels' : 'Print labels'}
          </button>
        </div>
        {labels && (
          <>
            <button className="btn primary" onClick={() => window.print()}>
              Print selected
            </button>
            <div className="labelsheet">
              {list
                .filter((x) => !animal || x.id === animal)
                .map((x) => (
                  <div key={x.id}>
                    <small>{d.farm.name}</small>
                    <h2>{x.tag}</h2>
                    {x.name} · {x.herd}
                  </div>
                ))}
            </div>
          </>
        )}
        {changed
          .filter((x) => !animal || animal === x.animal)
          .map((x) => (
            <div className="nfocus" key={x.id}>
              <b>Review output · {name(x.animal)}</b>
              <p>
                {x.before} {x.unit} on {x.prior} → {x.amount} {x.unit} on {x.day}. Compare
                equivalent collection periods.
              </p>
            </div>
          ))}
        <div className="nrow">
          {Array.from(aggregation).map(([k, v]) => (
            <span className="nchip" key={k}>
              {k} · {fmt(v)} this month
            </span>
          ))}
        </div>
      </section>
      {d.whole.owner && (
        <section className="ncard">
          <h2>New entry</h2>
          {['Breeding', 'Pregnancy check'].includes(kind) && (
            <p>
              Use a due date confirmed with your vet to plan a check or expected birth. A dated
              entry adds a reminder.
            </p>
          )}
          {!animal ? (
            <p>Select an animal above to record an event.</p>
          ) : (
            <form
              key={animal + kind}
              onChange={() => check(undefined)}
              onSubmit={(e) => {
                e.preventDefault()
                const v = Object.fromEntries(new FormData(e.currentTarget))
                check({ ...v, animal, kind, amount: Number(v.amount || 0) })
              }}
            >
              <div className="nfields">
                <label>
                  Activity
                  <select value={kind} onChange={(e) => select(e.target.value)}>
                    {events.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Recorded on
                  <input
                    type="date"
                    name="day"
                    max={d.whole.day}
                    required
                    defaultValue={d.whole.day}
                  />
                </label>
                {quant && (
                  <>
                    <label>
                      Amount
                      <input
                        type="number"
                        min="0"
                        max="1000000"
                        step="any"
                        name="amount"
                        required
                      />
                    </label>
                    <label>
                      Unit
                      <select name="unit">
                        {(kind === 'Admin time' ? ['min'] : ['L', 'kg', 'units']).map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                {['Breeding', 'Birth'].includes(kind) && (
                  <label>
                    {kind === 'Birth' ? 'Parent' : 'Paired animal'}
                    <select name="parent">
                      <option value="">Unknown</option>
                      {names}
                    </select>
                  </label>
                )}
                <label>
                  {kind === 'Pregnancy check' ? 'Expected birth or follow-up' : 'Optional reminder'}
                  <input type="date" name="due" />
                </label>
              </div>
              <label>
                Notes
                <input
                  name="notes"
                  required
                  maxLength={420}
                  placeholder="What did you measure or observe?"
                />
              </label>
              <button className="btn secondary">Review entry</button>
            </form>
          )}
          {review && (
            <div className="nfocus">
              <h3>
                {name(animal)} · {kind} · {review.day}
              </h3>
              <p>
                {quant && review.amount + ' ' + review.unit + ' · '}
                {review.notes} {review.parent && ' · Linked to ' + name(review.parent)}{' '}
                {review.due && ' · Create reminder for ' + review.due}
              </p>
              <button
                disabled={busy}
                className="btn primary"
                onClick={async () => {
                  if (
                    await run('logLife', { ...review, confirm: true }, undefined, 'Entry saved')
                  ) {
                    check(undefined)
                    pick('')
                  }
                }}
              >
                Confirm & save
              </button>
            </div>
          )}
        </section>
      )}
      <section className="ncard">
        <h2>Activity history</h2>
        <small>
          Latest 600 farm entries. Notes and dates are farmer-reported. Group movement notes leave
          the animal’s profile unchanged.
        </small>
        {!visible.length && <p>No activity recorded for this selection.</p>}
        {visible.map((x) => (
          <div className="nline" key={x.id}>
            <div>
              <strong>
                {name(x.animal)} · {x.kind} {x.amount != null && x.amount + ' ' + x.unit}
              </strong>
              <p>
                {x.notes} {x.parent && ' · linked to ' + name(x.parent)}
              </p>
            </div>
            <small>
              {x.day}
              {x.due && ' · reminder ' + x.due}
            </small>
          </div>
        ))}
      </section>
      {d.whole.owner && (
        <section className="ncard">
          <h2>Import livestock</h2>
          <p>
            Up to 100 new animals. Use Cattle, Sheep, Goats or Poultry and an active group (
            {d.groups.join(', ')}). Check the example row before importing.
          </p>
          <button
            className="nlink"
            onClick={() =>
              download(
                'herd-template.csv',
                'tag,name,species,breed,herd\nEX-101,Example,Cattle,Unknown,"' +
                  String(d.groups[0] || '').replaceAll('"', '""') +
                  '"',
              )
            }
          >
            Download CSV template ↓
          </button>
          <input
            type="file"
            aria-label="Animals CSV"
            accept=".csv"
            onChange={async (e) => {
              preview([])
              const f = e.target.files?.[0]
              if (!f) return
              try {
                if (f.size > 150000) throw Error()
                preview(csv(await f.text()))
              } catch {
                flash('Check the five template columns, file size and row count.')
              }
            }}
          />
          {rows.length > 0 && (
            <>
              <div className="pinlist">
                {rows.map((r, i) => (
                  <p key={i}>
                    {r.tag} · {r.name} · {r.species} · {r.breed} · {r.herd}
                  </p>
                ))}
              </div>
              <button
                className="btn primary"
                disabled={busy}
                onClick={async () => {
                  if (await run('importHerd', { rows, confirm: true }, undefined, 'Herd imported'))
                    preview([])
                }}
              >
                Confirm {rows.length} new animals
              </button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
export function Admin11() {
  const { d } = useApp(),
    [cost, set] = useState(''),
    v = d.metrics
  if (!v) return null
  const cash = +v.mrr / 100
  return (
    <div className="h11">
      <section className="ncard">
        <span className="nlabel">
          Farmer subscriptions · {d.me?.scope ? 'Practice' : 'Contract ledger'}
        </span>
        <Stats
          data={[
            ['Monthly recurring USD', fmt(cash)],
            [
              'Paid farms',
              v.paid,
              v.farms ? fmt((v.paid / v.farms) * 100) + '% of farms' : 'No farms',
            ],
            ['Active · 30 days', d.adoption.active, d.adoption.mapped + ' with saved preferences'],
            ['Cancellations', v.cancelled],
          ]}
        />
        <p>
          Active farms opened their brief. Contract values exclude pilot interest and clinic trials.
          No automatic charges.
        </p>
        <div className="nrow">
          {d.serviceUsage.map((u: Row) => (
            <span className="nchip" key={u.service}>
              {u.service} · {u.total} requests this month
            </span>
          ))}
        </div>
        <label>
          Actual monthly service costs in USD
          <input
            type="number"
            min="0"
            value={cost}
            onChange={(e) => set(e.target.value)}
            placeholder="AI, maps, storage and support"
          />
        </label>
        {cost && +cost >= 0 && (
          <p>
            Estimated contribution after entered costs · USD {fmt(cash - Number(cost))}.{' '}
            {v.paid > 0
              ? 'Cost per paying farm · USD ' + fmt(+cost / v.paid)
              : 'No paying farms recorded.'}
          </p>
        )}
      </section>
    </div>
  )
}
