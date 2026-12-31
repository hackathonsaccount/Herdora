'use client'
import { Economics13 } from './v13'
import { ClinicValue } from './clinic-value'
import { Economics } from './farms'
import { PilotInbox } from './launch'
import { useEffect, useState } from 'react'
import type { Row } from '../lib/common'
import { dateLabel, prices, timeLabel } from '../lib/common'
import {
  A,
  Btn,
  Empty,
  Field,
  Form,
  Heading,
  Metrics,
  Panel,
  Query,
  Tag,
  Sprite,
  matches,
  roles,
  titles,
  useApp,
} from './ui'

const money = (n: number) => '$' + n.toFixed(2)
function Earnings() {
  const { d, role } = useApp(),
    ap: Row[] = d.appointments,
    completed = ap.filter((a) => a.status === 'Completed'),
    paid = completed.filter((a) => a.payment === 'Demo checkout'),
    gross = paid.reduce((t, a) => t + a.price, 0),
    cut = paid.reduce((t, a) => t + (a.price * a.commission) / 100, 0)
  return (
    <>
      <Heading
        title={role === 'vet' ? 'Earnings' : 'Practice analytics'}
        desc="Simulated transactions only. No money transferred."
      />
      <Metrics
        items={[
          ['Completed visits', completed.length, 'appointments'],
          ['Demo checkouts', money(gross), 'appointments'],
          ['Commission', money(cut), 'appointments'],
          ['Demo net', money(gross - cut), 'appointments'],
        ]}
      />
      <div className="two">
        <Panel title="Activity">
          {['Virtual', 'In-person'].map((s) => (
            <div className="detail" key={s}>
              {s}
              <b>{ap.filter((a) => a.service === s).length}</b>
            </div>
          ))}
          <div className="detail">
            Completion rate
            <b>{ap.length ? Math.round((completed.length / ap.length) * 100) + '%' : '—'}</b>
          </div>
          {role === 'practice' &&
            d.staff.map((s: Row) => (
              <div key={s.vet} className="detail">
                {s.name}
                <b>{ap.filter((a) => a.vet === s.vet).length} visits</b>
              </div>
            ))}
        </Panel>
        <Panel title="Consultations">
          {completed.map((a) => (
            <div className="entry" key={a.id}>
              <b>
                {a.animalName} · {a.vetName}
              </b>
              <p>
                {money(a.price)} · {a.commission}% commission · {a.payment || 'No checkout'}
              </p>
            </div>
          ))}
          {!completed.length && <p>No completed consultations.</p>}
        </Panel>
      </div>
    </>
  )
}
function PaymentLink({ plan }: { plan?: string }) {
  const { d, busy, run } = useApp()
  return (
    <Btn
      disabled={busy}
      click={async () => {
        const r = await run('stripe', {
          plan,
          price: plan ? d.plans[plan] : undefined,
          mode: plan ? 'checkout' : 'portal',
          consent: true,
        })
        if (r?.url) window.location.assign(r.url)
      }}
    >
      {plan ? 'Continue to Stripe' : 'Manage subscription at Stripe'}
    </Btn>
  )
}
function Checkout({ plan, a }: any) {
  const { run, d, role, busy } = useApp()
  if (plan && d.stripeMode)
    return (
      <>
        <h2>
          {plan} · {money(d.plans[plan])} per month
        </h2>
        <p>
          {d.stripeMode === 'live'
            ? 'This subscription renews monthly until cancelled. Review charges and pay on Stripe.'
            : 'Stripe test mode. Use test payment details only.'}{' '}
          Your email and account reference will be shared with Stripe.
        </p>
        <PaymentLink plan={plan} />
      </>
    )
  return (
    <>
      <h2>Demo checkout</h2>
      <p>{plan ? plan + ' subscription' : 'Visit with ' + a.vetName}</p>
      <div className="summary">
        <h3>
          {money(plan ? d.plans[plan] : a.price)} {plan ? 'per month' : ''}
        </h3>
        <p>
          {plan
            ? 'Simulates a subscription. You can cancel from Billing.'
            : 'Consultation fee includes a ' + a.commission + '% platform commission.'}
        </p>
      </div>
      <p>
        This records a simulation only. No payment details, actual charges or recurring payments.
      </p>
      <Btn
        disabled={busy}
        click={() =>
          run(
            plan ? 'subscribe' : 'pay',
            plan ? { plan } : { id: a.id },
            '/' + role + '/billing',
            'Demo checkout recorded. No money was transferred.',
          )
        }
      >
        Confirm demo checkout
      </Btn>
      {plan && (
        <Btn
          cls="secondary small"
          disabled={busy}
          click={() =>
            run(
              'subscribe',
              { plan, fail: true },
              '/' + role + '/billing',
              'Payment failure simulated. Your plan is unchanged.',
            )
          }
        >
          Simulate payment failure
        </Btn>
      )}
    </>
  )
}
function Billing() {
  const { d, role, params, open, run } = useApp(),
    sub = d.subscription,
    plan = params.get('plan'),
    list = role === 'farmer' ? ['Starter', 'Growth', 'Professional'] : ['Practice']
  useEffect(() => {
    if (plan && list.includes(plan)) open(<Checkout plan={plan} />)
  }, [])
  return (
    <>
      <Heading
        title="Billing"
        desc={
          d.stripeMode
            ? 'Stripe subscriptions · ' + d.stripeMode + ' mode'
            : 'Demo billing · No real transactions'
        }
      />
      {!d.stripeMode &&
        (role === 'practice' ? (
          <ClinicValue />
        ) : (
          <div className="cbGuide">
            <div>
              <b>Farm basics are free</b>
              <p>
                Keep animal records, set reminders and ask HERDORA One without a subscription. The
                plans below are optional simulations. We’re testing a separate ${d.plans.Practice}{' '}
                monthly plan for veterinary practices.
              </p>
            </div>
            <A cls="btn secondary" href="/demo?clinic=1">
              Try the clinic demo
            </A>
          </div>
        ))}
      {d.stripeMode && (
        <Panel title="Monthly subscription">
          {params.has('checkout') && <p>Back from Stripe. Your plan updates after confirmation.</p>}
          <div className="stack">
            <b>
              {d.stripe?.plan || 'No confirmed plan'} · {d.stripe?.state || 'Choose a plan'}
            </b>
            {(!d.stripe ||
              ['Pending', 'canceled', 'incomplete_expired'].includes(d.stripe.state)) &&
              list.map((p) => (
                <Btn key={p} click={() => open(<Checkout plan={p} />)}>
                  {p} · {money(d.plans[p])} / month
                </Btn>
              ))}
            {d.stripe && <PaymentLink />}
            {d.invoices.map((x: Row) => (
              <small key={x.id}>
                {new Date(x.created * 1000).toLocaleDateString()} ·{' '}
                {x.kind === 'invoice.paid'
                  ? 'Paid ' + (x.amount / 100).toFixed(2) + ' ' + x.currency
                  : 'Payment failed'}
              </small>
            ))}
          </div>
        </Panel>
      )}
      <div className="two">
        {!d.stripeMode&&<Economics13/>}
      {!d.stripeMode && (
          <Panel title="Subscription">
            <div className="spread subscriptionHead">
              <h3>{sub?.plan || 'No plan selected'}</h3>
              {sub && <Tag>{sub.status}</Tag>}
            </div>
            <div className="stack planOptions">
              {list.map((p, i) => (
                <Btn
                  cls="secondary left planChoice"
                  key={p}
                  click={() => open(<Checkout plan={p} />)}
                >
                  <Sprite n={role === 'practice' ? 6 : [4, 3, 2][i]} size={48} />
                  <b>{p}</b>
                  <span>
                    <strong>${d.plans[p]}</strong> / month
                  </span>
                </Btn>
              ))}
              {sub?.status === 'Demo active' && (
                <Btn
                  cls="secondary"
                  click={() =>
                    run(
                      'subscribe',
                      { plan: sub.plan, cancel: true },
                      undefined,
                      'Demo subscription cancelled',
                    )
                  }
                >
                  Cancel subscription
                </Btn>
              )}
              <A href="/pricing">Compare plans</A>
            </div>
          </Panel>
        )}
        <Panel title="Demo transaction history">
          {d.transactions.map((t: Row) => (
            <div className="entry" key={t.id}>
              <b>
                {t.label} · {money(t.price)}
              </b>
              <p>
                {dateLabel(t.created)} · {t.status} <small>Demo reference · {t.id}</small>
              </p>
              {t.appointment && t.status === 'Demo checkout' && (
                <Btn
                  cls="secondary small"
                  click={() =>
                    run('refund', { id: t.appointment }, undefined, 'Demo refund recorded')
                  }
                >
                  Simulate refund
                </Btn>
              )}
            </div>
          ))}
          {!d.transactions.length && <Empty icon={1}>No demo transactions.</Empty>}
        </Panel>
      </div>
    </>
  )
}
function Review({ u }: any) {
  const { run, m } = useApp(),
    vet = ['vet', 'supplier'].includes(u.role)
  return (
    <>
      <h2>{u.name}</h2>
      <p>
        {u.email || 'Demo account'} · {u.state}
      </p>
      {Object.entries(u.profile).map(([k, v]) => (
        <div className="detail" key={k}>
          {k}
          <b>{String(v)}</b>
        </div>
      ))}
      <Form
        button="Save decision"
        cls="stack"
        submit={(p: Row) =>
          run('review', { ...p, id: u.id, reviewed: !!p.reviewed }, undefined, 'Decision recorded')
        }
      >
        <Field
          name="state"
          label="Account status"
          options={
            m.scope
              ? ['Demo', 'Suspended']
              : vet
                ? ['Pending', 'Under review', 'Verified', 'Expired', 'Rejected', 'Suspended']
                : ['Active', 'Suspended']
          }
          value={u.state}
        />
        <Field name="reason" label="Reason for decision" />
        {vet && !m.scope && (
          <label className="row">
            <input name="reviewed" type="checkbox" />I checked the license or business registration
            with the issuing authority.
          </label>
        )}
      </Form>
    </>
  )
}
import {Admin11} from './v11'
function Admin() {
  const { m, d, page, run, open } = useApp(),
    users: Row[] = d.users,
    ap: Row[] = d.appointments,
    [q, set] = useState(''),
    vets = users.filter((u) => u.role === 'vet'),
    farms = users.filter((u) => u.role === 'farmer')
  const shown = (
    page === 'veterinarians'
      ? vets
      : page === 'practices'
        ? users.filter((u) => u.role === 'practice')
        : users
  ).filter((u) => matches(u.name + ' ' + u.email + ' ' + u.state, q))
  return (
    <>
      <Heading
        title={page === 'veterinarians' ? 'Veterinarian verification' : titles[page]}
        desc={m.scope ? 'Demo controls apply only to this sample farm.' : 'Platform administration'}
      />
      {page==='dashboard'&&<Admin11/>}
      {page === 'dashboard' && (
        <Metrics
          items={[
            ['Users', users.length, 'users'],
            ['Farms', farms.length, 'users'],
            ['Animals', d.counts.animals, 'users'],
            ['Verified vets', vets.filter((u) => u.state === 'Verified').length, 'veterinarians'],
            ['Pending reviews', vets.filter((u) => u.state === 'Pending').length, 'veterinarians'],
            ['Appointments', ap.length, 'consultations'],
            ['Consultations', ap.filter((a) => a.status === 'Completed').length, 'consultations'],
            [
              'Demo subscriptions',
              d.subscriptions.filter((s: Row) => s.status === 'Demo active').length,
              'subscriptions',
            ],
          ]}
        />
      )}
      {page === 'reports' && <Economics />}
      {page === 'reports' && !m.scope && <PilotInbox />}
      {['dashboard', 'reports'].includes(page) && (
        <Panel title="Activity log">
          {d.audit.map((a: Row) => (
            <div key={a.id} className="entry">
              {a.action} · {a.name}
              <small>
                {a.created} UTC · {a.target}
              </small>
            </div>
          ))}
          {!d.audit.length && <p>No changes yet.</p>}
        </Panel>
      )}
      {page === 'reports' && (
        <Panel title="Product activity">
          <p>Recorded actions for this workspace since tracking began.</p>
          {d.usage.map((x: Row) => (
            <div className="detail" key={x.action}>
              {x.action}
              <b>{x.total}</b>
            </div>
          ))}
          {!d.usage.length && <Empty>No tracked actions yet.</Empty>}
        </Panel>
      )}
      {page === 'users' && (
        <Panel title="Deletion requests">
          {d.requests.map((r: Row) => (
            <div key={r.id} className="listrow">
              <span className="grow">
                {r.name} · {r.created} UTC
              </span>
              {r.state === 'Requested' ? (
                <Btn
                  cls="secondary small"
                  click={() => run('processRequest', { id: r.id }, undefined, 'Review started')}
                >
                  Start review
                </Btn>
              ) : (
                <Tag>{r.state}</Tag>
              )}
            </div>
          ))}
          {!d.requests.length && <p>No requests.</p>}
        </Panel>
      )}
      {page === 'users' && (
        <Panel title="Farms">
          {d.farms.map((x: Row) => (
            <div className="entry" key={x.owner}>
              <b>{x.name}</b>
              <small>
                {x.farmer} · {x.location}, {x.country} · {x.species}
              </small>
            </div>
          ))}
          {!d.farms.length && <p>No farms registered.</p>}
        </Panel>
      )}
      {page === 'reports' && (
        <Panel title="Contact requests">
          {d.reports.map((r: Row) => (
            <div className="entry" key={r.id}>
              <b>{r.email}</b>
              <p>{r.body}</p>
            </div>
          ))}
          {!d.reports.length && <p>Inbox empty.</p>}
        </Panel>
      )}
      {['users', 'practices', 'veterinarians'].includes(page) && (
        <Panel>
          <Query label="Search accounts" value={q} set={set} />
          {shown.map((u) => (
            <div className="listrow" key={u.id}>
              <div className="grow">
                <b>{u.profile.practice || u.name}</b>
                <small>
                  {roles[u.role]} · {u.state}
                </small>
              </div>
              {u.id !== d.root && u.role !== 'admin' && (
                <Btn cls="secondary small" click={() => open(<Review u={u} />)}>
                  Review
                </Btn>
              )}
            </div>
          ))}
          {!shown.length && <p>No matching accounts.</p>}
        </Panel>
      )}
      {page === 'consultations' && (
        <Panel>
          {ap.map((a) => (
            <div key={a.id} className="detail">
              {a.vetName} · {timeLabel(a.start)}
              <Tag>{a.status}</Tag>
            </div>
          ))}
          {!ap.length && <p>No visits yet.</p>}
        </Panel>
      )}
      {page === 'subscriptions' && (
        <Panel title="Subscription activity">
          {d.subscriptions.map((s: Row) => (
            <div className="detail" key={s.subscriber}>
              {s.name} · {s.plan}
              <Tag>{s.status}</Tag>
            </div>
          ))}
          {!d.subscriptions.length && <p>No subscriptions yet.</p>}
        </Panel>
      )}
      {['settings', 'subscriptions'].includes(page) && (
        <Panel title="Pricing settings">
          <Form submit={(p: Row) => run('prices', p, undefined, 'Prices updated')}>
            {Object.keys(prices).map((k) => (
              <Field
                key={k}
                name={k}
                label={k + (['Commission', 'MarketFee'].includes(k) ? ' (%)' : ' (USD/month)')}
                value={d.plans[k]}
                type="number"
                min={0}
              />
            ))}
          </Form>
        </Panel>
      )}
    </>
  )
}

export { Admin, Billing, Checkout, Earnings }
