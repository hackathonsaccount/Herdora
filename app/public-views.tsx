'use client'
import { Week14 } from './v14'
import { ClinicValue } from './clinic-value'
import { LightSwitch, Moth, PixelHeart, PixelPlay } from './pixels'
import { LaunchFilm, ValueTest } from './launch8'
import { MarginTest } from './model'
import { Pilot, Discover } from './launch'
import {
  Menu,
  Play,
  ShieldCheck,
  X,
  Plus,
  Stethoscope,
  ClipboardList,
  CalendarCheck,
  NotebookPen,
  Tractor,
} from 'lucide-react'
import { useState } from 'react'
import type { Row } from '../lib/common'
import { prices } from '../lib/common'
import {Info11,Teaser} from './showcase'
import './v11.css'
import { Story } from './story'
import { Auth } from './accounts'
import { Economics13 } from './v13'
import { Checkout } from './billing'
import { A, Btn, DemoOptions, Field, Form, links, Logo, Panel, Sprite, Tag, useApp } from './ui'

function Public({ login = false }) {
  const { role, m, open, go, run } = useApp(),
    [show, set] = useState(false)
  const route = login ? 'login' : role
  return (
    <div className="site">
      <header className="top">
        <div className="wrap bar">
          <Logo />
          <nav className={show ? 'show' : ''}>
            {Object.keys(links).map((k) => (
              <A cls={route === k ? 'active' : ''} key={k} href={'/' + k}>
                {links[k]}
              </A>
            ))}
            <A href={m.id ? '/' + m.role + '/dashboard' : '/register'} cls="mobileRegister">
              {m.id ? 'Dashboard' : 'Get started'}
            </A>
            <A href="/login" cls="mobile">
              Sign In
            </A>
          </nav>
          <div className="row userlinks">
            <LightSwitch />
            {m.id ? (
              <A href={'/' + m.role + '/dashboard'} cls="btn primary">
                Dashboard
              </A>
            ) : (
              <>
                <A href="/login" cls="signin">
                  Sign In
                </A>
                <A href="/register" cls="btn primary">
                  Get started
                </A>
              </>
            )}
            <button
              className="icon mobile"
              aria-label="Toggle navigation"
              aria-expanded={show}
              onClick={() => set(!show)}
            >
              {show ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {route==='atlas'?<main><Teaser full/></main>:['enterprise','terms'].includes(route)?<Info11 route={route}/>:route === 'trailer' ? (
        <LaunchFilm />
      ) : route === 'marketplace' ? (
        <main className="wrap discover">
          <div className="stack">
            <span className="sigLabel">HERDORA MARKET</span>
            <h1>Compare supplies for your farm.</h1>
            <p>
              Browse unit prices and request a quote. Your animal records stay private. The demo
              uses a fictional supplier and never collects money.
            </p>
            <div className="row">
              <Btn
                click={() =>
                  m.id && !m.scope
                    ? go(
                        '/' +
                          m.role +
                          (['farmer', 'supplier'].includes(m.role) ? '/market' : '/dashboard'),
                      )
                    : run('demo', { role: 'farmer' }, '/farmer/market')
                }
              >
                {m.id && !m.scope ? 'Open workspace' : 'Explore the market'}
              </Btn>
              <A href="/register?role=supplier">Register a supplier</A>
            </div>
          </div>
          <div className="demoSignal">
            <Sprite n={2} size={84} />
            <h2>Supplier workspace</h2>
            <p>
              Publish a catalogue after business review, respond to enquiries and track order
              requests.
            </p>
            <small>Payment and delivery are arranged separately.</small>
          </div>
        </main>
      ) : route === 'one' || route === 'ar' ? (
        <OneIntro arabic={route === 'ar'} />
      ) : route === 'login' || route === 'register' ? (
        <Auth login={route === 'login'} />
      ) : route === 'pilot' ? (
        <Pilot />
      ) : route === 'intelligence' ? (
        <main>
          <Discover full />
        </main>
      ) : route === 'story' ? (
        <Story />
      ) : route === 'pricing' ? (
        <Pricing />
      ) : route === 'contact' ? (
        <ContactPage />
      ) : route ? (
        <Info route={route} />
      ) : (
        <Home />
      )}
      <footer>
        <div className="wrap spread">
          <Logo />
          <div className="row">
            <A href="/ar" lang="ar">
              العربية
            </A>
            <A href="/one">HERDORA One</A>
            <A href="/demo?clinic=1">Clinic demo</A>
            <A href="/demo?whole=1&amp;case=heat">Farm demo</A>
            <A href="/trailer">Launch film</A>
            <A href="/intelligence">Herd Intelligence</A>
            <A href="/pilot">Join the pilot</A>
            <A href="/story?mode=pitch">3-minute pitch</A>
            <A href="/story">Pitch deck</A>
            <A href="/about">About</A>
            <A href="/contact">Contact</A>
            <A href="/atlas">Atlas</A><A href="/enterprise">Enterprise</A><A href="/terms">Terms</A><A href="/privacy">Privacy</A>
            <button className="plain" onClick={() => open(<DemoOptions />)}>
              Try the demo
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
function Eyebrow({ children }: any) {
  return (
    <div className="eyebrow">
      <svg aria-hidden width="24" height="22" viewBox="0 0 24 22" shapeRendering="crispEdges">
        <path
          fill="#255837"
          d="M10 20v-6H5v-2H3v-2H1V4h6v2h3v2h2V5h2V3h3V1h7v6h-2v2h-2v2h-5v2h-2v7z"
        />
        <path fill="#70ae48" d="M3 6h4v2h2v2h2v2H7v-2H5V8H3zm11 3V6h3V4h5v2h-2v2h-3v1z" />
        <path fill="#d89636" d="M6 20h12v2H6z" />
      </svg>
      {children}
    </div>
  )
}
function OneIntro({ arabic = false, section = false }) {
  const { m, busy, go, run } = useApp()
  function start(caseStudy = false) {
    localStorage.setItem('herdora.locale', arabic ? 'ar' : 'en')
    if (m.id && !m.scope) return go('/' + m.role + (m.role === 'farmer' ? '/one' : '/dashboard'))
    return run('demo', { role: 'farmer' }, caseStudy ? '/farmer/one?demo=case' : '/farmer/one')
  }
  const tr = (e: string, a: string) => (arabic ? a : e)
  const Title = section ? 'h2' : 'h1'
  return (
    <section className="wrap discover" lang={arabic ? 'ar' : 'en'} dir={arabic ? 'rtl' : 'ltr'}>
      <div className="stack">
        <span className="sigLabel">HERDORA ONE ADVANCED</span>
        <Title>{tr('Bella left her feed. Who else did?', 'تركت بيلا علفها. من أيضًا؟')}</Title>
        <p>
          {tr(
            'Compare this week with eight weeks of herd notes. Plan the next check, find a vet and test a late delivery in your farm’s digital twin.',
            'اطّلع على آخر ملاحظات القطيع، وسجّل تغيّر الشهية، وحدد موعداً للتذكير. راجع التفاصيل قبل الحفظ. البيانات في التجربة خيالية.',
          )}
        </p>
        <div className="row">
          <Btn disabled={busy} click={() => start()}>
            {m.id && !m.scope
              ? tr('Open workspace', 'افتح حسابك')
              : tr('Try HERDORA One', 'جرّب هيردورا')}
          </Btn>
          <A href="/trailer">{tr('Watch the film · 2:03', 'شاهد العرض · ٢:٠٣')}</A>
          <A href={arabic ? '/one' : '/ar'}>{arabic ? 'English' : 'العربية'}</A>
        </div>
      </div>
      <div className="demoSignal bellaDemo">
        <div className="pastureStrip" aria-hidden="true" />
        <div className="spread">
          <Sprite n={3} size={55} />
          <b>Bella · COW-001</b>
          <Tag>{tr('Demo', 'تجريبي')}</Tag>
        </div>
        <div className="row">
          {tr(
            'Yesterday · Less active than usual at morning feeding.',
            'أمس · كانت أقل نشاطاً من المعتاد أثناء التغذية الصباحية.',
          )}
        </div>
        <div className="row">
          {tr('Today · Left some feed in the trough.', 'اليوم · تركت بعض العلف في الحوض.')}
        </div>
        <small>{tr('Sample notes from Green Valley', 'ملاحظات من مزرعة تجريبية')}</small>
        {(!m.id || m.scope) && (
          <Btn disabled={busy} click={() => start(true)}>
            <Play size={16} />
            {tr('Run Bella’s case', 'راجع حالة بيلا')}
          </Btn>
        )}
      </div>
    </section>
  )
}
const features = [
  [
    'HERDORA One',
    'Trace related observations, check visit options and plan follow-ups.',
    '/one',
    1,
  ],
  ['Veterinary care', 'Find a livestock vet and request a consultation.', '/veterinarians', 0],
  ['Supply market', 'Find supplies and ask a supplier for a quote.', '/marketplace', 2],
] as const
function Home() {
  const { open } = useApp()
  return (
    <main>
      <section className="hero">
        <Moth />
        <span aria-hidden="true" className="nightSky" />
        <div className="wrap">
          <div className="herotext">
            <Eyebrow>HERDORA ONE · V14</Eyebrow>
            <h1>
              One farm.<br /> Seven days.<br /><span>What’s next?</span>
            </h1>
            <p>
              Spot a water shortage, test a late delivery and see which animals need a follow-up.
            </p>
            <div className="row actions">
              <a href="#try-one" className="btn primary" onClick={e=>{e.preventDefault();const el=document.getElementById('try-one');el?.setAttribute('tabindex','-1');el?.focus({preventScroll:true});el?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}}>Try a heatwave</a>
              <A href="/demo?whole=1&case=heat" cls="btn outline">Practice farm</A>
              <A href="/demo" cls="watch8">
                Watch the film · 2:03
              </A>
            </div>
          </div>
        </div>
        <button
          className="bella-pin"
          aria-label="Preview Bella’s health record"
          onClick={() => open(<SampleRecord />)}
        >
          <span>
            <PixelHeart />
          </span>
          <span>
            <b>Bella</b>
            <small>COW-001</small>
          </span>
          <svg
            className="calloutTip"
            aria-hidden="true"
            shapeRendering="crispEdges"
            viewBox="0 0 11 6"
            width="33"
            height="18"
          >
            <path fill="var(--edge)" d="M0 0h11v2H9v2H7v2H4V4H2V2H0Z" />
            <path fill="var(--paper)" d="M1 0h9v1H8v2H6v1H5V3H3V1H1Z" />
          </svg>
        </button>
      </section>
      <Week14/>
      <Teaser/>
      <section className="wrap featureRow">
        {features.map(([t, desc, href, n]) => (
          <A key={t} href={href}>
            <Sprite n={n} size={80} />
            <div>
              <h2>{t}</h2>
              <p>{desc}</p>
            </div>
          </A>
        ))}
      </section>
      <section className="wrap clPromo">
        <Sprite n={6} size={87} />
        <div>
          <Eyebrow>For veterinary practices</Eyebrow>
          <h2>Who calls after the visit?</h2>
          <p>Assign the callback, schedule a retry and see the outcome in one place.</p>
        </div>
        <A cls="btn primary" href="/demo?clinic=1">
          Try the clinic desk →
        </A>
      </section>
      <OneIntro section />
      <Discover />
      <Showcase />
      <How />
      <People />
      <Pricing embedded />
      <FAQ />
    </main>
  )
}
const storySteps = [
  {
    title: 'A change at feeding time',
    by: 'James Miller · Farmer',
    copy: 'Bella was less active than usual at morning feeding. I recorded the change alongside her previous weight checks.',
    icon: NotebookPen,
  },
  {
    title: 'Preparing for the visit',
    by: 'HERDORA Assistant · Guided demo',
    copy: 'James adds when the change began and describes Bella’s appetite, water intake and movement. He can review every answer before sharing the summary.',
    icon: ClipboardList,
  },
  {
    title: 'A shared veterinary record',
    by: 'Dr. Maya Chen · Demo veterinarian',
    copy: 'James requests a visit and shares Bella’s record. Maya can review the history, ask questions and document her own findings.',
    icon: Stethoscope,
  },
  {
    title: 'A reminder back on the farm',
    by: 'Green Valley Livestock Farm',
    copy: 'James sees Maya’s next steps in Bella’s timeline. A dated reminder stays on his dashboard until he records the follow-up.',
    icon: CalendarCheck,
  },
]
function SampleRecord() {
  const { run, busy } = useApp()
  return (
    <>
      <div className="row">
        <Sprite n={3} size={78} />
        <div>
          <h2>Bella’s health record</h2>
          <small>COW-001 · Holstein Friesian · Demo</small>
        </div>
      </div>
      <div className="storyline">
        {storySteps.map(({ icon: Icon, title, by, copy }) => (
          <article key={title}>
            <Icon />
            <div>
              <b>{title}</b>
              <small>{by}</small>
              <p>{copy}</p>
            </div>
          </article>
        ))}
      </div>
      <Btn
        disabled={busy}
        click={() => run('demo', { role: 'farmer' }, (r) => '/farmer/animals/' + r.animals[0].id)}
      >
        {busy ? 'Opening…' : 'Open Bella’s demo profile'}
      </Btn>
    </>
  )
}
function Showcase() {
  const { open, run, busy } = useApp()
  const [step, select] = useState(0)
  const detail = storySteps[step]
  return (
    <section className="soft">
      <div className="wrap block split">
        <div>
          <Eyebrow>Green Valley demo</Eyebrow>
          <h2 className="big">Follow Bella’s care from the farm to the vet.</h2>
          <p>
            A note in a pocketbook, a phone call and a paper vaccination card can tell three
            different parts of the same story. HERDORA keeps them together for the next person
            caring for Bella.
          </p>
          <Btn click={() => open(<DemoOptions />)}>Choose a demo role</Btn>
        </div>
        <div className="preview careStory">
          <div className="row">
            <Sprite n={3} size={85} />
            <div className="grow">
              <h2>Bella</h2>
              <small>COW-001 · Holstein Friesian</small>
            </div>
            <Tag>Demo</Tag>
          </div>
          <div className="storySteps">
            {storySteps.map(({ title, icon: Icon }, i) => (
              <button key={title} onClick={() => select(i)} aria-pressed={i === step}>
                <Icon size={19} />
                {['Observation', 'Intake', 'Consultation', 'Follow-up'][i]}
              </button>
            ))}
          </div>
          <div className="storyDetail" aria-live="polite">
            <h3>{detail.title}</h3>
            <small>{detail.by}</small>
            <p>{detail.copy}</p>
          </div>
          <button
            className="deepLink"
            disabled={busy}
            onClick={() =>
              run('demo', { role: step === 2 ? 'vet' : 'farmer' }, (r) =>
                step === 2
                  ? '/vet/appointments'
                  : step === 1
                    ? '/farmer/assistant?animal=' + r.animals[0].id
                    : step === 3
                      ? '/farmer/notifications'
                      : '/farmer/animals/' + r.animals[0].id,
              )
            }
          >
            <Play size={16} fill="currentColor" />
            {busy
              ? 'Opening…'
              : [
                  'Open Bella’s profile',
                  'Try guided intake',
                  'Open vet requests',
                  'See care reminders',
                ][step]}
          </button>
        </div>
      </div>
    </section>
  )
}
function People() {
  return (
    <section className="wrap audiences">
      <article>
        <Tractor />
        <h2>For farmers</h2>
        <p>
          Find an animal by ear tag, record a change on the spot and bring the whole history to your
          next visit.
        </p>
        <A href="/farmers">Explore farm tools</A>
      </article>
      <article>
        <Stethoscope />
        <h2>For veterinarians</h2>
        <p>
          Review a shared record before accepting a visit. Add findings and a dated plan the farmer
          can act on.
        </p>
        <A href="/veterinarians">Explore veterinary tools</A>
      </article>
    </section>
  )
}
function FAQ() {
  return (
    <section className="wrap block split questions">
      <div>
        <Eyebrow>FAQ</Eyebrow>
        <h2 className="big">Common questions</h2>
        <p>
          Have another question? <A href="/contact">Contact HERDORA</A>
        </p>
      </div>
      <div>
        {[
          [
            'What animals can I register?',
            'Start with cattle and sheep. Assign each animal a farm ID and group. You can add missing details like weight or breed later.',
          ],
          [
            'Who can see an animal’s history?',
            'Your farm owns the record. A booking authorizes the selected vet to review that animal’s records and documents. You can end sharing for a completed visit from Appointments. Practice staff see scheduling details. Staff with scheduling permission can manage callbacks without opening clinical notes.',
          ],
          [
            'Does the assistant give medical advice?',
            'No. HERDORA Assistant currently uses a guided questionnaire to organize your answers. A small on-device model can suggest observation categories. You choose what to save. It cannot diagnose or prescribe. For urgent concerns, contact a local veterinarian immediately.',
          ],
          [
            'Is a requested visit confirmed?',
            'A request reserves a time for review. Check Appointments for acceptance, an alternate time or a decline. Demo veterinarians are fictional.',
          ],
          [
            'Can I try HERDORA without paying?',
            'Yes. Choose “Try the demo” to open a private sample farm. The prices are illustrative, checkout is simulated and no card details are collected.',
          ],
          [
            'Can I use the site for real consultations?',
            'Use fictional information during evaluation. Demo visits offer a local camera preview only. Confirmed virtual visits between separate accounts support peer video where network and camera permissions allow. Professional verification, local licensing, consent and limits on remote care require review before a real-world launch.',
          ],
        ].map(([question, answer]) => (
          <details key={question}>
            <summary>
              {question}
              <Plus size={20} />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
function How() {
  return (
    <section className="wrap block">
      <Eyebrow>How it works</Eyebrow>
      <h2 className="big">From first record to follow-up</h2>
      <div className="cols">
        {[
          [
            'Set up your farm',
            'Register your farm, add cattle and sheep and organise them by herd.',
          ],
          [
            'Plan a visit',
            'Organize observations with HERDORA Assistant, choose a vet and request a visit.',
          ],
          [
            'Keep track of care',
            'Review consultation notes and see when vaccinations and follow-ups are due.',
          ],
        ].map(([title, copy], i) => (
          <div key={title}>
            <Sprite n={[2, 6, 1][i]} />
            <h3>{title}</h3>
            <p>{copy}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
const info: Row = {
  platform: [
    'One record for every animal',
    'Keep health events in order, schedule visits and share the right history with the vet you choose. Explore the platform using a private sample farm.',
  ],
  farmers: [
    'Your herd, one animal at a time.',
    'See who needs attention today. Record weight, breeding events, treatments and vaccinations alongside your vet’s notes.',
  ],
  veterinarians: [
    'A clearer picture before each visit.',
    'Review the animal’s history, manage availability and document your assessment and next steps in the same workspace. Practices can coordinate bookings and assign follow-up calls to the front desk or the attending vet.',
  ],
  about: [
    'Better Veterinary Care. Healthier Herds. Smarter Farming.',
    'A livestock health concern can mean a long drive, a pile of paper records and several calls to coordinate a visit. HERDORA brings the farmer and the veterinarian together around the animal’s history.',
  ],
  privacy: [
    'How we handle your records',
    'Farm plans, map revisions and decisions are kept in Supabase. Farm owners and managers can see the saved locations. The private map needs no external layer. Selecting a Mapbox layer sends the area and device network information to Mapbox. Searches and directions share your query or route points. A forecast request sends rounded coordinates to MET Norway. Owners can save water outlooks for comparison with later counts. A plan export includes the water source name. Morning Rounds can send numerical totals and scenario settings for ranking. Valid rankings are cached for one hour per farm. FreeAI priority reviews share categories, counts, goals, regional guidance, forecast highs and spending trends. An owner can opt into a daily priority review on this device and turn it off on Home. The farm owner confirms changes separately. Account and farm details, care records, messages, attachments and photos are stored on the server. Field notes are encrypted on your device until synced or cleared. Sending a herd review shares selected observations with a single vet until withdrawn. Pilot contact details are stored for follow-up. Farmers choose which animals to share through a booking. New bookings share that animal’s history with the selected vet through the visit and for up to 30 days afterwards. Cancelled and declined requests lose access. You can end sharing after completion in Appointments. Older visits may require manual withdrawal. Each visit grants access separately. Appointment details and messages are retained. Practice staff see scheduling details for visits assigned to their practice. Scheduling staff and the assigned vet can share a callback history with due dates, ownership and contact outcomes. Clinical notes are excluded from the desk. Demo profiles are fictional and private to your workspace. Use sample data during evaluation. Cashbook entries and farm tasks remain on your account. A quote shares your farm name, quantity and message with that supplier. If you opt into cloud planning, the provider receives your current question with recognized animal names, tags, emails and long numbers masked. It may also receive a topic label from the last question. Masking can miss personal details. No stored notes or previous messages are sent. Avoid identifying information. Your browser may use an external speech service. If you save an animal or budget in One memory, it stays private to your account and current farm until you clear it. Forget all also removes your One questions for this farm. Saved simulations are private to you. Stock counts are shared with farm managers. One keeps up to eight questions, summaries and related selections for the active farm and session. They expire after 30 minutes and are removed on later use or session deletion. Clear history removes them immediately. Farm workers see animal histories. Managers can also access financial and care records. Drafts expire after ten minutes and are cleaned up on later previews. Settings offers a data export and a manually reviewed deletion request.',
  ],
}
function Info({ route }: any) {
  const { open } = useApp()
  const [title, copy] = Object.hasOwn(info, route)
    ? info[route]
    : ['Page unavailable', 'Use the navigation to return to the platform.']
  return (
    <main>
      <div className="wrap block intro">
        <Sprite n={route === 'veterinarians' ? 6 : route === 'farmers' ? 2 : 3} size={100} />
        <h1>{title}</h1>
        <p>{copy}</p>
        <div className="row">
          <A
            href={
              route === 'privacy'
                ? '/contact'
                : route === 'veterinarians'
                  ? '/register?role=vet'
                  : '/register'
            }
            cls="btn primary"
          >
            {route === 'privacy' ? 'Contact us' : 'Get started'}
          </A>
          <Btn cls="secondary" click={() => open(<DemoOptions />)}>
            <Play size={16} />
            Try the demo
          </Btn>
        </div>
      </div>
      {route !== 'privacy' && (
        <>
          <Showcase />
          <How />
          <section className="wrap trust">
            <ShieldCheck />
            <div>
              <h2>Who sees your records?</h2>
              <p>
                Only approved professional accounts can receive real requests. Demo vets are
                labelled. Booking gives the chosen vet access to that animal’s history. Access to
                messages requires a signed-in participant. The vet writes the clinical assessment.
              </p>
              <A href="/privacy">Read about privacy</A>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
function Pricing({ embedded = false }) {
  const { d, m, open } = useApp()
  return (
    <div className={embedded ? 'soft' : ''}>
      <section className="wrap block">
        <Eyebrow>Pricing</Eyebrow>
        <h2 className="big">Start with a free farm.</h2>
        <p>
          Farm basics stay free. Paid plans are proposals in USD. Simulated checkout does not charge you.
        </p>
        <div className="clOffers">
          <article>
            <h3>Farm basics</h3>
            <strong>
              $0 <small>today</small>
            </strong>
            <p>Keep animal records, set reminders, ask HERDORA One and request supplier quotes.</p>
            <A
              cls="btn secondary"
              href={m.role === 'farmer' ? '/farmer/dashboard' : '/register?role=farmer'}
            >
              {m.role === 'farmer' ? 'Open my farm' : 'Start a farm'}
            </A>
          </article>
          <article>
            <h3>Veterinary practice</h3>
            <strong>
              ${d.plans.Practice} <small>/ month proposed</small>
            </strong>
            <p>
              Schedule team visits, hand callbacks to the vet or front desk and export follow-up
              counts.
            </p>
            <div className="row">
              <A
                cls="btn primary"
                href={m.role === 'practice' ? '/practice/callbacks' : '/demo?clinic=1'}
              >
                {m.role === 'practice' ? 'Open callback desk' : 'Try the clinic demo'}
              </A>
              {m.role !== 'practice' && <A href="/register?role=practice">Create a practice</A>}
            </div>
          </article>
        </div>
        {embedded ? (
          <A cls="btn secondary" href="/pricing">
            Compare plans and estimate clinic costs
          </A>
        ) : (
          <>
            <ClinicValue />
            <Economics13/>
            <details className="clTrials">
              <summary>All proposed plans and simulated checkout</summary>
              <div className="plans">
                {Object.keys(prices)
                  .slice(0, 4)
                  .map((plan, i) => (
                    <Panel key={plan}>
                      <h3>{plan}</h3>
                      <strong>
                        ${d.plans[plan]}
                        <small> / month</small>
                      </strong>
                      <p>
                        {
                          [
                            'For a first herd. Record animal profiles, health events and consultations.',
                            'For growing herds. Add group tracking, vaccination reminders and guided intake.',
                            'For larger farms. Review health trends, export your herd and track follow-ups.',
                            'For veterinary teams. Manage staff, client bookings and practice revenue.',
                          ][i]
                        }
                      </p>
                      {m.role === (i === 3 ? 'practice' : 'farmer') ? (
                        <Btn click={() => open(<Checkout plan={plan} />)}>Select {plan}</Btn>
                      ) : (
                        <A
                          cls="btn secondary"
                          href={
                            '/register?role=' + (i === 3 ? 'practice' : 'farmer') + '&plan=' + plan
                          }
                        >
                          Select {plan}
                        </A>
                      )}
                    </Panel>
                  ))}
              </div>
              <p className="fine">
                Proposed business reports cost USD {d.plans.Vet} for independent vets and USD{' '}
                {d.plans.Supplier} for suppliers per month. We model a {d.plans.Commission}% fee on
                completed paid visits and {d.plans.MarketFee}% on completed supply orders. Refunded
                transactions are excluded.{' '}
                <A href="/register?role=supplier">Register as a supplier</A>.
              </p>
            </details>
          </>
        )}
      </section>
      {!embedded && <ValueTest />}
      {!embedded && (
        <section className="wrap block modelBox">
          <div>
            <Eyebrow>Business model</Eyebrow>
            <h2>When does a sale cover its costs?</h2>
            <p>
              We’re exploring subscriptions for veterinary teams and suppliers. This illustration
              shows why a sales fee can fall short once processing, refunds and support are
              included.
            </p>
            <p>Adjust the numbers to see the effect on 100 orders. No money changes hands.</p>
          </div>
          <MarginTest />
        </section>
      )}
      {!embedded && <FAQ />}
    </div>
  )
}
function ContactPage() {
  const { run } = useApp(),
    [ok, set] = useState(false)
  return (
    <div className="wrap block narrow">
      <Panel title="Contact HERDORA">
        <p>
          Send a message to the site administrator. For urgent concerns, contact a local
          veterinarian directly.
        </p>
        {ok ? (
          <Tag>Message saved to the administrator’s inbox</Tag>
        ) : (
          <Form
            cls="stack"
            button="Send message"
            submit={async (p: Row) => {
              if (await run('contact', p)) set(true)
            }}
          >
            <Field name="email" type="email" label="Your email" />
            <Field name="body" label="Message" type="area" maxLength={2500} />
          </Form>
        )}
      </Panel>
    </div>
  )
}

export { Public }
