'use client'
import { useState } from 'react'
import { Radio, Plus } from 'lucide-react'
import { A, Btn, useApp, Sprite } from './ui'
import { farmDay } from '../lib/farm'
import { dateLabel, type Row } from '../lib/common'
import {
  ranked,
  project,
  baseVariant,
  type Variant,
  type Resource,
  moveDay,
  units,
} from '../lib/resources'
function adjust(params: URLSearchParams) {
  const v = {
    delay: Number(params.get('delay')),
    change: Number(params.get('change')),
    days: Number(params.get('days') || 30),
  }
  return Object.values(v).every(Number.isInteger) &&
    v.delay >= 0 &&
    v.delay <= 90 &&
    v.change >= -90 &&
    v.change <= 300 &&
    v.days >= 7 &&
    v.days <= 90
    ? v
    : null
}

function Device({ item, device }: { item: Resource; device?: Row }) {
  const { run, open, d, busy, refresh } = useApp()
  const [secret, show] = useState('')
  const [origin] = useState(() => (typeof window === 'undefined' ? '' : location.origin))
  const credentials = {
    resource: item.id,
    device: device?.id || '',
    revision: d.resources.revision,
    confirm: true,
  }
  return (
    <details className="v9device">
      <summary>
        <Radio size={18} /> {device ? 'Sensor connected' : 'Connect a scale or gateway'}
      </summary>
      <p>
        Send a POST from a trusted gateway with a bearer token. Each key can only submit quantities
        for {item.name}. Review before accepting a count.
      </p>
      <code>{origin}/api?telemetry=1</code>
      <pre>
        Authorization: Bearer &lt;device token&gt;{'\n'}Content-Type: application/json{'\n'}
        {JSON.stringify({ unit: item.unit, amount: item.stock, measured: Date.now() })}
      </pre>
      <p>
        Use a current UTC timestamp in milliseconds. Limit one reading per minute. The last 96
        readings are retained until disconnected.
      </p>
      {secret && (
        <section className="v9source">
          <b>Copy now and store on the gateway</b>
          <p>Closing this view hides the key.</p>
          <code>{secret}</code>
          <Btn cls="secondary" click={() => show('')}>
            Hide key
          </Btn>
        </section>
      )}
      {!device ? (
        <Btn
          disabled={busy}
          click={async () => {
            const x = await run('createDevice', credentials)
            if (x) show(x.secret)
          }}
        >
          Issue device key
        </Btn>
      ) : (
        <div className="row">
          <Btn cls="secondary" click={() => refresh()}>
            Check for updates
          </Btn>
          <Btn
            cls="secondary"
            disabled={busy}
            click={() =>
              open(
                <div className="stack">
                  <h2>Disconnect {item.name}?</h2>
                  <p>
                    This revokes the key and removes its incoming readings. Saved counts stay in
                    your plan.
                  </p>
                  <Btn
                    click={async () => {
                      if (await run('removeDevice', credentials)) show('')
                    }}
                  >
                    Disconnect device
                  </Btn>
                </div>,
              )
            }
          >
            Disconnect
          </Btn>
        </div>
      )}
    </details>
  )
}

