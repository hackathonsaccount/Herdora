'use client'
import { OutcomePanel } from './v9'
import { useState } from 'react'
import { CalendarCheck, Check, Clock3, Download, RefreshCw, Users, ListChecks } from 'lucide-react'
import { A, Btn, Empty, Heading, Panel, Query, Tag, useApp } from './ui'
import { type Row, today, dateLabel } from '../lib/common'
import { callbackRows } from '../lib/callbacks'
import { ClinicValue } from './clinic-value'

function useCases() {
  const { d } = useApp()
  return callbackRows(d.appointments, d.officeRows || [], d.officeHistory || [], today())
}
type CaseRow = ReturnType<typeof callbackRows>[number]
const labels: Record<string, string> = {
  Planned: 'Planned',
  Retry: 'No answer',
  Reached: 'Reached',
  Closed: 'Closed without contact',
}
function nameFor(who: string, visit: Row) {
  return who === 'Vet' ? visit.vetName : 'Front desk'
}

export function ClinicShortcut() {
  const { role } = useApp()
  const list = useCases()
  const outstanding = list.filter((x) => x.revision && !x.done)
  return (
    <A href={'/' + role + '/callbacks'} cls="cbShortcut">
      <ListChecks size={29} />
      <div className="grow">
        <b>Callback desk</b>
        <small>
          {outstanding.length} open · {outstanding.filter((x) => x.due <= today()).length} due by
          today
        </small>
      </div>
      <span>Open queue</span>
    </A>
  )
}

function Change({
  item,
  mode,
  after,
}: {
  item: CaseRow
  mode: string
  after: (group: string) => void
}) {
  const { busy, run, open } = useApp()
  const { visit, revision, owner } = item
  const [who, setWho] = useState(owner)
  const [due, setDue] = useState(
    mode === 'Retry' ? today(1) : item.due >= today() && !item.done ? item.due : today(),
  )
  const closing = mode === 'Reached' || mode === 'Closed'
  const title =
    mode === 'Retry'
      ? 'Plan another attempt'
      : mode === 'Reached'
        ? 'Record successful contact'
        : mode === 'Closed'
          ? 'Close without contact'
          : item.done
            ? 'Reopen callback'
            : revision
              ? 'Update callback'
              : 'Plan callback'
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        const r = await run(
          'callback',
          { appointment: visit.id, revision, owner: who, outcome: mode, due },
          undefined,
          closing ? 'Callback outcome saved' : 'Callback plan saved',
        )
        if (r) after(closing ? 'Done' : 'Open')
      }}
    >
      <h2>{title}</h2>
      <p>
        {visit.animalName} · {visit.tag} · {visit.farmerName}
      </p>
      {closing ? (
        <p>
          {mode === 'Reached'
            ? 'Confirm that your team reached the client.'
            : 'Confirm that your team is ending the callback without reaching the client.'}{' '}
          This leaves the appointment and clinical record unchanged.
        </p>
      ) : (
        <>
          <label>
            Responsible person
            <select value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="Desk">Front desk</option>
              <option value="Vet">{visit.vetName}</option>
            </select>
          </label>
          <label>
            Due date (UTC)
            <input
              type="date"
              required
              min={today()}
              max={today(365)}
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          <small>
            {mode === 'Retry' ? 'Logs an unanswered attempt and schedules the next one. ' : ''}Only
            the scheduling team and assigned vet see this task. No message will be sent.
          </small>
        </>
      )}
      <div className="row">
        <button
          disabled={
            busy ||
            (!item.done &&
              mode === 'Planned' &&
              !!revision &&
              due === item.due &&
              who === item.owner)
          }
          className="btn primary"
        >
          {closing ? 'Confirm outcome' : mode === 'Retry' ? 'Save retry' : 'Save callback'}
        </button>
        <Btn cls="secondary" click={() => open(null)}>
          Cancel
        </Btn>
      </div>
    </form>
  )
}

