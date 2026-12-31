import { useState } from 'react'
import { A, useApp, Sprite } from './ui'
import { MapPin, ArrowRight, Sparkles } from 'lucide-react'
import { areas } from '../lib/insights'

const sites = [
  [
    'Water reserve',
    'The pump is due for a check. Compare the seven-day water estimate with the volume in storage.',
    '22,25',
  ],
  [
    'East meadow',
    'The dairy herd uses this paddock. Check where shade and drinking water are available before turnout.',
    '66,35',
  ],
  [
    'Feed store',
    'Open the ration plan, estimate the next delivery and compare supplier quotes.',
    '42,70',
  ],
  [
    'Vet visit',
    'A follow-up is due. Collect the latest observations and decide which animal records to share.',
    '79,75',
  ],
]
export function Teaser({ full = false }: { full?: boolean }) {
  const [k, choose] = useState(0),
    [place, set] = useState('UAE')
  const { m, go, flash } = useApp()
  const [busy, lock] = useState(false)
  async function start() {
    if (m.id && !m.scope)
      return go(m.role === 'farmer' ? '/farmer/atlas' : '/' + m.role + '/dashboard')
    lock(true)
    try {
      const r = await fetch('/api?practice=1', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'demo', role: 'farmer' }),
      })
      if (!r.ok) throw Error()
      go('/farmer/atlas?practice=1')
    } catch {
      flash('Unable to start the practice farm. Try again.')
    } finally {
      lock(false)
    }
  }
  return (
    <section className="h11 wrap showcase11">
      <div className="show11">
        <div className="briefdemo">
          <span className="nlabel">✦ HERDORA Atlas · interactive preview</span>
          {full ? <h1>Put your farm on the map.</h1> : <h2>One farm. Four decisions.</h2>}
          <p>Pick a pin to see how HERDORA One connects a place on the farm to a decision.</p>
          <label>
            Try a region
            <select value={place} onChange={(e) => set(e.target.value)}>
              {['UAE', 'Pakistan', 'UK', 'Australia', 'USA'].map((x) => (
                <option key={x} value={x}>
                  {areas[x][0]}
                </option>
              ))}
            </select>
          </label>
          <div className="nfocus" aria-live="polite">
            <span className="nlabel">
              <Sparkles size={16} /> Copilot · {sites[k][0]}
            </span>
            <p>{sites[k][1]}</p>
            <small>{areas[place][5]}</small>
          </div>
          <div className="nrow">
            <button className="btn primary" disabled={busy} onClick={start}>
              Open {m.id && !m.scope ? 'workspace' : 'the Atlas demo'} <ArrowRight size={16} />
            </button>
            <A cls="nlink" href="/one">
              Meet Copilot →
            </A>
          </div>
          <small>
            Illustrative farm and regional prompts. The demo uses fictional records. Live maps are
            optional.
          </small>
        </div>
        <div className="mapdemo">
          <div className="mapscene">
            <svg viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <pattern
                  id="plants11"
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(22)"
                >
                  <rect width="6" height="6" fill="#92b55c" />
                  <rect width="3" height="6" fill="#a7c76d" />
                </pattern>
              </defs>
              <path fill="#bacf7b" d="M0 0H100V90H0Z" />
              <path d="M0 0H57L49 41L0 48Z" fill="#81b577" />
              <path d="M57 0H100V56L48 40Z" fill="url(#plants11)" />
              <path d="M0 53L41 46L63 90H0Z" fill="#dfc573" />
              <path d="M47 46L100 59V90H68Z" fill="#96ba66" />
              <path
                d="M-5 52L41 44L46 44L105 58M37 102L48 41L57 -4"
                stroke="#826941"
                strokeWidth="6"
                fill="none"
              />
              <path
                d="M-5 52L41 44L46 44L105 58M37 102L48 41L57 -4"
                stroke="#fff1bc"
                strokeWidth="4"
                fill="none"
              />
              <path
                d="M9 0V10H14V15H24V25H31V31H24V38H13V32H9V24H4V17H0V0Z"
                fill="#78bdd2"
                stroke="#508e9a"
                strokeWidth="1.2"
              />
              <path d="M9 15H14M20 24H25M12 29H18" stroke="#dbfbfd" strokeWidth=".8" />
              <path
                d="M12 7H48L41 38L9 42ZM59 8L94 11V48L52 38Z"
                fill="none"
                stroke="#fff5bc"
                strokeDasharray="2 1"
                strokeWidth=".7"
              />
              <path fill="#a55d36" stroke="#623820" strokeWidth="1" d="M18 65L29 56L40 65V76H18Z" />
              <path stroke="#f6e0b6" strokeWidth="2" d="M15 66L29 54L43 66" fill="none" />
              <path fill="#5d3827" d="M25 76V67H33V76Z" />
            </svg>
            <div className="cow11">
              <Sprite n={3} size={55} />
            </div>
            {sites.map(([label, , xy], i) => (
              <button
                key={label}
                aria-label={label}
                aria-pressed={i === k}
                style={{ left: xy.split(',')[0] + '%', top: xy.split(',')[1] + '%' }}
                onClick={() => choose(i)}
              >
                <MapPin size={18} />
                {i + 1}
              </button>
            ))}
            <b>{sites[k][0]}</b>
          </div>
          <div className="nrow">
            {sites.map(([lbl], i) => (
              <button className="nchip" aria-pressed={i === k} onClick={() => choose(i)} key={lbl}>
                {i + 1} · {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
export function Plans() {
  const { d } = useApp()
  return (
    <section className="h11">
      <div className="plans11">
        {[
          ['Free', '$0', 'Animal records, local Copilot tools and a farm map.'],
          [
            'Starter',
            '$' + d.plans.Starter,
            'Track animal profiles, health events and consultations.',
          ],
          ['Growth', '$' + d.plans.Growth, 'Group tracking, reminders and guided intake.'],
          [
            'Professional',
            '$' + d.plans.Professional,
            'Review herd trends, export records and monitor follow-ups.',
          ],
        ].map(([name, value, copy]) => (
          <article className="ncard" key={name}>
            <b className="nlabel">{name}</b>
            <h2>
              {value}
              {value.startsWith('$') && <small> / month</small>}
            </h2>
            <p>{copy}</p>
            <A cls="nlink" href={name === 'Free' ? '/register?role=farmer' : '/contact'}>
              {name === 'Free' ? 'Start free' : 'Enquire'} →
            </A>
          </article>
        ))}
      </div>
      <small>
        Proposed farmer pricing in USD. Paid plans are under evaluation. No payment is taken.
      </small>
    </section>
  )
}
export function Info11({ route }: { route: string }) {
  return (
    <main className="wrap h11 showcase11">
      {route === 'terms' ? (
        <>
          <h1>Using HERDORA</h1>
          <p>
            Use only records and images you have permission to manage. Protect your account and
            review access before inviting colleagues or sharing care histories.
          </p>
          <h2>Decisions stay with you</h2>
          <p>
            HERDORA supports record keeping and planning. Ask a veterinarian about care decisions.
            AI rankings, forecasts, road routes, map areas and cost scenarios can be incomplete or
            wrong. Verify important details independently.
          </p>
          <h2>Optional services</h2>
          <p>
            Cloud planning, maps and weather use external providers. Limits may change. The demo is
            for fictional data. Checkout is a simulation.
          </p>
          <A href="/privacy">Read the privacy notice →</A>
        </>
      ) : (
        <>
          <span className="nlabel">HERDORA for teams</span>
          <h1>Keep each farm’s work in its own workspace.</h1>
          <p>
            Invite managers and workers, review changes and coordinate visits with your clinic. Keep
            private records separate across farms.
          </p>
          <Plans />
          <A cls="btn primary" href="/contact">
            Talk about your operation
          </A>
        </>
      )}
    </main>
  )
}
