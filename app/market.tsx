'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Compare } from './bridge'
import { validQuote } from '../lib/offers'
import { today, productTypes, type Row } from '../lib/common'
import { currencies, money, totals } from '../lib/farm'
import {
  A,
  Btn,
  Choices,
  Empty,
  Field,
  Form,
  Heading,
  Panel,
  Query,
  Sprite,
  Tag,
  useApp,
} from './ui'
function Product() {
  const { run } = useApp()
  return (
    <>
      <h2>Add a product or service</h2>
      <p>List ordinary farm supplies only. Medicines and regulated products are excluded.</p>
      <Form
        button="Save listing"
        submit={(p: Row) => run('listProduct', p, undefined, 'Listing saved')}
      >
        <Field name="title" label="Name" wide maxLength={100} />
        <Field name="category" label="Category" options={productTypes} />
        <Field name="unit" label="Unit" placeholder="20 kg bag" maxLength={40} />
        <Field name="price" label="Price per unit" type="number" min="0.01" step="0.01" />
        <Field name="currency" label="Currency" options={currencies} />
        <Field name="minimum" label="Minimum units" type="number" value={1} min={1} max={100000} />
        <Field
          name="stock"
          label="Stock status"
          options={['Ask supplier', 'Available', 'Preorder', 'Out of stock']}
        />
        <Field name="delivery" label="Delivery areas and lead time" maxLength={150} optional wide />
        <Field name="details" label="Description" type="area" wide maxLength={600} />
      </Form>
    </>
  )
}
function Quote({ item: l }: { item: Row }) {
  const { d, run, busy } = useApp()
  const [review, set] = useState<Row>(),
    [draft, edit] = useState<Row>({})
  return (
    <>
      <h2>{review ? 'Review enquiry' : 'Request a quote'}</h2>
      <p>
        {l.business} · {l.title} · {money(l.price, l.currency)} per {l.unit}
      </p>
      {review ? (
        <>
          <p>
            {review.qty} × {l.unit} · Indicative total{' '}
            {money(Number(review.qty) * l.price, l.currency)}
          </p>
          <p>{review.message}</p>
          <p>
            Only your farm name, product, quantity and note go to {l.business}. No order or payment
            is made. The proposed supplier fee is {review.rate}% after completion.
          </p>
          <div className="row">
            <Btn
              disabled={busy}
              click={() =>
                run(
                  'sendQuote',
                  { ...review, id: l.id, confirm: true },
                  '/farmer/market?view=requests',
                  'Quote requested',
                )
              }
            >
              Send request
            </Btn>
            <Btn
              cls="secondary"
              click={() => {
                edit(review)
                set(undefined)
              }}
            >
              Edit
            </Btn>
          </div>
        </>
      ) : (
        <Form
          cls="stack"
          button="Review request"
          submit={(p: Row) => set({ ...p, rate: l.feeRate ?? d.plans.MarketFee })}
        >
          <Field
            name="qty"
            label={'Quantity · ' + l.unit}
            type="number"
            min={l.minimum}
            max={100000}
            value={draft.qty || l.minimum}
          />
          <Field
            name="animal"
            label="Private farm link"
            optional
            value={draft.animal}
            options={[
              ['', 'Whole farm'],
              ...d.animals.map((a: Row) => [a.id, a.name + ' · ' + a.tag]),
            ]}
          />
          <Field
            name="message"
            label="Note to supplier"
            value={draft.message}
            type="area"
            maxLength={600}
            placeholder="Can I collect this on Friday? Keep animal and personal details private."
          />
        </Form>
      )}
    </>
  )
}
function Thread({ item: r }: { item: Row }) {
  const { role, open, run, m } = useApp()
  const buyer = role === 'farmer',
    seller = role === 'supplier',
    admin = role === 'admin'
  const actions: string[] = buyer
    ? r.state === 'Quoted'
      ? validQuote(r)
        ? ['Order requested', 'Cancelled']
        : ['Cancelled']
      : ['Accepted', 'Dispatched'].includes(r.state)
        ? ['Completed', 'Disputed']
        : ['Requested', 'Order requested'].includes(r.state)
          ? ['Cancelled']
          : []
    : seller
      ? r.state === 'Requested'
        ? ['Quoted', 'Declined']
        : r.state === 'Order requested'
          ? ['Accepted', 'Declined']
          : r.state === 'Accepted'
            ? ['Dispatched']
            : []
      : admin && r.state === 'Disputed'
        ? ['Cancelled', 'Refunded']
        : admin && r.state === 'Completed'
          ? ['Refunded']
          : []
  const verbs: Row = {
    Quoted: 'Reply with quote',
    Declined: 'Decline',
    Accepted: 'Accept request',
    'Order requested': 'Request order',
    Completed: 'Confirm receipt',
    Cancelled: 'Cancel request',
    Refunded: 'Record refund',
    Dispatched: 'Mark dispatched',
    Disputed: 'Open dispute',
  }
  const change = (state: string) =>
    open(
      <>
        <h2>{verbs[state]}</h2>
        {state === 'Disputed' && (
          <p>
            Flag the request for administrator review. Keep evidence of the issue for the reviewer.
          </p>
        )}
        {state === 'Refunded' && (
          <p>
            Record a full refund only after verifying it took place separately. This does not
            transfer money.
          </p>
        )}
        {state === 'Dispatched' && (
          <p>Confirm only if the order has left your business. The farmer confirms receipt.</p>
        )}
        <p>
          {r.title} · {r.qty} × {r.unit} · {r.business}
        </p>
        <p>
          {r.amount ? money(r.amount, r.currency) + ' · ' : ''}
          {r.rate}% proposed supplier fee on completion. Status tracking only. No money moves
          through HERDORA.
        </p>
        <Form
          cls="stack"
          button={state === 'Quoted' ? 'Send quote' : 'Confirm · ' + verbs[state]}
          submit={(p: Row) =>
            run(
              'quoteState',
              { ...p, id: r.id, state, confirm: true },
              undefined,
              'Request updated',
            )
          }
        >
          {state === 'Quoted' && (
            <>
              <Field
                name="amount"
                label={'Total quote in ' + r.currency}
                min="0.01"
                step="0.01"
                type="number"
              />
              <Field
                label="Delivery included in total"
                name="shipping"
                type="number"
                step="0.01"
                min="0"
                placeholder="0 for free delivery"
              />
              <Field
                name="expires"
                label="Valid through (UTC)"
                type="date"
                min={today()}
                value={today(7)}
              />
              <Field name="eta" label="Estimated delivery" maxLength={100} />
              <Field name="terms" label="Payment and return terms" maxLength={300} optional />
              <Field name="reply" type="area" label="Terms and availability" maxLength={500} />
            </>
          )}
        </Form>
      </>,
    )
  return (
    <article className="entry">
      <div className="spread">
        <h3>
          {r.title} · {r.qty} × {r.unit}
        </h3>
        <Tag>{r.state}</Tag>
      </div>
      <small>
        {r.farm} · {r.business} · {r.created} UTC
      </small>
      <p>{r.message}</p>
      {r.reply && (
        <p>
          <b>{money(r.amount, r.currency)} total</b> · {r.reply}
          <small>
            {r.shipping == null
              ? 'Check delivery charge'
              : 'Includes ' + money(r.shipping, r.currency) + ' delivery'}{' '}
            · {r.eta} {r.terms}{' '}
            {r.expires &&
              (r.expires < today() ? 'Expired ' : 'Valid through ') + r.expires + ' UTC'}
          </small>
        </p>
      )}
      <small>
        {r.rate}% proposed supplier fee
        {['Completed', 'Refunded'].includes(r.state)
          ? ' · Modelled ' + money(r.fee, r.currency)
          : ''}
      </small>
      <div className="row">
        {actions.map((s, i) => (
          <Btn key={s} cls={i ? 'secondary small' : 'primary small'} click={() => change(s)}>
            {verbs[s]}
          </Btn>
        ))}
        {m.scope && buyer && ['Requested', 'Order requested', 'Accepted'].includes(r.state) && (
          <Btn
            cls="secondary small"
            click={() => run('switch', { id: r.supplier }, '/supplier/market?view=requests')}
          >
            Reply as demo supplier
          </Btn>
        )}
        {m.scope && seller && (
          <Btn
            cls="secondary small"
            click={() => run('switch', { id: r.farmer }, '/farmer/market?view=requests')}
          >
            View as demo farmer
          </Btn>
        )}
      </div>
    </article>
  )
}
export function Market() {
  const { d, m, open, params, role, run, page } = useApp()
  const [query, set] = useState(''),
    [category, filter] = useState(params.get('filter') === 'Feed' ? 'Feed' : 'All categories')
  const seller = role === 'supplier',
    admin = role === 'admin',
    requests = params.get('view') === 'requests'
  const items: Row[] = d.listings.filter(
    (l: Row) =>
      (category === 'All categories' || l.category === category) &&
      [l.title, l.details, l.business, l.location, l.category]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const threads: Row[] = d.enquiries,
    completed = threads.filter((r) => r.state === 'Completed')
  const added = completed.map((r) => ({ ...r, amount: r.fee }))
  return (
    <>
      <Heading
        title={seller ? m.profile.company : admin ? 'Market oversight' : 'Supply market'}
        desc={
          m.scope
            ? 'Fictional offers and requests · No payments or delivery'
            : 'Enquiries and order requests only · No payments or delivery'
        }
      >
        {seller && (
          <Btn click={() => open(<Product />)}>
            <Plus size={17} />
            Add listing
          </Btn>
        )}
      </Heading>
      {seller && !['Demo', 'Verified'].includes(m.state) && (
        <p className="callout">
          Business review · {m.state}. Listings stay private until approval.
        </p>
      )}
      {(seller || admin) && (
        <Panel title="Market activity">
          <div className="detail">
            <span>
              {threads.length} enquiries · {completed.length} completed
            </span>
            <b>{totals(completed)}</b>
          </div>
          <div className="detail">
            <span>Modelled fees after refunds</span>
            <b>{totals(added)}</b>
          </div>
          <small>
            Estimates only. No fees collected. Country and category overrides may apply. Default
            rate is {d.plans.MarketFee}
            %.
          </small>
        </Panel>
      )}
      {admin && (
        <Panel title="Fees for new quotes">
          <p>
            Set a supplier rate by country and category. Existing requests keep their original fee.
          </p>
          {(d.marketRules || []).map((r: Row) => (
            <div className="detail" key={r.country + r.category}>
              {r.country} · {r.category}
              <b>{r.rate}%</b>
            </div>
          ))}
          <Form
            button="Set proposed fee"
            submit={(p: Row) => run('marketRule', p, undefined, 'Rate saved')}
          >
            <Field name="country" label="Supplier country" />
            <Field name="category" label="Category" options={productTypes} />
            <Field
              name="rate"
              label="Proposed fee %"
              type="number"
              min={0}
              max={100}
              value={d.plans.MarketFee}
            />
          </Form>
        </Panel>
      )}
      {admin && (
        <Panel title="Listing reports">
          {d.flags.map((r: Row) => (
            <div key={r.id} className="entry">
              <b>{r.title}</b>
              <p>{r.reason}</p>
              {r.decision ? (
                <Tag>{r.decision}</Tag>
              ) : (
                <div className="row">
                  {['Hide', 'Dismiss'].map((decision) => (
                    <Btn
                      cls="secondary small"
                      key={decision}
                      click={() =>
                        run('moderate', { decision, id: r.id }, undefined, 'Review saved')
                      }
                    >
                      {decision}
                    </Btn>
                  ))}
                </div>
              )}
            </div>
          ))}
          {!d.flags.length && <p>No reports.</p>}
        </Panel>
      )}
      <div className="oneLinks marketBar">
        <A href="market" aria-current={!requests ? 'page' : undefined}>
          Catalogue · {d.listings.length}
        </A>
        <A href="market?view=requests" aria-current={requests ? 'page' : undefined}>
          Requests · {threads.length}
        </A>
      </div>
      {requests ? (
        <Panel title="Quotes and orders">
          {!seller && !admin && <Compare quotes={threads} />}
          {threads.map((r) => (
            <Thread key={r.id} item={r} />
          ))}
          {!threads.length && (
            <Empty>
              No quote requests yet. <A href="market">View catalogue</A>
            </Empty>
          )}
        </Panel>
      ) : (
        <>
          <div className="marketBar">
            <Query label="Search products or suppliers" value={query} set={set} />
            <Choices
              items={['All categories', ...productTypes]}
              value={category}
              set={filter}
              label="Category"
            />
          </div>
          <div className="marketGrid">
            {items.map((l) => (
              <Panel key={l.id}>
                <div className="row">
                  <Sprite n={[2, 1, 4, 0][productTypes.indexOf(l.category)]} />
                  <Tag>{l.category}</Tag>
                  {(seller || admin) && <Tag>{l.state}</Tag>}
                </div>
                <h3>{l.title}</h3>
                <b>
                  {money(l.price, l.currency)} / {l.unit}
                </b>
                <p>{l.details}</p>
                <small>
                  Minimum {l.minimum} · {l.stock} · {l.delivery || 'Ask about delivery'}
                </small>
                <button
                  className="plain"
                  onClick={() =>
                    open(
                      <>
                        <h2>{l.business}</h2>
                        <Tag>{l.supplierState}</Tag>
                        <p>
                          {l.location} · {l.country}
                        </p>
                        <p>{l.bio}</p>
                        <Btn
                          click={() => {
                            set(l.business)
                            filter('All categories')
                            open(null)
                          }}
                        >
                          View catalogue
                        </Btn>
                      </>,
                    )
                  }
                >
                  {l.business} · {l.location}
                </button>
                <div className="row">
                  {seller
                    ? l.state !== 'Removed' && (
                        <Btn
                          cls="secondary small"
                          click={() =>
                            run(
                              'listingState',
                              { id: l.id, state: l.state === 'Listed' ? 'Paused' : 'Listed' },
                              undefined,
                              'Listing updated',
                            )
                          }
                        >
                          {l.state === 'Listed' ? 'Pause listing' : 'List again'}
                        </Btn>
                      )
                    : !admin && (
                        <>
                          <Btn
                            disabled={l.stock === 'Out of stock'}
                            click={() => open(<Quote item={l} />)}
                          >
                            Request quote
                          </Btn>
                          <button
                            className="plain"
                            onClick={() =>
                              open(
                                <>
                                  <h2>Report {l.title}</h2>
                                  <Form
                                    button="Submit report"
                                    submit={(p: Row) =>
                                      run(
                                        'reportListing',
                                        { ...p, id: l.id },
                                        undefined,
                                        'Report sent for review',
                                      )
                                    }
                                  >
                                    <Field
                                      name="reason"
                                      label="Reason"
                                      type="area"
                                      wide
                                      maxLength={500}
                                    />
                                  </Form>
                                </>,
                              )
                            }
                          >
                            Report
                          </button>
                        </>
                      )}
                </div>
              </Panel>
            ))}
          </div>
          {!items.length && (
            <Empty>
              {d.listings.length ? (
                'No listings match these filters.'
              ) : seller ? (
                'Add your first product or service.'
              ) : m.scope && m.id === d.root && !d.roles.some((u: Row) => u.role === 'supplier') ? (
                <>
                  <p>This older demo has no sample supplier yet.</p>
                  <Btn click={() => run('sampleMarket', {}, undefined, 'Sample catalogue ready')}>
                    Load sample catalogue
                  </Btn>
                </>
              ) : (
                'No eligible listings yet. Verified suppliers will appear here.'
              )}
            </Empty>
          )}
        </>
      )}
    </>
  )
}
export function Business() {
  const { d, open, run } = useApp(),
    plan = d.businessPlan
  return (
    <>
      <Heading title="Business reports" desc="Pricing experiment · No charge" />
      <Panel title={plan + ' · USD ' + d.plans[plan] + ' per month'}>
        <p>
          Test a breakdown of requests by product or service and status. Basic scheduling and
          enquiries remain free.
        </p>
        <div className="row">
          {d.reportTrial && (
            <Btn
              click={async () => {
                const r = await run('businessReport')
                if (r)
                  open(
                    <>
                      <h2>Activity by status</h2>
                      {r.report.map((x: Row, i: number) => (
                        <p key={i}>
                          {x.label} · {x.status} · {x.total}
                        </p>
                      ))}
                      {!r.report.length && <p>No requests yet.</p>}
                    </>,
                  )
              }}
            >
              View report
            </Btn>
          )}
          <Btn
            cls={d.reportTrial ? 'secondary' : 'primary'}
            click={() =>
              run(
                'subscribe',
                { plan, cancel: d.reportTrial },
                undefined,
                d.reportTrial ? 'Trial cancelled' : 'Reporting trial started',
              )
            }
          >
            {d.reportTrial ? 'End trial' : 'Try reporting for free'}
          </Btn>
        </div>
      </Panel>
    </>
  )
}