function saveSummary(items: CaseRow[]) {
  const output = [
    'Visit group,Count',
    ...['Overdue', 'Today', 'Later', 'Done', 'Unplanned'].map(
      (g) => g + ',' + items.filter((x) => x.group === g).length,
    ),
    'Reached,' + items.filter((x) => x.outcome === 'Reached').length,
    'Closed without contact,' + items.filter((x) => x.outcome === 'Closed').length,
    'Unanswered attempts,' +
      items.reduce((n, x) => n + x.trail.filter((t) => t.outcome === 'Retry').length, 0),
  ]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([output.join('\r\n')], { type: 'text/csv' }))
  a.download = 'HERDORA-callback-counts-' + today() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function CallbackDesk() {
  const { d, m, role, busy, run, open, refresh, flash } = useApp()
  const list = useCases()
  const [term, search] = useState('')
  const [filter, choose] = useState('All')
  const [mine, focus] = useState(false)
  const active = list.filter((x) => x.revision && !x.done)
  const completed = list.filter((x) => x.done)
  const reached = completed.filter((x) => x.outcome === 'Reached').length
  const mineRole = role === 'vet' ? 'Vet' : 'Desk'
  const matches = (item: CaseRow, group: string) =>
    group === 'All' || (group === 'Open' ? item.revision > 0 && !item.done : group === item.group)
  const results = list.filter(
    (x) =>
      (!mine || (x.revision > 0 && x.owner === mineRole)) &&
      [x.visit.animalName, x.visit.farmerName, x.visit.vetName, x.visit.tag, x.visit.office]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  )
  const show = results.filter((x) => matches(x, filter))
  const clear = () => {
    focus(false)
    search('')
    choose('All')
  }
  const bella =
    list.find((x) => x.visit.tag === 'COW-001' && x.visit.status === 'Completed') ||
    list.find((x) => x.visit.tag === 'COW-001')
  const alternate =
    m.scope &&
    bella &&
    d.roles.find((u: Row) =>
      role === 'practice' ? u.id === bella.visit.vet : u.role === 'practice',
    )
  function change(item: CaseRow, mode: string) {
    open(
      <Change
        item={item}
        mode={mode}
        after={(g) => {
          clear()
          choose(g)
        }}
      />,
    )
  }
  return (
    <div className="cbDesk">
      <Heading
        title="Callback desk"
        desc="Coordinate client calls for assigned visits. Deadlines use UTC."
      >
        <Btn
          cls="secondary small"
          disabled={busy}
          click={async () => {
            try {
              await refresh()
              flash('Queue refreshed')
            } catch {
              flash('Could not refresh. Check the connection.')
            }
          }}
        >
          <RefreshCw size={16} /> Refresh
        </Btn>
        <Btn cls="secondary small" click={() => saveSummary(list)}>
          <Download size={16} /> Export counts
        </Btn>
      </Heading>
      {m.scope && bella && (
        <div className="cbGuide">
          <div>
            <b>Try Bella’s handoff</b>
            <p>
              {bella.done
                ? 'The outcome is saved. Switch roles to check the shared history, or reopen Bella’s callback.'
                : !bella.revision
                  ? 'Plan a callback for Bella and assign it to her vet.'
                  : bella.owner === 'Desk'
                    ? role === 'practice'
                      ? 'Choose Update on Bella’s row, select her vet and save. Then switch to the vet.'
                      : 'The front desk owns this call. Switch to the practice to hand it to the vet.'
                    : role === 'practice'
                      ? 'Bella’s callback is assigned. Switch to the vet to record the outcome.'
                      : 'Choose Reached or No answer on Bella’s row. Switch back to the practice to check History.'}
            </p>
          </div>
          {alternate && (
            <Btn
              disabled={busy}
              cls="secondary"
              click={() => run('switch', { id: alternate.id }, '/' + alternate.role + '/callbacks')}
            >
              {role === 'practice' ? 'View as Bella’s vet' : 'View as practice'}
            </Btn>
          )}
        </div>
      )}
      <OutcomePanel rows={list} />
      <div className="cbStats">
        {[
          [Clock3, 'Due by today', active.filter((x) => x.due <= today()).length],
          [CalendarCheck, 'Open callbacks', active.length],
          [Check, 'Reached', reached],
          [Users, 'Unplanned visits', list.length - active.length - completed.length],
        ].map(([Icon, name, value]: any) => (
          <div key={name}>
            <Icon size={22} />
            <strong>{value}</strong>
            <span>{name}</span>
          </div>
        ))}
      </div>
      <Panel>
        <div className="cbTools">
          <Query value={term} set={search} label="Search animal, tag, client or vet" />
          <label>
            <input type="checkbox" checked={mine} onChange={(e) => focus(e.target.checked)} />
            {role === 'vet' ? 'Assigned to me' : 'Front desk only'}
          </label>
        </div>
        <div className="cbFilters">
          {['All', 'Open', 'Overdue', 'Today', 'Later', 'Unplanned', 'Done'].map((g) => (
            <button type="button" key={g} aria-pressed={filter === g} onClick={() => choose(g)}>
              {g} · {results.filter((x) => matches(x, g)).length}
            </button>
          ))}
        </div>
        {!show.length && (
          <Empty>
            {list.length ? (
              <>
                <p>No visits match this view.</p>
                <Btn click={clear}>Show all visits</Btn>
              </>
            ) : (
              <>
                <p>
                  Ask the vet to enable scheduling access for the practice, then select that
                  practice on a booking. Eligible visits will appear here.
                </p>
                <A href={'/' + role + (role === 'vet' ? '/profile' : '/team')}>
                  Review team access
                </A>
              </>
            )}
          </Empty>
        )}
        {show.map((x) => (
          <article className="cbRow" key={x.visit.id}>
            <div>
              <h3>
                {x.visit.animalName} · {x.visit.tag}
              </h3>
              <p>
                {x.visit.farmerName} · {x.visit.office}
              </p>
              <small>
                {x.visit.status} visit · {dateLabel(x.visit.start)} · {x.visit.vetName}
              </small>
            </div>
            <div>
              <Tag>{x.done ? labels[x.outcome] : x.group}</Tag>
              <p>{x.revision ? nameFor(x.owner, x.visit) : 'No callback planned'}</p>
              {!!x.due && (
                <small>
                  {x.done ? 'Last due' : 'Due'} {dateLabel(x.due)}
                  {x.outcome === 'Retry' ? ' · Retry' : ''}
                </small>
              )}
            </div>
            <div className="cbAct">
              {!!x.revision && !x.done && (
                <>
                  <Btn cls="primary small" click={() => change(x, 'Reached')}>
                    Reached
                  </Btn>
                  <Btn cls="secondary small" click={() => change(x, 'Retry')}>
                    No answer
                  </Btn>
                </>
              )}
              <Btn
                cls={x.revision ? 'secondary small' : 'primary small'}
                click={() => change(x, 'Planned')}
              >
                {x.done ? 'Reopen' : x.revision ? 'Update' : 'Plan callback'}
              </Btn>
              {!!x.revision && !x.done && (
                <Btn cls="secondary small" click={() => change(x, 'Closed')}>
                  Close
                </Btn>
              )}
            </div>
            {!!x.revision && (
              <details>
                <summary>History · {x.trail.length}</summary>
                {x.trail.map((row) => (
                  <p key={row.revision}>
                    {row.created} UTC · {row.changedBy === 'Vet' ? x.visit.vetName : 'Front desk'} ·{' '}
                    {labels[row.outcome]} · {nameFor(row.owner, x.visit)} · Due {dateLabel(row.due)}
                  </p>
                ))}
              </details>
            )}
          </article>
        ))}
      </Panel>
      <p className="cbFine">
        The export contains totals for all eligible visits, without names or notes. Completed
        callbacks include clients reached and calls closed without contact. Unplanned visits may not
        need a call.
      </p>
      {role === 'practice' && <ClinicValue />}
    </div>
  )
}