function Edit({ item, reading }: { item?: Resource; reading?: Row }) {
  const { d, busy, run, open } = useApp()
  const day = farmDay(d.farm.zone)
  const [revision] = useState(d.resources.revision)
  const [rows] = useState<Resource[]>(d.resources.rows)
  const [entry, set] = useState<Resource>(() =>
    item
      ? { ...item, ...(reading ? { stock: reading.amount, date: day } : {}) }
      : {
          id: crypto.randomUUID(),
          date: day,
          name: '',
          stock: 0,
          daily: 1,
          lead: 3,
          reserve: 2,
          unit: 'kg',
          loads: [],
        },
  )
  const update = (p: Partial<Resource>) => set({ ...entry, ...p })
  const [confirm, setConfirm] = useState(false)
  const num = (k: 'stock' | 'daily' | 'lead' | 'reserve', title: string) => (
    <label>
      {title}
      <input
        required
        type="number"
        min={k === 'daily' ? 0.01 : 0}
        max={['lead', 'reserve'].includes(k) ? 90 : k === 'daily' ? 1e7 : 1e8}
        step={['lead', 'reserve'].includes(k) ? 1 : 0.01}
        value={Number.isNaN(entry[k]) ? '' : entry[k]}
        onChange={(e) => update({ [k]: e.target.valueAsNumber })}
      />
    </label>
  )
  const save = (r: Resource[]) =>
    run('resourcePlan', { revision, rows: r, confirm: true }, undefined, 'Resource plan saved')
  return (
    <form
      className="stack v9edit"
      onSubmit={(e) => {
        e.preventDefault()
        save(item ? rows.map((r) => (r.id === entry.id ? entry : r)) : [...rows, entry])
      }}
    >
      <h2>{reading ? 'Review reading' : item ? 'Update resource' : 'New resource'}</h2>
      {reading && (
        <p>
          Device reported {reading.amount} {item?.unit} at{' '}
          {new Date(reading.measured).toLocaleString()}. Verify the count before saving.
        </p>
      )}
      <div className="v9fields">
        <label>
          Resource name
          <input
            required
            maxLength={48}
            value={entry.name}
            placeholder="Pasture hay"
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label>
          Unit
          <select
            value={entry.unit}
            disabled={!!reading}
            onChange={(e) => update({ unit: e.target.value })}
          >
            {units.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </label>
        {num('stock', 'Opening stock')} {num('daily', 'Daily use')}
        <label>
          Count date
          <input
            required
            type="date"
            max={day}
            value={entry.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </label>
        {num('lead', 'Lead time in days')}
        {num('reserve', 'Reserve days')}
      </div>
      <p>
        Shipments arrive before daily use. Remove any already included in this count. Missed loads
        are excluded until rescheduled.
      </p>
      {entry.loads.map((l, i) => (
        <div key={i} className="v9load">
          <label>
            Arrival
            <input
              required
              type="date"
              min={entry.date}
              max={moveDay(day, 365)}
              value={l.date}
              onChange={(e) =>
                update({
                  loads: entry.loads.map((t, j) => (j === i ? { ...t, date: e.target.value } : t)),
                })
              }
            />
          </label>
          <label>
            Amount ({entry.unit})
            <input
              type="number"
              min=".01"
              step=".01"
              max="100000000"
              required
              value={Number.isNaN(l.amount) ? '' : l.amount}
              onChange={(e) =>
                update({
                  loads: entry.loads.map((t, j) =>
                    j === i ? { ...t, amount: e.target.valueAsNumber } : t,
                  ),
                })
              }
            />
          </label>
          <Btn
            cls="secondary small"
            click={() => update({ loads: entry.loads.filter((_, j) => i !== j) })}
          >
            Remove
          </Btn>
        </div>
      ))}
      {entry.loads.length < 12 && (
        <Btn
          cls="secondary"
          click={() =>
            update({
              loads: [
                ...entry.loads,
                { amount: entry.daily || 1, date: moveDay(day, entry.lead || 0) },
              ],
            })
          }
        >
          Add delivery
        </Btn>
      )}
      <div className="row">
        <button className="btn primary" type="submit" disabled={busy}>
          Confirm and save
        </button>
        <Btn cls="secondary" click={() => open(null)}>
          Cancel
        </Btn>
      </div>
      {item && (
        <Btn
          cls="secondary"
          disabled={busy}
          click={() => (confirm ? save(rows.filter((r) => r.id !== item.id)) : setConfirm(true))}
        >
          {confirm ? 'Confirm removal of ' + item.name : 'Remove resource'}
        </Btn>
      )}
    </form>
  )
}
export function Resources() {
  const { d, m, params, open } = useApp()
  const owner = m.id === d.farm.owner || d.access === 'Owner'
  const day = farmDay(d.farm.zone)
  const rows: Resource[] = d.resources?.rows || []
  const [v, set] = useState<Variant>(() => adjust(params) || baseVariant)
  const [pick, choose] = useState<string>(params.get('pick') || '')
  const results = ranked(rows, day, v)
  const scenario = results.find((x) => x.id === pick) || results[0]
  const item = rows.find((r) => r.id === scenario?.id)
  const sensor = d.resources?.devices.find((x: Row) => x.resource === item?.id)
  const observed =
    item && Object.hasOwn(d.resources?.rates || {}, item.id) ? d.resources.rates[item.id] : null
  const ref = item && project(item, day, { ...baseVariant, days: v.days })
  const range = (k: keyof Variant, label: string, min: number, max: number, suffix = '') => (
    <label>
      {label}{' '}
      <b>
        {v[k]}
        {suffix}
      </b>
      <input
        type="range"
        min={min}
        max={max}
        value={v[k]}
        onChange={(e) => set({ ...v, [k]: Number(e.target.value) })}
      />
    </label>
  )
  function download() {
    const csv = [
      'Resource,Unit,Date,Baseline stock,Scenario stock,Arrivals,Unmet',
      ...results.flatMap((x) => {
        const b = project(rows.find((r) => r.id === x.id)!, day, { ...baseVariant, days: v.days })
        return x.days.map((p, i) =>
          [x.name, x.unit, p.date, b.days[i].onHand, p.onHand, p.incoming, p.gap].join(','),
        )
      }),
    ]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv.join('\r\n')], { type: 'text/csv' }))
    a.download = 'HERDORA-supplies-' + day + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  return (
    <div className="v9space">
      <div className="spread">
        <div>
          <div className="v9kicker">FARM DIGITAL TWIN / V14</div>
          <h1>Resource planner</h1>
        </div>
        <div className="row">
          <A href="/farmer/twin" cls="btn secondary">
            Single feed
          </A>
          {owner && rows.length < 12 && (
            <Btn click={() => open(<Edit />)}>
              <Plus size={16} />
              Add resource
            </Btn>
          )}
        </div>
      </div>
      <div className="v9hero">
        <div>
          <small>
            {m.scope ? 'Fictional farm' : 'Farm plan'} · {day} · {rows.length} resources
          </small>
          <h2>
            {!results.length
              ? 'Start with an opening count'
              : results[0].first
                ? results[0].name + ' runs short first'
                : 'Supplies cover ' + v.days + ' days'}
          </h2>
          <p>
            {!results.length
              ? 'Add feed, water or supplies and their expected deliveries.'
              : results[0].first
                ? 'First gap on ' +
                  dateLabel(results[0].first) +
                  ' · ' +
                  results[0].bridge +
                  ' ' +
                  results[0].unit +
                  ' needed during that gap.'
                : 'Check reserve levels and reorder dates below.'}
          </p>
        </div>
        <Sprite n={2} size={92} />
      </div>
      {item && ref && (
        <>
          <div className="v9controls">
            {range('delay', 'All deliveries late by', 0, 90, ' days')}
            {range('change', 'Daily use', -90, 300, '%')}
            {range('days', 'Planning window', 7, 90, ' days')}
          </div>
          <div className="row">
            <Btn cls="secondary small" click={() => set({ ...v, delay: 10 })}>
              10 days late
            </Btn>
            <Btn cls="secondary small" click={() => set({ ...v, change: 20 })}>
              Use 20% more
            </Btn>
            <Btn cls="secondary small" click={() => set(baseVariant)}>
              Reset
            </Btn>
            <Btn cls="secondary small" click={download}>
              Export daily CSV
            </Btn>
          </div>
          <section className="v9plan">
            <div className="v9choices">
              {results.map((x) => (
                <button key={x.id} aria-pressed={item.id === x.id} onClick={() => choose(x.id)}>
                  <b>{x.name}</b>
                  <span>
                    {x.opening} {x.unit} · {x.stockDays} days on hand
                  </span>
                  <small>{x.first ? 'Gap on ' + dateLabel(x.first) : 'Covered'}</small>
                </button>
              ))}
            </div>
            <article className="v9graph">
              <div className="spread">
                <h2>{item.name}</h2>
                {owner && (
                  <Btn cls="small secondary" click={() => open(<Edit item={item} />)}>
                    Edit count & loads
                  </Btn>
                )}
              </div>
              <p>
                {scenario.daily} {item.unit} per day · {item.loads.length} planned{' '}
                {item.loads.length === 1 ? 'delivery' : 'deliveries'} · Counted{' '}
                {dateLabel(item.date)}
              </p>
              {(scenario.age > 6 || scenario.unconfirmed > 0) && (
                <p className="callout">
                  Recheck the count. It is {scenario.age} days old. Excluded {scenario.unconfirmed}{' '}
                  past deliveries.
                </p>
              )}
              <Chart trial={scenario} baseline={ref} />
              <div className="v9stats">
                <div>
                  <small>Total unmet</small>
                  <b>
                    {scenario.missing} {item.unit}
                  </b>
                  <span>Baseline {ref.missing}</span>
                </div>
                <div>
                  <small>Reorder by</small>
                  <b>{scenario.order ? dateLabel(scenario.order) : 'Outside window'}</b>
                  <span>{item.reserve} reserve days</span>
                </div>
                <div>
                  <small>Closing stock</small>
                  <b>
                    {scenario.onHand} {item.unit}
                  </b>
                  <span>Baseline {ref.onHand}</span>
                </div>
              </div>
              {scenario.bridge > 0 && (
                <Bridge key={item.id} gap={scenario.bridge} unit={item.unit} day={scenario.first} />
              )}
              <details>
                <summary>View receipts and daily balances</summary>
                <div className="v9scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Receipts</th>
                        <th>Stock</th>
                        <th>Unmet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scenario.days.map((p) => (
                        <tr key={p.date}>
                          <td>{p.date}</td>
                          <td>{p.incoming}</td>
                          <td>{p.onHand}</td>
                          <td>{p.gap}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
              {observed && (
                <div className="v9source">
                  <b>Based on your counts</b>
                  <p>
                    Net stock fell by {observed.observed} {item.unit} a day between {observed.from}{' '}
                    and {observed.to}. You expected {observed.planned}. Check for losses or
                    unrecorded deliveries before using this rate.
                  </p>
                  {owner && observed.observed !== item.daily && (
                    <Btn
                      cls="secondary small"
                      click={() => open(<Edit item={{ ...item, daily: observed.observed }} />)}
                    >
                      Review daily use
                    </Btn>
                  )}
                </div>
              )}
              {sensor?.measured && (
                <div className="v9source">
                  Sensor · {sensor.amount} {item.unit} ·{' '}
                  {new Date(sensor.measured).toLocaleString()}{' '}
                  {Date.now() - sensor.measured > 3600000
                    ? ' · Stale reading'
                    : owner && (
                        <Btn
                          cls="secondary small"
                          click={() => open(<Edit item={item} reading={sensor} />)}
                        >
                          Review count
                        </Btn>
                      )}
                </div>
              )}
              {owner && !m.scope && <Device key={item.id} device={sensor} item={item} />}
              {m.scope && (
                <p>
                  Device pairing is available on real owner accounts. Sample counts are fictional.
                </p>
              )}
            </article>
          </section>
          <p>
            Sliders model a scenario without changing saved resources. The baseline uses scheduled
            deliveries and constant demand. An earlier shortfall stays visible even after
            restocking. Single-feed experiments are separate.
          </p>
        </>
      )}
      <A href="/farmer/one?mode=risks" cls="btn secondary">
        Ask One about saved resources
      </A>
    </div>
  )
}
function Bridge({ gap, unit, day }: { gap: number; unit: string; day: string }) {
  const [size, set] = useState('')
  const [quantity, count] = useState('')
  const [arrival, date] = useState('')
  const n = Number(size),
    packs = Number(quantity)
  const valid = n > 0 && n <= 1e8 && Number.isInteger(packs) && packs > 0 && packs <= 1e6
  return (
    <details>
      <summary>Can a quote cover the first gap?</summary>
      <p>Check the same product and unit. This comparison is separate from your saved loads.</p>
      <div className="v9fields">
        <label>
          {unit} per pack
          <input
            type="number"
            min=".01"
            step=".01"
            value={size}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Packs offered
          <input type="number" min="1" value={quantity} onChange={(e) => count(e.target.value)} />
        </label>
        <label>
          Arrival
          <input type="date" value={arrival} onChange={(e) => date(e.target.value)} />
        </label>
      </div>
      {valid && (
        <p className="v9source" role="status">
          Need {Math.ceil(gap / n)} packs by {dateLabel(day)}. Offer covers{' '}
          {+(packs * n).toFixed(2)} {unit}.{' '}
          {!arrival
            ? 'Check the arrival date.'
            : arrival > day
              ? 'Arrives after the gap starts.'
              : packs * n < gap
                ? 'Still short by ' + Number((gap - packs * n).toFixed(2)) + ' ' + unit + '.'
                : 'Covers this gap if delivered on schedule.'}
        </p>
      )}
    </details>
  )
}
function Chart({
  trial,
  baseline,
}: {
  trial: ReturnType<typeof project>
  baseline: ReturnType<typeof project>
}) {
  const max = Math.max(1, ...[trial, baseline].flatMap((r) => r.days.map((d) => d.onHand)))
  const pos = (i: number) => 16 + (568 * i) / (trial.days.length - 1)
  const points = (r: typeof trial) =>
    r.days.map((d, i) => pos(i) + ',' + (150 - (132 * d.onHand) / max)).join(' ')
  return (
    <figure className="v9fig">
      <svg
        viewBox="0 0 600 170"
        role="img"
        aria-label={'Daily closing stock. First gap ' + (trial.first || 'none')}
      >
        {[18, 62, 106, 150].map((y) => (
          <path key={y} d={'M16 ' + y + ' H584'} stroke="#b5cbbb" />
        ))}
        <polyline
          points={points(baseline)}
          fill="none"
          stroke="#748c7c"
          strokeWidth={4}
          strokeDasharray="7 5"
        />
        <polyline points={points(trial)} fill="none" stroke="#146640" strokeWidth={3} />
        {trial.days.map((d, i) =>
          d.gap > 0 ? <circle key={i} cx={pos(i)} cy={151} r={5} fill="#b55617" /> : null,
        )}
      </svg>
      <figcaption>
        {trial.days[0].date} · Green scenario / dashed baseline / amber shortfall ·{' '}
        {trial.days.at(-1)?.date}
      </figcaption>
    </figure>
  )
}
