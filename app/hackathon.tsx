'use client'
import { practiceLink } from './practice-links'
import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Clapperboard,
  Film,
  Download,
  Layers3,
  NotebookText,
  ClipboardList,
  Truck,
  BookOpen,
  Pause,
  Printer,
  FileText,
  SkipBack,
  SkipForward,
  Repeat2,
} from 'lucide-react'
import { A, Btn, Logo, useApp, roles, menus, icons, Sprite, titles } from './ui'
import { sample, defaults, simulate } from '../lib/models'
import { script, demoScenes as scenes } from './demo-scenes'
const stamp = (i: number) => Math.floor(i / 60) + ':' + String(i % 60).padStart(2, '0')
const labels: Record<string, string> = {
  callbacks: 'Assign a follow-up to the desk or vet and record the result.',
  dashboard: 'See today’s work and recent activity.',
  one: 'Ask by voice or text, set private preferences and review proposed actions.',
  twin: 'Model inventory, herd size, cost, delivery delays and reserves. Save scenarios or export a CSV.',
  forecast: 'Inspect nine weeks of observations and past forecast errors.',
  herd: 'Search by name or tag. Open photos, groups, weights and care timelines.',
  tasks: 'Plan and complete checks, visits and follow-ups.',
  market: 'Browse listings, compare quotes and review orders.',
  cashbook: 'Log expenses and income. Compare feed spending across periods.',
  farms: 'Switch farms, invite workers and assign manager permissions. Registered farms only.',
  veterinarians: 'Compare vets by service, availability and fee.',
  appointments: 'Manage requests, changes and upcoming visits.',
  intelligence: 'Compare groups and review selected observations with a vet.',
  'health-records': 'Trace observations, supporting files, corrections and follow-ups.',
  vaccinations: 'See vaccinations and due dates.',
  treatments: 'Review treatment records and care history.',
  consultations: 'Review visits, calls, notes and next steps.',
  assistant: 'Use guided intake to organise a concern for a vet.',
  notifications: 'Catch up on activity and due dates.',
  billing: 'Explore proposed plans and simulated checkout.',
  settings: 'Update the workspace and review account controls.',
  business: 'Explore the proposed reporting plan and sample activity.',
  patients: 'Open the records shared for your patients.',
  availability: 'Set working hours and booking capacity.',
  messages: 'Follow conversations connected to an appointment.',
  earnings: 'Review consultation fees and earnings.',
  profile: 'Keep professional details up to date.',
  team: 'Coordinate veterinarians and scheduling roles.',
  clients: 'Browse the practice’s client list.',
  analytics: 'Inspect team activity and practice revenue.',
  users: 'Manage sample user accounts and access.',
  practices: 'Review practice accounts.',
  subscriptions: 'Inspect plan and subscription status.',
  reports: 'Review platform, marketplace and One activity.',
  field: 'Set up private offline field notes on this device. Use sample data.',
}
const roleInfo: Record<string, string> = {
  farmer: 'Follow the case from the first field note to the next check.',
  vet: 'Review authorised histories, manage visits and document care.',
  practice: 'Schedule visits, assign callbacks and track client follow-ups.',
  supplier: 'Manage listings, enquiries, quotes and orders.',
  admin: 'Inspect the sample platform and its access controls.',
}
type Visit = (dest: string) => void
function Catalogue({ visit }: { visit: Visit }) {
  const { busy, d } = useApp()
  const [role, choose] = useState('farmer')
  const routes = [...menus[role].split(' '), ...(role === 'farmer' ? ['field'] : [])]
  return (
    <section id="features" className="hdCatalogue">
      <div className="hdSpread">
        <h2>Explore every workspace</h2>
        <A href="/ar">العربية</A>
      </div>
      <div className="hdRoles">
        {Object.keys(roles).map((r, i) => (
          <button key={r} onClick={() => choose(r)} aria-pressed={role === r}>
            <Sprite n={[3, 6, 8, 2, 1][i]} size={44} />
            {r === 'admin' ? 'Admin' : roles[r]}
          </button>
        ))}
      </div>
      <p>
        {roleInfo[role]}{' '}
        {role === 'farmer' ? 'The team invitation screen requires a registered farm.' : ''}
      </p>
      <div className="hdList">
        {routes.map((key) => {
          const Icon = icons[key] || NotebookText
          const seller = role === 'supplier' && key === 'dashboard',
            admin = role === 'admin'
          const label =
            key === 'field'
              ? 'Offline field notes'
              : seller
                ? 'Catalogue & orders'
                : admin && key === 'veterinarians'
                  ? 'Vet reviews'
                  : key === 'one'
                    ? 'One Advanced'
                    : titles[key]
          const detail =
            admin && key === 'veterinarians'
              ? 'Review professional profiles and their status.'
              : admin && key === 'market'
                ? 'Review listings and fees for new quotes.'
                : seller
                  ? 'Publish sample products and answer quote and order requests.'
                  : labels[key]
          return (
            <button
              key={key}
              disabled={busy || !d.loaded}
              onClick={() => visit(key === 'field' ? 'field' : role + '/' + key)}
            >
              <Icon size={22} />
              <span>
                <b>{label}</b>
                <small>{detail}</small>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
function Challenge({ visit }: { visit: Visit }) {
  const { busy, d } = useApp()
  const [delay, change] = useState(10)
  const day = '2026-12-27'
  const sim = simulate(sample(day), 73, day, { ...defaults, delivery: 3600, delay })
  return (
    <section className="hdLab">
      <div>
        <div className="hdLabel">
          <Truck size={21} />
          Try the digital twin
        </div>
        <h2>Will the hay arrive in time?</h2>
        <p>
          Green Valley has 2,880 kg left and uses 240 kg daily. A 3,600 kg shipment normally takes
          five days. Change the delay to test the first delivery.
        </p>
        <button
          className="hdGo"
          disabled={busy || !d.loaded}
          onClick={() => visit('farmer/twin?delay=' + delay + '&delivery=3600')}
        >
          Open this scenario
        </button>
      </div>
      <div className="hdCalc">
        <div className="hdSpread">
          <label htmlFor="late">Extra delay</label>
          <strong>
            {delay} {delay === 1 ? 'day' : 'days'}
          </strong>
        </div>
        <input
          type="range"
          min={0}
          max={15}
          id="late"
          value={delay}
          onChange={(e) => change(+e.target.value)}
        />
        <div className="hdBars" aria-hidden="true">
          {Array.from({ length: 20 }, (_, i) => (
            <i key={i} className={i >= sim.lead ? 'beyond' : i >= sim.cover ? 'empty' : ''} />
          ))}
        </div>
        <div className="hdSpread">
          <small>Today</small>
          <small>Feed lasts 12 days</small>
          <small>Day 20</small>
        </div>
        <output aria-live="polite">
          <b>
            {sim.shortage
              ? sim.shortage.toLocaleString('en-US') + ' kg short'
              : 'No gap before delivery'}
          </b>
          Delivery on day {sim.lead} · {Math.max(0, sim.lead - sim.cover)} days without stock
        </output>
      </div>
    </section>
  )
}

export function Hackathon() {
  const { m, d, busy, run, go, open, flash, params } = useApp()
  const ref = useRef<HTMLVideoElement>(null),
    list = useRef<HTMLDivElement>(null)
  const [step, set] = useState(0),
    [started, start] = useState(false),
    [playing, play] = useState(false),
    [notes, toggle] = useState(false),
    [broken, issue] = useState(false)
  const [until, stop] = useState(false)
  const [done, finish] = useState(false)
  const held = useRef(false)
  const queuePlay = useRef(false)
  const [ready, markReady] = useState(false)
  const [stream, setStream] = useState<string>()
  // Some static hosts return an entire 200 response to a range request.
  // Buffer the light web copy once so the player can seek to every chapter.
  useEffect(() => {
    if (!started) return
    const cancel = new AbortController()
    let local = ''
    fetch('/herdora-preview.mp4', { signal: cancel.signal })
      .then(async (response) => {
        if (!response.ok) throw Error('Preview unavailable')
        const video = await response.blob()
        if (cancel.signal.aborted) return
        local = URL.createObjectURL(video.slice(0, video.size, 'video/mp4'))
        setStream(local)
      })
      .catch(() => {
        if (!cancel.signal.aborted) setStream('/herdora-demo.mp4')
      })
    return () => {
      cancel.abort()
      if (local) URL.revokeObjectURL(local)
    }
  }, [started])
  const seek = useRef<number | null>(null)
  const current = scenes[step],
    live = m.id && !m.scope
  function jump(i: number, auto = true, hold = false) {
    const v = ref.current
    if (!v) return
    const n = Math.max(0, Math.min(scenes.length - 1, i))
    if (!auto) v.pause()
    const target = 9 * n + (auto ? 0.05 : hold ? 7.7 : 1.45)
    queuePlay.current = auto && v.readyState < 1
    if (v.readyState >= 1) {
      seek.current = null
      v.currentTime = target
    } else {
      seek.current = target
      v.preload = 'auto'
    }
    held.current = hold
    set(n)
    finish(false)
    start(true)
    if (auto && !queuePlay.current)
      v.play().catch((e) => {
        if (e.name !== 'AbortError') flash('Use the video controls to play this chapter.')
      })
  }
  useEffect(() => {
    const n = Number(params.get('chapter') || 0)
    if (Number.isInteger(n) && n > 0 && n <= scenes.length) jump(n - 1, false)
  }, [])
  useEffect(() => {
    const el = list.current,
      sel = el?.children[step] as HTMLElement
    if (el && sel) {
      if (sel.offsetTop < el.scrollTop) el.scrollTop = sel.offsetTop
      else if (sel.offsetTop + sel.offsetHeight > el.clientHeight + el.scrollTop)
        el.scrollTop = sel.offsetTop + sel.offsetHeight - el.clientHeight
    }
  }, [step])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement)?.closest('input,textarea,select,video,dialog,[contenteditable]')
      )
        return
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        jump(step + (e.key === 'ArrowRight' ? 1 : -1))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [step])
  function visit(dest: string) {
    queuePlay.current = false
    ref.current?.pause()
    if (dest === 'pricing#model') return go('/pricing#model')
    if (dest === 'farmer/farms') {
      open(
        <div className="stack">
          <h2>Farms & team</h2>
          <p>
            Owners can manage multiple farms and invite registered farmers. Managers can review
            care, records and expenses. Workers can add observations and finish assigned tasks.
            Invitations stay disabled in the sample farm.
          </p>
          <A cls="btn primary" href={live && m.role === 'farmer' ? '/farmer/farms' : '/farmers'}>
            {live && m.role === 'farmer' ? 'Open team settings' : 'About farmer accounts'}
          </A>
        </div>,
      )
      return
    }
    if (live) {
      open(
        <div className="stack">
          <h2>Keep your records separate</h2>
          <p>
            Your current browser is signed into a real workspace. To try the fictional farm while
            staying signed in, open this demo in a private window. You can watch every chapter here.
          </p>
          <button
            className="hdGo"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + '/demo')
                flash('Demo link copied')
              } catch {
                flash('Copy the address from your browser.')
              }
            }}
          >
            Copy demo link
          </button>
          <A href={'/' + m.role + '/dashboard'}>My workspace</A>
        </div>,
      )
      return
    }
    const who = dest === 'field' ? 'farmer' : dest.split('/')[0]
    if (dest === 'field') {
      if (!(m.scope && m.role === who))
        run('demo', { role: 'farmer' }).then((r) => {
          if (r) location.assign(practiceLink('/field'))
        })
      else location.assign(practiceLink('/field'))
      return
    }
    if (m.scope && m.role === who) return go('/' + dest)
    run('demo', { role: who }, '/' + dest)
  }
  const explore = () => {
    queuePlay.current = false
    ref.current?.pause()
    document.getElementById('features')?.scrollIntoView()
  }
  return (
    <div className="hdPage">
      <header>
        <div className="hdWidth hdSpread">
          <Logo />
          <nav aria-label="Demo">
            <button onClick={explore}>All features</button>
            <A href="/demo?clinic=1">Clinic demo</A>
            <A href="/story?mode=pitch">Pitch deck</A>
            <button
              className="hdGo"
              disabled={busy || !d.loaded}
              onClick={() => visit(scenes[0][4])}
            >
              {live ? 'Sample farm' : busy ? 'Opening…' : 'Run Bella’s case'}
            </button>
          </nav>
        </div>
      </header>
      <main className="hdWidth">
        <div className="hdHead hdSpread">
          <div>
            <div className="hdLabel">
              <Clapperboard size={19} /> Hackathon demo · 2:06
            </div>
            <h1>A morning at Green Valley</h1>
          </div>
          <div className="hdActions">
            <button onClick={() => toggle(!notes)} aria-pressed={notes}>
              <NotebookText size={18} />
              {notes ? 'Hide speaker notes' : 'Speaker notes'}
            </button>
            <a href="/herdora-demo.mp4" download="HERDORA-Hackathon-Demo.mp4">
              <Download size={18} />
              MP4
            </a>
          </div>
        </div>
        <div className="hdStage">
          <div className="hdPlayer">
            <div className="hdPicture">
              <video
                ref={ref}
                controls={started}
                playsInline
                preload="metadata"
                src={stream}
                poster="/demo-cover.jpg"
                aria-label="Animated product walkthrough with music and on-screen text"
                onError={() => {
                  if (stream?.startsWith('blob:')) setStream('/herdora-demo.mp4')
                  else if (stream) issue(true)
                }}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget
                  markReady(true)
                  if (seek.current !== null) {
                    v.currentTime = seek.current
                    seek.current = null
                  }
                  if (queuePlay.current) {
                    queuePlay.current = false
                    v.play().catch((e) => {
                      if (e.name !== 'AbortError') flash('Press play to start this chapter.')
                    })
                  }
                }}
                onPlay={(e) => {
                  if (held.current) {
                    held.current = false
                    if (until && step < 13) {
                      set(step + 1)
                      e.currentTarget.currentTime = (step + 1) * 9 + 0.05
                    }
                  }
                  play(true)
                  start(true)
                  finish(false)
                }}
                onPause={() => play(false)}
                onEnded={() => finish(true)}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget
                  if (seek.current !== null) return
                  const index = Math.min(13, Math.floor(v.currentTime / 9))
                  if (
                    until &&
                    playing &&
                    !v.seeking &&
                    index === step + 1 &&
                    v.currentTime < index * 9 + 0.75
                  ) {
                    jump(step, false, true)
                    return
                  }
                  if (index !== step) set(index)
                }}
              >
                <track
                  kind="chapters"
                  src="/demo-chapters.vtt"
                  srcLang="en"
                  label="Demo chapters"
                />
              </video>
              {!started && !broken && (
                <button className="hdStart" onClick={() => jump(0)}>
                  <span>
                    <Play size={22} fill="currentColor" />
                    Play demo
                  </span>
                </button>
              )}
              {started && !ready && !broken && (
                <div className="hdLoading" role="status">
                  Loading the walkthrough…
                </div>
              )}
              {broken && (
                <div className="hdError">
                  <b>The player couldn’t load.</b>
                  <a href="/herdora-demo.mp4">Open the video file</a>
                  <button onClick={explore}>Explore features</button>
                </div>
              )}
            </div>
            <div className="hdControls">
              <button disabled={!step} aria-label="Previous chapter" onClick={() => jump(step - 1)}>
                <SkipBack size={19} />
              </button>
              <button
                aria-label={done ? 'Replay demo' : playing ? 'Pause demo' : 'Resume demo'}
                onClick={() => {
                  if (playing) ref.current?.pause()
                  else if (!ready) jump(step)
                  else if (!started || done) jump(0)
                  else ref.current?.play().catch(() => flash('Use the player controls to resume.'))
                }}
              >
                {playing ? <Pause size={20} /> : done ? <Repeat2 size={20} /> : <Play size={20} />}
              </button>
              <button
                disabled={step === 13}
                aria-label="Next chapter"
                onClick={() => jump(step + 1)}
              >
                <SkipForward size={19} />
              </button>
              <div className="hdCurrent">
                <small>Chapter {step + 1} of 14</small>
                <b>{current[0]}</b>
              </div>
              <button
                className="hdTry"
                disabled={busy || !d.loaded}
                onClick={() => visit(current[4])}
              >
                {current[5]}
              </button>
            </div>
          </div>
          <aside className="hdChapters">
            <div className="hdSpread">
              <b>Chapters</b>
              <button
                aria-pressed={until}
                title="Pause at the end of each chapter"
                onClick={() => stop(!until)}
              >
                {until ? 'Pause after each' : 'Continuous'}
              </button>
            </div>
            <div ref={list} className="hdScroll">
              {scenes.map(([name], i) => (
                <button
                  key={name}
                  aria-current={step === i ? 'step' : undefined}
                  onClick={() => jump(i)}
                >
                  <span>
                    {step === i ? (
                      <Play size={16} fill="currentColor" />
                    ) : (
                      String(i + 1).padStart(2, '0')
                    )}
                  </span>
                  {name}
                  <time>{stamp(9 * i)}</time>
                </button>
              ))}
            </div>
          </aside>
        </div>
        {notes && (
          <section className="hdNotes" aria-live="polite">
            <div className="hdSpread">
              <b>
                {current[0]} · {stamp(step * 9)}
              </b>
              <button
                onClick={() => {
                  ref.current?.pause()
                  window.print()
                }}
              >
                <Printer size={18} />
                Print all notes
              </button>
            </div>
            <p>
              <strong>“{script[step]}”</strong>
            </p>
            <p>{current[3]}</p>
          </section>
        )}
        <p className="hdFine">
          Separate practice farm · Fictional data and checkout · Resets at midnight UTC. Use the
          left and right keys to change chapters.
        </p>
        <Challenge visit={visit} />
        <Catalogue visit={visit} />
        <details className="hdText">
          <summary>
            <FileText size={20} />
            Full walkthrough and presenter notes
          </summary>
          {scenes.map(([name, a, b, n], i) => (
            <article key={name}>
              <h3>
                {stamp(9 * i)} · {name}
              </h3>
              <p>
                {a} {b}
              </p>
              <p>{n}</p>
            </article>
          ))}
        </details>
        <footer className="hdSpread">
          <A href="/demo?clinic=1">Try the clinic handoff →</A>
          <A href="/trailer">
            <Film size={19} />
            Launch film
          </A>
          <A href="/pricing#model">
            <Layers3 size={19} />
            Pricing lab
          </A>
          <A href="/story">
            <BookOpen size={19} />
            Full pitch
          </A>
          <A href="/privacy">
            <ClipboardList size={19} />
            Privacy
          </A>
        </footer>
      </main>
      <section className="hdPrint">
        <h1>HERDORA · Demo notes</h1>
        {scenes.map(([name, , , n], i) => (
          <article key={name}>
            <b>
              {stamp(9 * i)} · {name}
            </b>
            <p>{script[i]}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
