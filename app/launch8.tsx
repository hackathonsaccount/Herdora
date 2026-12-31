'use client'
import { useRef, useState } from 'react'
import { A, Btn, useApp } from './ui'
import { roi, runway } from '../lib/economics'
import { money } from '../lib/farm'
export function LaunchFilm() {
  const { m, busy, run, go, d } = useApp()
  const video = useRef<HTMLVideoElement>(null)
  const [chapter, seek] = useState(0)
  const chapters: [string, number][] = [
    ['Heatwave',0], ['Reserve',9.45], ['Late delivery',20], ['Budget',35.3], ['Forecast',54.6],
    ['Bella',60], ['Atlas and One',80], ['Clinic pilot',101], ['Try it',115.9],
  ]
  const live = m.id && !m.scope
  const start = (dest: string) =>
    live
      ? go(m.role === 'farmer' ? dest : '/' + m.role + '/dashboard')
      : run('demo', { role: 'farmer' }, dest)
  return (
    <main className="wrap film8"><A href="/">← HERDORA</A>
      <div className="spread">
        <span className="sigLabel">HERDORA V14 · 02:03</span>
        <A href="/demo?whole=1&case=heat">Try a heatwave</A>
        <A href="/demo?tour=1">Full product tour · 2:06</A>
        <A href="/story?mode=pitch">View the pitch</A>
      </div>
      <h1>Will the tank last?</h1>
      <video
        ref={video}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
        aria-label="HERDORA One, water planning and clinic handoffs"
        controls
        playsInline
        preload="metadata"
        poster="/HERDORA-V14.jpg"
        src="/HERDORA-V14-Devpost.mp4"
      >
        <track label="English" kind="captions" srcLang="en" src="/HERDORA-V14-Devpost.vtt" default />
      </video>
      <div className="v9chapters" aria-label="Video chapters">
        {chapters.map(([label, time], i) => (
          <button
            key={label}
            aria-pressed={chapter >= time && chapter < (chapters[i + 1]?.[1] || 124)}
            onClick={() => {
              if (video.current) {
                video.current.currentTime = time
                video.current.play().catch(() => {})
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p>Animated examples and HERDORA product footage with AI narration. Farm records and prices are illustrative.</p>
      <div className="row">
        <A cls="btn primary" href="/demo?clinic=1">
          Assign a clinic callback
        </A>
        <a href="/HERDORA-V14-Devpost.mp4" download="HERDORA-V14-Devpost.mp4">
          Download film · 10.3 MB
        </a>
      </div>
      <div className="row">
        {live && m.role !== 'farmer' ? (
          <Btn click={() => start('')}>Open workspace</Btn>
        ) : (
          <>
            <Btn
              disabled={busy || !d.loaded}
              click={() => start(live ? '/farmer/one' : '/farmer/one?demo=case')}
            >
              {live ? 'Open One Advanced' : 'Run Bella’s case'}
            </Btn>
            <Btn
              disabled={busy || !d.loaded}
              cls="secondary"
              click={() => start('/farmer/forecast')}
            >
              Explore herd forecasts
            </Btn>
            <Btn
              disabled={busy || !d.loaded}
              cls="secondary"
              click={() => start('/farmer/twin?multi=1&delay=10')}
            >
              Try the digital twin
            </Btn>
          </>
        )}
      </div>
      <details>
        <summary>Read the story</summary>
        <p>
          Bella left feed in the trough. Poppy and Rosie had similar notes. One compares this week
          with the herd’s history, finds two visits already planned and helps the farmer prepare a
          reminder for Bella. One supplier can deliver hay two days sooner for $10 more. The farmer
          can test a separate bulk delivery delay in the twin. The ten-bale quote alone covers 200
          kg of a 720 kg gap.
        </p>
      </details>
    </main>
  )
}
const usd = (c: number) => money(c, 'USD')
function Inputs<T extends Record<string, number>>({
  state,
  update,
  labels,
}: {
  state: T
  update: (s: T) => void
  labels: Record<keyof T, string>
}) {
  return (
    <div className="duo8">
      {Object.keys(state).map((k) => (
        <label key={k}>
          {labels[k]}
          <input
            type="number"
            step={['cases', 'orders', 'start', 'acquired'].includes(k) ? 1 : 0.01}
            min={k === 'difference' ? -10000 : 0}
            max={k === 'churn' ? 100 : 100000}
            defaultValue={state[k]}
            onChange={(e) => {
              if (e.currentTarget.validity.valid && e.currentTarget.value)
                update({ ...state, [k]: Number(e.currentTarget.value) })
            }}
            onBlur={(e) => (e.currentTarget.value = String(state[k]))}
          />
        </label>
      ))}
    </div>
  )
}
export function ValueTest() {
  const { d } = useApp()
  const [x, sx] = useState({
    cases: 12,
    minutes: 10,
    hour: 15,
    orders: 3,
    difference: 5,
    fee: d.plans.Growth as number,
  })
  const [y, sy] = useState({
    start: 0,
    acquired: 5,
    churn: 4,
    monthly: d.plans.Practice as number,
    service: 15,
    acquisition: 110,
    overhead: 900,
  })
  const a = roi(x),
    r = runway(y),
    end = r[11],
    margin = y.monthly - y.service
  return (
    <section className="wrap block page8" id="model">
      <span className="sigLabel">PRICING LAB · USD</span>
      <h2>What would make HERDORA worth it?</h2>
      <p>
        Test two independent scenarios. All inputs are examples. Time saved, subscriber growth and
        pricing still need field testing.
      </p>
      <div className="forecastGrid">
        <article className="panel8">
          <h3>Farm return per month</h3>
          <Inputs
            state={x}
            update={sx}
            labels={{
              cases: 'Cases per month',
              minutes: 'Minutes saved per case',
              hour: 'Hourly time value',
              orders: 'Orders per month',
              difference: 'Saving per order',
              fee: 'Monthly fee',
            }}
          />
          <div className="line8" aria-live="polite">
            <b>
              {usd(a.net)} net value {a.percent !== null ? ' · ' + a.percent + '% ROI' : ''}
            </b>
            <p>
              {usd(a.time)} in time + {usd(a.delivery)} on orders less {usd(x.fee * 100)} in fees.{' '}
              {a.breakEven === null
                ? 'Time alone cannot cover the fee at these inputs.'
                : 'Break even by saving ' + a.breakEven + ' minutes per case.'}
            </p>
          </div>
          <small>
            Use zero for unproven savings. Enter a negative order saving to model an extra delivery
            charge. Time value is an estimate, even if cash spending stays the same.
          </small>
        </article>
        <article className="panel8">
          <h3>Practice subscriptions over 12 months</h3>
          <Inputs
            state={y}
            update={sy}
            labels={{
              start: 'Starting accounts',
              acquired: 'New accounts / month',
              churn: 'Monthly churn %',
              monthly: 'Price / account',
              service: 'Monthly cost / account',
              acquisition: 'Cost per new account',
              overhead: 'Monthly overhead',
            }}
          />
          <div className="line8" aria-live="polite">
            <b>{usd(end.cumulative)} year-one result</b>
            <p>
              Each practice contributes {usd(margin * 100)} monthly after service costs.{' '}
              {margin > 0
                ? 'Recovering acquisition costs takes ' +
                  (y.acquisition / margin).toFixed(2) +
                  ' months before churn and overhead.'
                : 'At this price the account cannot cover acquisition costs.'}
            </p>
            <p>
              Month 12 · {end.active.toFixed(1)} expected accounts · {usd(end.revenue)} recurring
              revenue · {usd(end.net)} net
            </p>
          </div>
          <details>
            <summary>Monthly breakdown</summary>
            <small>
              Each month we subtract churn from existing accounts, then add new ones. Results deduct
              service, acquisition and overhead before tax.
            </small>
            {r.map((p) => (
              <div className="spread line8" key={p.month}>
                <b>Month {p.month}</b>
                <small>
                  {p.active.toFixed(1)} accounts · {usd(p.net)} net
                </small>
              </div>
            ))}
          </details>
        </article>
      </div>
    </section>
  )
}
