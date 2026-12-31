'use client'
import { useState } from 'react'
import { Calculator } from 'lucide-react'
import { useApp } from './ui'
import { callbackValue } from '../lib/economics'

const cash = (cents: number) =>
  (cents < 0 ? '−' : '') +
  '$' +
  (Math.abs(cents) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })

export function ClinicValue() {
  const { d } = useApp(),
    fee = Number(d.plans.Practice)
  const [count, volume] = useState(60),
    [minutes, save] = useState(6),
    [rate, wage] = useState(25)
  const [compare, setCompare] = useState(false)
  const [before, setBefore] = useState(''),
    [after, setAfter] = useState('')
  const valid = (value: string) =>
    value !== '' && Number.isFinite(+value) && +value >= 0 && +value <= 1440
  const ready = !compare || (valid(before) && valid(after))
  const perCall = compare ? (Number(before) - Number(after)) / 10 : minutes
  const { netCents, timeCents, hours, seconds } = callbackValue(count, perCall, rate, fee)
  const reset = (n: number) => {
    setCompare(false)
    setBefore('')
    setAfter('')
    volume(60)
    save(n)
    wage(25)
  }
  return (
    <section className="cvValue" id="clinic-value">
      <div>
        <div className="cvKicker">
          <Calculator size={19} /> Practice plan · USD
        </div>
        <h2>Does the time saved cover the fee?</h2>
        <p>
          At a proposed ${fee} per month, the decision depends on how often your team follows up and
          how much time each call takes to organise.
        </p>
        <div className="cvTarget">
          Break-even time per follow-up
          <b>
            {seconds === null
              ? 'No calls to offset the fee'
              : Math.floor(seconds / 60) + ' min ' + (seconds % 60) + ' sec'}
          </b>
        </div>
        <p>
          These are sample assumptions. Recovered time can free up staff even if payroll stays the
          same.
        </p>
        <a href="/pricing#model">See costs and 12-month projections</a>
      </div>
      <div className="cvControls">
        <div className="cvTabs">
          <button aria-pressed={!compare} onClick={() => setCompare(false)}>
            Estimate
          </button>
          <button aria-pressed={compare} onClick={() => setCompare(true)}>
            Compare 10 calls
          </button>
        </div>
        {compare && (
          <div className="cvBatch">
            <span>
              Enter total minutes spent organising the same 10 follow-ups each way. These numbers
              stay on this page.
            </span>
            <div>
              {(['Current process', 'HERDORA'] as const).map((label, i) => (
                <label key={label}>
                  {label}
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="1440"
                    step="any"
                    placeholder="Minutes"
                    value={i ? after : before}
                    onChange={(e) => (i ? setAfter : setBefore)(e.target.value)}
                  />
                </label>
              ))}
            </div>
            {ready && (
              <b>
                {Math.abs(perCall).toFixed(2)} minutes {perCall < 0 ? 'extra' : 'saved'} per
                follow-up
              </b>
            )}
          </div>
        )}

        {(
          [
            ['Follow-ups per month', count, 0, 250, 5, volume],
            ['Minutes saved per follow-up', minutes, 0, 20, 1, save],
            ['Staff cost per hour', rate, 5, 100, 5, wage],
          ] as const
        ).map(([text, val, min, max, step, change], i) =>
          i === 1 && compare ? null : (
            <label key={text}>
              <span>
                {text}
                <strong>
                  {i === 2 ? '$' : ''}
                  {val}
                </strong>
              </span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={val}
                aria-label={text}
                onChange={(e) => change(+e.target.value)}
              />
            </label>
          ),
        )}
        <output aria-live="polite" className={ready && netCents < 0 ? 'cvLoss' : ''}>
          {ready ? (
            <>
              <strong>{cash(netCents)} per month</strong>
              <span>
                {hours < 0
                  ? Math.abs(+hours.toFixed(2)) +
                    ' extra hours cost ' +
                    cash(-timeCents) +
                    ' in staff time, plus the $' +
                    fee +
                    ' fee.'
                  : +hours.toFixed(2) +
                    (hours === 1 ? ' hour' : ' hours') +
                    ' worth ' +
                    cash(timeCents) +
                    ' less the $' +
                    fee +
                    ' fee.'}
              </span>
            </>
          ) : (
            <span>Enter both times from 0 to 1,440 minutes to see the result.</span>
          )}
        </output>
        <div className="cvOptions">
          <button onClick={() => reset(2)}>Try two minutes</button>
          <button onClick={() => reset(6)}>Reset example</button>
        </div>
      </div>
    </section>
  )
}
