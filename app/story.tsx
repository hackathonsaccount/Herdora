'use client'
import { MarginTest } from './model'
import { useState, useEffect } from 'react'
import { A, Btn, DemoOptions, Sprite, useApp } from './ui'
const fullStory = [
  [
    'Livestock healthcare',
    'One missed feeding. Three decisions.',
    'Has it happened to other cattle? Which vet can see Bella? If the farm needs feed tomorrow, which offer will arrive in time?',
    3,
  ],
  [
    'The problem',
    'Bella skipped her usual feed. What changed?',
    'Her farmer has a handwritten observation, a vaccination card in the barn and a visit summary on a phone. The vet needs the whole story before the next visit.',
    1,
  ],
  [
    'HERDORA One Advanced',
    'Follow the evidence from one animal to the herd.',
    'One checks dated notes, highlights unusual changes against the herd’s own reporting history and looks for gaps in the calendar. The farmer can approve a list of reminders in one step.',
    3,
  ],
  [
    'Supply market',
    'Which hay offer costs less at the gate?',
    'In the sample comparison, $145 of hay plus $20 delivery costs $165. A $150 offer with $5 delivery costs $155. One shows the $10 difference and keeps Bella’s records private.',
    2,
  ],
  [
    'The product',
    'One animal ID connects both sides of a visit.',
    'A farmer records the change. The selected veterinarian sees the authorized history, documents the consultation and sends next steps back to the same timeline.',
    0,
  ],
  [
    'On the farm',
    'Start with Bella, COW-001.',
    'At Green Valley, James opens Bella’s record, adds his observation and checks her previous visits and weight history. The demo farm has 45 cattle and 28 sheep.',
    3,
  ],
  [
    'Herd Intelligence',
    'Bella, Poppy and Rosie all left feed behind.',
    'Three cattle in one group have appetite changes in three days, up from one in the prior three. HERDORA shows each note. James can send these three observations to a vet and keep other records private.',
    3,
  ],
  [
    'At the pasture',
    'No signal at the gate?',
    'James unlocks Field notes on his phone, chooses an ear tag and records what he saw. The encrypted queue syncs to his own farm when he reconnects and unlocks it.',
    0,
  ],
  [
    'Responsible assistance',
    'James keeps control of his words.',
    'Guided intake captures timing, appetite, behaviour and actions taken. An on-device classifier suggests observation categories for James to confirm. It preserves the answers and leaves clinical judgments to the vet.',
    1,
  ],
  [
    'The veterinarian',
    'Maya receives a request with context.',
    'Switch to the assigned demo veterinarian. Review Bella’s history, confirm the visit and write findings, recommendations and a follow-up date. Switch back to see the new reminder.',
    6,
  ],
  [
    'Customers',
    'A shared workflow for cattle and sheep care.',
    'Farmers need a daily care list. Independent veterinarians need patient histories and a schedule. Practices need to coordinate staff without exposing private clinical notes.',
    2,
  ],
  [
    'Differentiation',
    'The appointment ends. The record continues.',
    'One carries the observation into a visit request. The vet sees the approved animal history. A supplier sees only purchasing details. The farmer can trace both requests from one animal profile.',
    4,
  ],
  ['Business model', 'Farm basics stay free.', '', 2],
  [
    'Unit economics',
    'Can a supply order pay for itself?',
    'At 3% processing and a 3% fee, support costs turn a sale into a loss. Adjust the assumptions to test the break-even fee. This is why the first commercial test is a business subscription.',
    2,
  ],
  [
    'Pricing test',
    'How much time must a practice save?',
    'Test our proposed monthly price against the time spent coordinating callbacks. Use two minutes per call to see how a clinic could lose value. These inputs are examples.',
    1,
  ],
  [
    'Validation plan',
    'Start with one livestock clinic.',
    'Invite a practice manager to try ten sample follow-ups with one vet. Compare staff time with their current process and count missed calls. If that works, invite the farms they already serve. The next test is whether the practice would pay to continue.',
    7,
  ],
  [
    'Next steps',
    'Start with a supervised pilot.',
    'Review local veterinary rules, data retention and professional verification. Then test multi-farm access, payments and optional AI assistance with consenting partners. No commercial outcomes are assumed.',
    0,
  ],
  [
    'Live demonstration',
    'Ask about Bella and try a real action.',
    'Open HERDORA One and run Bella’s case. Ask for delivery by tomorrow, then add a $160 limit. One shows the cost of keeping the deadline.',
    3,
  ],
] as const
function PricingTest({ price }: { price: number }) {
  const [minutes, change] = useState(6),
    [lookups, count] = useState(60),
    [rate, setRate] = useState(25)
  const value = (minutes * lookups * rate) / 60
  return (
    <section className="costTest stack">
      <label>
        Monthly follow-ups · {lookups}
        <input
          type="range"
          value={lookups}
          min="1"
          max="80"
          onChange={(e) => count(+e.target.value)}
        />
      </label>
      <label>
        Minutes saved each · {minutes}
        <input
          type="range"
          value={minutes}
          min="0"
          max="20"
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <label>
        Value of an hour · ${rate}
        <input
          type="range"
          value={rate}
          min="5"
          max="80"
          onChange={(e) => setRate(+e.target.value)}
        />
      </label>
      <output aria-live="polite">
        <b>${value.toFixed(2)} of time per month</b>
        <small>
          The proposed practice fee is ${price} per month. At this hourly rate you would need to
          save {Math.ceil((60 * price) / rate)} minutes a month to cover it.
        </small>
      </output>
    </section>
  )
}
const pitch = [
  [
    'Founder vision',
    'Every follow-up has an owner.',
    'I built HERDORA around a simple question. When a farmer flags a change, who makes sure someone calls back? My goal is to make a missed handoff visible before the day ends.',
    3,
  ],
  [
    'First customer',
    'Start at the livestock clinic.',
    'A receptionist and a vet can each think the other called Bella’s farmer. The clinic assigns the call, sets a deadline and records whether anyone answered. Managers can check missed calls and retries.',
    6,
  ],
  [
    'The farmer',
    'One change sends a farmer to four places.',
    'A farmer checks a paper record, asks who else missed feed, calls a vet and compares messages from suppliers. The same details get typed again at each step.',
    1,
  ],
  fullStory[2],
  [
    'Herd Intelligence',
    'Three cattle, one group, three dated notes.',
    'In the demo, Bella, Poppy and Rosie have similar observations. Two already have visits in the calendar. One can prepare a reminder for the remaining animal, then check the schedule again.',
    3,
  ],
  [
    'Supply market',
    'Tomorrow costs $10 more.',
    'Two suppliers quote for ten identical bales. One delivers for $155 in three days. The other can deliver tomorrow for $165. With a $160 budget, HERDORA shows both ways to resolve the conflict.',
    2,
  ],
  [
    'Farm Digital Twin',
    'How long will the hay last?',
    'The fictional farm starts with 2,880 kg and uses 240 kg a day. A delivery due in five days is delayed by ten. That leaves three days to cover, or 720 kg. Try moving the delivery date in the simulator.',
    4,
  ],
  [
    'Business model',
    'Why would a clinic pay?',
    'Farm basics stay free. Our proposed $79 monthly practice plan breaks even at about 3 minutes 10 seconds per call for 60 calls at $25 an hour. Those are assumptions. We will test actual time and renewal intent before charging.',
    6,
  ],
  [
    'What compounds',
    'Learn from the farm’s own history.',
    'One compares a new observation with the same herd and checks who has a plan. The clinic sees the outcome of each call. That history can improve the next round while the farmer controls what gets shared.',
    4,
  ],
  fullStory.find((s) => s[0] === 'Pricing test')!,
  fullStory.find((s) => s[0] === 'Validation plan')!,
  [
    'Live demonstration',
    'Help us test ten follow-ups.',
    'We’re looking for one livestock clinic to compare ten fictional callbacks with its current process. Measure time, missed handoffs and willingness to continue. We want every farm to know who will call and when.',
    3,
  ],
] as const
function Rehearsal() {
  const [end, setEnd] = useState(0),
    [remaining, setRemaining] = useState(180)
  useEffect(() => {
    if (!end) return
    const clock = () => {
      const next = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setRemaining(next)
      if (!next) setEnd(0)
    }
    clock()
    const tick = setInterval(clock, 250)
    return () => clearInterval(tick)
  }, [end])
  return (
    <div className="row pitchTime">
      <b role="timer" aria-label="Pitch time remaining">
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
      </b>
      <button
        className="plain"
        onClick={() => {
          if (end) setEnd(0)
          else setEnd(Date.now() + (remaining || 180) * 1000)
        }}
      >
        {end ? 'Pause' : remaining === 180 ? 'Start timer' : remaining ? 'Resume' : 'Start again'}
      </button>
      {(end > 0 || remaining < 180) && (
        <button
          className="plain"
          onClick={() => {
            setEnd(0)
            setRemaining(180)
          }}
        >
          Reset
        </button>
      )}
    </div>
  )
}
export function Story() {
  const { params } = useApp()
  const short = params.get('mode') === 'pitch'
  return <Presentation key={String(short)} short={short} />
}
function Presentation({ short }: { short: boolean }) {
  const { open, d } = useApp()
  const chapters = short ? pitch : fullStory
  const [i, goto] = useState(0)
  const [category, title, body, sprite] = chapters[i]
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        document.querySelector('dialog') ||
        e.altKey ||
        e.metaKey
      )
        return
      if (e.key === 'ArrowRight') goto((x) => Math.min(x + 1, chapters.length - 1))
      if (e.key === 'ArrowLeft') goto((x) => Math.max(x - 1, 0))
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  const p = d.plans
  return (
    <main className="deck">
      <div className="wrap">
        <div className="deckIndex">
          <div className="row">
            <A cls="btn secondary small" href={short ? '/story' : '/story?mode=pitch'}>
              {short ? 'View full deck' : '3-minute pitch'}
            </A>
            <A href="/demo">Hackathon demo</A>
            <A href="/trailer">Watch film</A>
            {short && <Rehearsal />}
          </div>
          <label>
            Jump to{' '}
            <select value={i} onChange={(e) => goto(Number(e.target.value))}>
              {chapters.map(([name], index) => (
                <option key={name} value={index}>
                  {index + 1} · {name}
                </option>
              ))}
            </select>
          </label>
          <A cls="btn secondary small" href="/one">
            Try HERDORA One
          </A>
        </div>
        {short && (
          <div className="pitchSteps" aria-label="Pitch progress">
            {chapters.map(([name], idx) => (
              <button
                key={name}
                onClick={() => goto(idx)}
                aria-label={'Go to ' + name}
                title={name}
                aria-current={idx === i ? 'step' : undefined}
                data-done={idx <= i}
              />
            ))}
          </div>
        )}
        <article aria-live="polite">
          <div>
            <div className="eyebrow">{category}</div>
            <h1>{title}</h1>
            <p>
              {body ||
                'Our first proposed subscription is $' +
                  p.Practice +
                  ' per practice each month for scheduling, a shared callback desk and reporting. We will measure follow-up time and willingness to renew before charging. Other plans and transaction fees are simulations.'}
            </p>
          </div>
          {category === 'Unit economics' ? (
            <MarginTest />
          ) : category === 'Pricing test' ? (
            <PricingTest price={p.Practice} />
          ) : (
            <Sprite n={sprite} size={250} />
          )}
        </article>
        {['Business model'].includes(category) && (
          <A href="/demo?clinic=1">Try the clinic handoff ↗</A>
        )}
        {['Business model', 'Unit economics', 'Pricing test'].includes(category) && (
          <A href="/pricing#model">Explore ROI and monthly economics ↗</A>
        )}
        <div className="spread">
          <Btn cls="secondary" disabled={!i} click={() => goto(i - 1)}>
            Previous
          </Btn>
          <small>
            {i + 1} / {chapters.length}
          </small>
          {i === chapters.length - 1 ? (
            <div className="row">
              {short ? (
                <A cls="btn primary" href="/demo?clinic=1">
                  Try the clinic demo
                </A>
              ) : (
                <>
                  <A href="/pilot">Join the pilot</A>
                  <Btn click={() => open(<DemoOptions />)}>Try demo</Btn>
                </>
              )}
            </div>
          ) : (
            <Btn click={() => goto(i + 1)}>Next</Btn>
          )}
        </div>
      </div>
    </main>
  )
}
