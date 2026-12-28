'use client'
import { useState } from 'react'
import { Heading, Panel, Form, Field, Btn, useApp, Tag } from './ui'
import type { Row } from '../lib/common'
import { economics } from '../lib/economics'
import { money, totals } from '../lib/farm'
export function Farms() {
  const { d, run, open, busy } = useApp()
  const active = d.farm.owner
  const owner = d.access === 'Owner'
  return (
    <>
      <Heading title="Farms & team" desc={d.farm.name + ' · ' + d.access}>
        {owner && (
          <Btn
            click={() =>
              open(
                <>
                  <h2>Add a farm</h2>
                  <Form
                    button="Create farm"
                    submit={(p: Row) => run('farmCreate', p, undefined, 'Farm created')}
                  >
                    <Field label="Farm name" name="name" />
                    <Field label="Location" name="location" />
                    <Field label="Country" name="country" value={d.farm.country} />
                    <Field
                      label="Livestock"
                      name="species"
                      options={['Cattle', 'Sheep', 'Cattle & Sheep', 'Goats', 'Poultry', 'Mixed']}
                    />
                  </Form>
                </>,
              )
            }
          >
            Add farm
          </Btn>
        )}
      </Heading>
      <Panel title="My farms">
        {d.farms.map((f: Row) => (
          <div className="listrow" key={f.owner}>
            <div className="grow">
              <b>{f.name}</b>
              <small>
                {f.access} · {f.status}
              </small>
            </div>
            {active === f.owner ? (
              <Tag>Current</Tag>
            ) : f.status === 'Invited' ? (
              <Btn disabled={busy} click={() => run('farmAccept', { farm: f.owner })}>
                Accept invitation
              </Btn>
            ) : (
              <Btn
                cls="secondary small"
                disabled={busy}
                click={() => run('farmSelect', { farm: f.owner }, '/farmer/farms')}
              >
                Switch farm
              </Btn>
            )}
          </div>
        ))}
      </Panel>
      <Panel title={'Team · ' + d.farm.name}>
        <p>
          Workers can view animal histories, add observations and complete tasks. Managers can also
          manage livestock, reminders and the cashbook. Only owners can send requests or change
          access.
        </p>
        {owner && (
          <>
            {d.members.map((m: Row) => (
              <div className="listrow" key={m.actor}>
                <div className="grow">
                  <b>{m.name}</b>
                  <small>
                    {m.access} · {m.status}
                  </small>
                </div>
                <Btn
                  cls="secondary small"
                  click={() =>
                    open(
                      <>
                        <h2>{m.name}</h2>
                        <p>Changing access signs this person out of this farm.</p>
                        <Form
                          button="Confirm change"
                          submit={(p: Row) => run('farmChange', { member: m.actor, ...p })}
                        >
                          <Field
                            name="access"
                            label="Access"
                            options={['Worker', 'Manager', 'Revoke']}
                            value={m.access}
                          />
                        </Form>
                      </>,
                    )
                  }
                >
                  Manage
                </Btn>
              </div>
            ))}
            <h3>Invite an existing farmer</h3>
            <p>They will see an invitation here when they sign in. No email is sent.</p>
            <Form
              button="Create invitation"
              submit={async (p: Row, f: HTMLFormElement) => {
                if (await run('farmInvite', p, undefined, 'Invitation created')) f.reset()
              }}
            >
              <Field label="Account email" name="email" type="email" />
              <Field label="Access" name="access" options={['Worker', 'Manager']} />
            </Form>
          </>
        )}
      </Panel>
    </>
  )
}
export function Economics() {
  const { d, m } = useApp()
  const [inputs, change] = useState([5, 29, 10, 59, 30, 100, 3, 3, 1, 750])
  const [v, vs, s, ss, n, a, f, r, h, k] = inputs
  const subscriptions = v * vs + s * ss,
    volume = n * a,
    fees = (volume * f) / 100,
    cost = (volume * r) / 100 + n * h + k
  const ledger = economics({
    orders: n,
    ticket: a,
    rate: f,
    processing: r,
    support: h,
    refunds: 0,
    fixed: k,
    monthly: ss,
  })
  const usd = (x: number) => money(Math.round(100 * x), 'USD')
  const segments = new Map<string, Row[]>()
  const completed = d.enquiries.filter((e: Row) => e.state === 'Completed')
  const refunded = d.enquiries.filter((e: Row) => e.state === 'Refunded')
  for (const q of completed) {
    const label = (q.country || 'Unknown country') + ' · ' + q.category
    segments.set(label, [...(segments.get(label) || []), q])
  }
  const trials = d.subscriptions.filter((s: Row) => s.status === 'Demo active')
  return (
    <>
      <Panel title="One activity · last 30 days">
        <p>
          {m.scope ? 'This fictional workspace only.' : 'Registered farms only.'} Times measure the
          wait from preview to approval.
        </p>
        {d.oneStats.map((r: Row) => (
          <div key={r.stage} className="detail">
            <b>{r.stage}</b>
            <span>
              {r.total} · {r.farms} farms{' '}
              {r.stage === 'Confirmed' ? ' · ' + Math.round(r.elapsed / 100) / 10 + 's avg' : ''}
            </span>
          </div>
        ))}
        {!d.oneStats.length && <small>No One activity recorded yet.</small>}
      </Panel>
      <Panel title={m.scope ? 'Sample marketplace' : 'Marketplace activity'}>
        <p>
          Confirmed receipts only. Proposed fees are estimates. Requests and trial plans generate no
          collected revenue.
        </p>
        <div className="detail">
          <span>Active simulated plans</span>
          <b>{trials.length}</b>
        </div>
        <div className="detail">
          <span>Requests · completed · disputed</span>
          <b>
            {d.enquiries.length} · {completed.length} ·{' '}
            {d.enquiries.filter((e: Row) => e.state === 'Disputed').length}
          </b>
        </div>
        <div className="detail">
          <span>Completed order volume</span>
          <b>{totals(completed)}</b>
        </div>
        <div className="detail">
          <span>Recorded refunds</span>
          <b>{totals(refunded)}</b>
        </div>
        {Array.from(segments.entries()).map(([k, rows]) => (
          <div className="detail" key={k}>
            <span>
              {k}
              <small>
                {rows.length} completed · {totals(rows)}
              </small>
            </span>
            <b>{totals(rows.map((x) => ({ ...x, amount: x.fee })))} estimated fees</b>
          </div>
        ))}
      </Panel>
      <Panel title="Monthly business model">
        <p>
          Try hypothetical prices and costs in USD. These values stay on this screen. Live billing
          is off.
        </p>
        <div className="gridform">
          {[
            'Paying vets',
            'Vet plan',
            'Paying suppliers',
            'Supplier plan',
            'Completed orders',
            'Average order',
            'Market fee %',
            'Processing %',
            'Support per order',
            'Fixed costs',
          ].map((title, i) => (
            <label key={title}>
              {title}
              <input
                type="number"
                min={0}
                max={i === 6 || i === 7 ? 100 : 1000000}
                value={inputs[i]}
                onChange={(e) =>
                  change(
                    inputs.map((v, j) =>
                      i === j
                        ? Math.min(Number(e.target.max), Math.max(0, Number(e.target.value)))
                        : v,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        {Object.entries({
          'Monthly subscription revenue': subscriptions,
          'Order volume': volume,
          'Marketplace fees': fees,
          'Processing, support & fixed costs': cost,
          'Estimated contribution': subscriptions + fees - cost,
        }).map(([title, n]) => (
          <div key={title} className="detail">
            <span>{title}</span>
            <b>{usd(n)}</b>
          </div>
        ))}
        <small>
          {ledger.margin < 0
            ? 'Each additional order at these terms increases the operating loss. '
            : ''}
          {ledger.breakEven != null
            ? 'The fee needs to reach ' +
              ledger.breakEven.toFixed(2) +
              '% to cover variable costs. '
            : ''}
          {ss > 0
            ? 'After vet plans and the market contribution, ' +
              Math.max(0, Math.ceil((-ledger.net / 100 - v * vs) / ss)) +
              ' supplier plans would cover remaining fixed costs. '
            : ''}
          Illustration only. Excludes taxes, refunds and acquisition costs. Validate repeat use,
          paid commitments and processing terms before charging.
        </small>
      </Panel>
    </>
  )
}
