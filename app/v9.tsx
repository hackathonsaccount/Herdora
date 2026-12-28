'use client'
import { A, Sprite, useApp } from './ui'
import { CheckCircle2, Circle } from 'lucide-react'
import { today, type Row } from '../lib/common'
import { handoffs } from '../lib/outcomes'
export function StartHere() {
  const { d, m } = useApp()
  const count = d.animals.length,
    has = d.records.some((r: Row) => r.kind === 'Observation')
  if (count && has && d.resources?.revision && !m.scope) return null
  const links = [
    ['Register livestock', '/farmer/herd', count > 0],
    ['Log a change', count ? '/farmer/animals/' + d.animals[0].id : '/farmer/herd', has],
    ['Add supplies', '/farmer/twin?multi=1', !!d.resources?.revision],
  ]
  return (
    <section className="v9start">
      <div className="row">
        <Sprite n={3} size={48} />
        <div>
          <div className="v9kicker">{m.scope ? 'SAMPLE FARM' : 'FARM SETUP'}</div>
          <h2>
            {m.scope
              ? 'Try a morning round'
              : !count
                ? 'Start with one ear tag'
                : !has
                  ? 'Capture the first observation'
                  : 'Plan your supplies'}
          </h2>
        </div>
      </div>
      <div className="v9links">
        {m.scope ? (
          <>
            <A href="/farmer/one?mode=review">Find missed follow-ups</A>
            <A href="/farmer/twin?multi=1&delay=10">Test a late truck</A>
            <A href="/demo?clinic=1">Try the clinic desk</A>
          </>
        ) : (
          links.map(([t, url, ok]) => (
            <A key={String(t)} href={url}>
              {ok ? <CheckCircle2 size={18} /> : <Circle size={18} />} {t}
            </A>
          ))
        )}
      </div>
    </section>
  )
}
export function OutcomePanel({ rows }: { rows: Row[] }) {
  const h = handoffs(rows, today()),
    x = h.all
  const action = h.overdue
    ? 'Review ' + h.overdue + ' overdue callback' + (h.overdue === 1 ? '' : 's')
    : h.pending
      ? 'Check ' + h.pending + ' pending retries'
      : h.unplanned
        ? 'Check ' + h.unplanned + ' completed visits with no plan'
        : 'No overdue calls in this view'
  return (
    <details className="v9out">
      <summary>30-day follow-up report · {action}</summary>
      <p>
        Latest closure per visible visit since {h.since} UTC. Reopened calls stay open. Contact
        records describe calls, not animal health.
      </p>
      <div className="v9stats">
        <div>
          <small>Client reached</small>
          <b>
            {x.reached} / {x.closed}
          </b>
          <span>closed calls</span>
        </div>
        <div>
          <small>Reached by due date</small>
          <b>
            {x.timely} / {x.reached}
          </b>
          <span>latest due date</span>
        </div>
        <div>
          <small>Reached after a retry</small>
          <b>
            {x.recovered} / {x.retry}
          </b>
          <span>closed with a retry</span>
        </div>
      </div>
      <p>
        Front desk reached {h.desk.reached} of {h.desk.closed} closed calls. Vets reached{' '}
        {h.vet.reached} of {h.vet.closed}.{' '}
        {x.closed === 0
          ? 'Log a callback result to start measuring.'
          : 'Use this as a process check. Each team may handle different cases.'}
      </p>
    </details>
  )
}
