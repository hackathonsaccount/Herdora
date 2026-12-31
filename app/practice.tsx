'use client'
import { useState } from 'react'
import type { Row } from '../lib/common'
import { ended, slots, timeLabel } from '../lib/common'
import { SupplierFields, FarmFields, Hours, PracticeFields, VetFields } from './accounts'
import { A, Btn, Empty, Field, Form, Heading, Panel, Query, Tag, matches, useApp } from './ui'

function Availability() {
  const { m, run, d } = useApp(),
    times = slots(
      m,
      d.appointments.filter((a: Row) => !ended.includes(a.status)).map((a: Row) => a.start),
    )
  return (
    <>
      <Heading
        title="Availability"
        desc="Existing reservations stay in place when you update your schedule."
      />
      <div className="two">
        <Panel title="Working hours">
          <Form submit={(p: Row) => run('hours', p, undefined, 'Availability saved')}>
            <Hours p={m.profile} />
          </Form>
        </Panel>
        <Panel title="Next available times">
          <p>In your device time zone</p>
          {times.slice(0, 10).map((s) => (
            <div key={s} className="detail">
              {timeLabel(s)}
            </div>
          ))}
          {!times.length && <p>No open slots this month.</p>}
        </Panel>
      </div>
    </>
  )
}
function SettingsPage() {
  const { d, m, role, run, open } = useApp()
  const [code, showCode] = useState('')
  return (
    <>
      <Heading title="Account settings" desc={m.email || 'Demo profile'}>
        <Tag>{m.state}</Tag>
      </Heading>
      <div className="narrow stack">
        <Panel title="Profile">
          <Form submit={(p: Row) => run('settings', p, undefined, 'Profile updated')}>
            <Field name="name" label="Full name" value={m.name} wide />
            {role === 'farmer' ? (
              <FarmFields f={d.farm} />
            ) : role === 'vet' ? (
              <>
                <VetFields p={m.profile} />
                <small className="wide">
                  Changing your name, license, country or qualifications requires a new review.
                </small>
              </>
            ) : role === 'supplier' ? (
              <SupplierFields p={m.profile} />
            ) : (
              <PracticeFields p={m.profile} />
            )}
          </Form>
        </Panel>
        {role === 'vet' && (
          <Panel title="Practice access">
            <StaffList manage />
          </Panel>
        )}
        {!m.scope && m.email && role !== 'admin' && (
          <Panel title="Account recovery">
            <p>
              Save a single-use code somewhere private. Creating a new code replaces your previous
              one.
            </p>
            {code ? (
              <>
                <p style={{ overflowWrap: 'anywhere' }}>
                  <code>{code}</code>
                </p>
                <Btn click={() => showCode('')}>I saved it · hide code</Btn>
              </>
            ) : (
              <Form
                button="Create replacement code"
                submit={async (p: Row) => {
                  const result = await run('recoveryCode', { ...p, confirm: true })
                  if (result) showCode(result.code)
                }}
              >
                <Field
                  type="password"
                  name="password"
                  label="Confirm current password"
                  autoComplete="current-password"
                  wide
                />
              </Form>
            )}
          </Panel>
        )}
        <Panel title="Account">
          <small>Account ID · {m.id}</small>
          <p>
            <A href="/privacy">Data access and privacy</A>
          </p>
          {d.isOwner && (
            <Btn click={() => run('adminAccess', {}, '/admin/dashboard')}>
              Platform administration
            </Btn>
          )}
          <Btn
            cls="secondary"
            click={() => {
              const {
                me,
                farm,
                animals,
                records,
                appointments,
                tasks,
                cash,
                messages,
                documents,
                enquiries,
                subscription,
                transactions,
              } = d
              const file = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        me,
                        farm,
                        animals,
                        records,
                        appointments,
                        tasks,
                        cash,
                        messages,
                        documents,
                        enquiries,
                        subscription,
                        transactions,
                        wholeFarm: d.whole,
                        intelligence: d.v11,
                        inventory: d.resources,
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: 'application/json' },
                ),
              )
              const a = document.createElement('a')
              a.href = file
              a.download = 'herdora-export.json'
              a.click()
              setTimeout(() => URL.revokeObjectURL(file), 5000)
            }}
          >
            Export workspace data
          </Btn>
          <small>
            JSON export includes accessible records and document names. Download attachments
            separately from each timeline.
          </small>
          {!m.scope &&
            (d.deletion ? (
              <p>Account deletion · {d.deletion.state}</p>
            ) : (
              <button
                className="plain"
                onClick={() =>
                  open(
                    <>
                      <h2>Request account deletion?</h2>
                      <p>
                        This sends a request for manual review. Account data stays in place until
                        the review is complete.
                      </p>
                      <Btn
                        click={() =>
                          run('deleteRequest', { confirm: true }, undefined, 'Request submitted')
                        }
                      >
                        Submit deletion request
                      </Btn>
                    </>,
                  )
                }
              >
                Request account deletion
              </button>
            ))}
          <Btn cls="secondary" click={() => run('logout', {}, '/')}>
            Sign out
          </Btn>
        </Panel>
      </div>
    </>
  )
}
function StaffList({ manage = false }) {
  const { role, run, d } = useApp(),
    v = role === 'vet'
  return (
    <>
      {d.staff.map((s: Row) => {
        const change = (permission: string) =>
          run(
            'staff',
            { vet: s.vet, practice: s.practice, permission },
            undefined,
            'Team access updated',
          )
        return (
          <div className="entry" key={s.vet + s.practice}>
            <div className="spread">
              <b>{v ? s.practiceName : s.name}</b>
              <Tag>{s.permission}</Tag>
            </div>
            {manage && (
              <div className="row miniactions">
                {s.permission === 'Invited'
                  ? v && <Btn click={() => change('Viewer')}>Accept invite</Btn>
                  : !v && (
                      <Btn
                        cls="secondary"
                        click={() => change(s.permission === 'Viewer' ? 'Scheduling' : 'Viewer')}
                      >
                        {s.permission === 'Viewer' ? 'Allow scheduling' : 'Restrict to viewing'}
                      </Btn>
                    )}
                <Btn cls="secondary" click={() => change('Remove')}>
                  {v ? 'Leave or decline' : 'Remove'}
                </Btn>
              </div>
            )}
          </div>
        )
      })}
      {!d.staff.length && <p>No practice memberships.</p>}
    </>
  )
}
function Team() {
  const { run, m } = useApp()
  return (
    <>
      <Heading
        title="Practice team"
        desc="After staff accept an invitation, farmers can assign new bookings to this practice."
      />
      <div className="two">
        <Panel title="Veterinarians">
          <StaffList manage />
        </Panel>
        <Panel title="Team access">
          <p>
            Viewer access shares only visits assigned to this practice and the corresponding client
            directory. Scheduling also allows practice administrators to manage visits.
          </p>
          {m.scope ? (
            <p>Demo staff are fictional. Invitations are available to registered practices.</p>
          ) : (
            <Form
              cls="stack"
              submit={(p: Row) =>
                run('invite', p, undefined, 'Invitation saved to the vet’s profile')
              }
              button="Invite veterinarian"
            >
              <Field type="email" name="email" label="Verified vet’s email" />
            </Form>
          )}
        </Panel>
      </div>
    </>
  )
}
function Clients() {
  const { d } = useApp(),
    [q, set] = useState(''),
    clients = Array.from(new Set<string>(d.appointments.map((a: Row) => a.farmer)))
  return (
    <>
      <Heading title="Practice clients" />
      <Panel>
        <Query value={q} set={set} label="Search clients" />
        {clients.map((k) => {
          const ap = d.appointments.filter((a: Row) => a.farmer === k)
          return (
            matches(ap[0].farmerName, q) && (
              <div key={k} className="entry">
                <h3>{ap[0].farmerName}</h3>
                <p>
                  {ap.length} visits ·{' '}
                  {Array.from(new Set(ap.map((a: Row) => a.animalName))).join(', ')}
                </p>
                <A href="appointments">Manage visits</A>
              </div>
            )
          )
        })}
        {!clients.length && <Empty>No client visits yet.</Empty>}
      </Panel>
    </>
  )
}

export { Availability, Clients, SettingsPage, StaffList, Team }
