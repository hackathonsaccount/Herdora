'use client'
import { practiceLink } from './practice-links'
import { VideoRoom } from './video-room'
import { Bell, Clock, MapPin, MessagesSquare, Stethoscope } from 'lucide-react'
import { useState } from 'react'
import type { Row } from '../lib/common'
import { dateLabel, ended, slots, timeLabel, today } from '../lib/common'
import { Checkout } from './billing'
import { AnimalForm, Timeline, animalOptions } from './herd'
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
  matches,
  titles,
  useApp,
} from './ui'

function Directory() {
  const { d, open, params } = useApp(),
    animal = d.animals.find((a: Row) => a.id === params.get('animal'))
  const [q, search] = useState(''),
    [sp, setSp] = useState(animal?.species || 'All species'),
    [verification, setVerification] = useState('All profiles'),
    [service, setService] = useState('All visits'),
    [when, setWhen] = useState('Any time')
  const list = d.vets.filter(
    (v: Row) =>
      matches(
        [
          v.name,
          v.profile.location,
          v.profile.country,
          v.profile.specialty,
          v.profile.languages,
        ].join(' '),
        q,
      ) &&
      (verification === 'All profiles' || (verification === 'Demo only' ? !!v.scope : !v.scope)) &&
      (sp === 'All species' || v.profile.species.includes(sp)) &&
      (service === 'All visits' || v.profile.services.includes(service)) &&
      (when === 'Any time' ||
        v.slots.some(
          (s: string) => Date.parse(s) < Date.now() + (when === 'Next 24 hours' ? 1 : 7) * 86400000,
        )),
  )
  return (
    <>
      <Heading title="Find a veterinarian" desc="Visit times are shown in your local time zone." />
      {animal && (
        <p className="callout">
          {animal.name} · {animal.tag} {params.has('record') ? ' · Intake summary attached' : ''}
        </p>
      )}
      <div className="filters">
        <Query label="Name, location or specialty" value={q} set={search} />
        <Choices
          label="Species"
          items={['All species', 'Cattle', 'Sheep']}
          value={sp}
          set={setSp}
        />
        <Choices
          label="Visit type"
          items={['All visits', 'Virtual', 'In-person']}
          value={service}
          set={setService}
        />
        <Choices
          label="Verification"
          items={['All profiles', 'Verified only', 'Demo only']}
          value={verification}
          set={setVerification}
        />
        <Choices
          label="Availability"
          items={['Any time', 'Next 24 hours', 'Next 7 days']}
          value={when}
          set={setWhen}
        />
      </div>
      <div className="vetgrid">
        {list.map((v: Row) => {
          const x = v.profile
          return (
            <Panel key={v.id}>
              <div className="row">
                <Sprite n={x.avatar ?? 6} size={75} />
                <div className="grow">
                  <Tag>{v.scope ? 'Demo veterinarian' : 'Verified'}</Tag>
                  <h2>{v.name}</h2>
                  <small>
                    {v.scope
                      ? 'Fictional profile · Demo only'
                      : x.qualifications + ' · ' + x.experience + ' years'}
                  </small>
                </div>
              </div>
              <h3>{x.specialty}</h3>
              <p>{x.bio}</p>
              <div className="metas">
                <span>
                  <MapPin />
                  {x.location}, {x.country}
                </span>
                <span>
                  <MessagesSquare />
                  {x.languages}
                </span>
                <span>
                  <Stethoscope />
                  {x.species} · {x.services}
                </span>
                <span>
                  <Clock />
                  {v.slots.length ? timeLabel(v.slots[0]) : 'No open times in 30 days'}
                </span>
              </div>
              <div className="spread">
                <b>${x.fee} / visit</b>
                <Btn
                  cls="primary small"
                  disabled={!v.slots.length}
                  click={() => {
                    if (d.animals.some((a: Row) => x.species.includes(a.species)))
                      void fetch(practiceLink('/api'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'discover', vet: v.id }),
                      }).catch(() => {})
                    open(
                      d.animals.some((a: Row) => x.species.includes(a.species)) ? (
                        <Booking v={v} service={service} />
                      ) : (
                        <AnimalForm />
                      ),
                    )
                  }}
                >
                  {d.animals.some((a: Row) => x.species.includes(a.species))
                    ? 'Book visit'
                    : 'Add animal'}
                </Btn>
              </div>
            </Panel>
          )
        })}
      </div>
      {!list.length && <Empty icon={0}>No vets match your filters.</Empty>}
    </>
  )
}
function SlotPicker({ available, set, value }: any) {
  const dates = [...new Set<string>(available.map((s: string) => dateLabelLocal(s)))]
  const day = dateLabelLocal(value)
  return (
    <>
      <label>
        Date
        <Choices
          label="Date"
          items={dates}
          value={day}
          set={(x: string) => set(available.find((s: string) => dateLabelLocal(s) === x))}
        />
      </label>
      <label>
        Time
        <Choices
          label="Time"
          value={value}
          set={set}
          items={available
            .filter((s: string) => dateLabelLocal(s) === day)
            .map((s: string) => [s, timeLabel(s).split(', ').slice(1).join(', ') || timeLabel(s)])}
        />
      </label>
    </>
  )
}
function dateLabelLocal(s: string) {
  return new Date(s).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}
function Booking({ v, service }: any) {
  const { d, run, params, busy } = useApp(),
    animals = d.animals.filter((a: Row) => v.profile.species.includes(a.species))
  const [animal, setAnimal] = useState(
      animals.find((a: Row) => a.id === params.get('animal')) || animals[0],
    ),
    [start, set] = useState(v.slots[0])
  const intake = d.records.find((r: Row) => r.id === params.get('record') && r.animal === animal.id)
  const [review, show] = useState<Row | null>(null)
  return (
    <>
      <h2>{review ? 'Review request' : 'Book a visit'}</h2>
      <p>
        {v.name} · ${v.profile.fee} {v.scope ? ' · Demo only' : ''}
      </p>
      <div hidden={!!review}>
        <Form
          button="Review request"
          submit={(p: Row) => show({ ...p, start, animal: animal.id, vet: v.id })}
        >
          <label>
            Animal
            <Choices
              label="Animal"
              value={animal.id}
              items={animalOptions({ animals })}
              set={(id: string) => setAnimal(animals.find((a: Row) => a.id === id))}
            />
          </label>
          <Field
            name="service"
            label="Visit type"
            options={v.profile.services.split(' & ')}
            value={service}
          />
          {v.offices.length > 0 && (
            <Field
              label="Scheduling practice"
              name="office"
              wide
              options={[['', 'Independent visit'], ...v.offices.map((o: Row) => [o.id, o.name])]}
              value={v.scope ? v.offices[0].id : ''}
            />
          )}
          <SlotPicker available={v.slots} set={set} value={start} />
          <Field
            key={animal.id}
            type="area"
            label={intake ? 'Concern with intake summary' : 'What is the concern?'}
            name="concern"
            value={intake?.description}
            rows={intake ? 8 : 4}
            maxLength={5000}
            wide
          />
        </Form>
      </div>
      {review && (
        <div className="stack">
          <div className="summary">
            <b>
              {animal.name} · {animal.tag}
            </b>
            <p>
              {review.service} · {timeLabel(start)}
            </p>
            <p className="pre">{review.concern}</p>
          </div>
          <p>
            Submitting shares this animal’s health history and documents with {v.name}.{' '}
            {review.office && (
              <>
                Scheduling details will also be shared with{' '}
                {v.offices.find((o: Row) => o.id === review.office)?.name}.{' '}
              </>
            )}
            Access expires 30 days after the visit. You can end it earlier after completion.{' '}
            {v.scope
              ? 'This fictional vet is available through the role switcher only. No professional will be contacted.'
              : 'The veterinarian must confirm this request.'}{' '}
            No charge today.
          </p>
          <Btn
            disabled={busy}
            click={() =>
              run('book', review, '/farmer/appointments', 'Visit requested for ' + animal.name)
            }
          >
            Submit request
          </Btn>
          <Btn cls="secondary" click={() => show(null)}>
            Edit details
          </Btn>
        </div>
      )}
    </>
  )
}
function Reschedule({ a }: any) {
  const { m, d, run } = useApp(),
    v = m.role === 'practice' ? d.staff.find((s: Row) => s.vet === a.vet) : m
  const available = slots(
    v,
    d.appointments
      .filter((b: Row) => b.id !== a.id && b.vet === a.vet && !ended.includes(b.status))
      .map((b: Row) => b.start),
  ).filter((s) => s !== a.start)
  const [start, set] = useState(available[0])
  return (
    <>
      <h2>Propose a new time</h2>
      <p>This moves the reservation. The farmer must accept before you can complete the visit.</p>
      <p>
        {a.animalName} · {a.vetName}
      </p>
      {start ? (
        <Form
          button="Propose new time"
          submit={() =>
            run(
              'status',
              { id: a.id, status: 'Rescheduled', start },
              undefined,
              'New time proposed for farmer approval',
            )
          }
        >
          <SlotPicker available={available} value={start} set={set} />
        </Form>
      ) : (
        <p>No times available.</p>
      )}
    </>
  )
}
function ApptButtons({ a }: any) {
  const { d, role, run, open } = useApp(),
    v = role === 'vet',
    f = role === 'farmer',
    p = role === 'practice',
    staff = p && d.staff.find((x: Row) => x.vet === a.vet)?.permission === 'Scheduling',
    active = ['Requested', 'Confirmed', 'Rescheduled'].includes(a.status)
  const status = (s: string) =>
    run(
      'status',
      { id: a.id, status: s, start: a.start },
      undefined,
      'Appointment ' + s.toLowerCase(),
    )
  const ask = (s: string, label: string) =>
    open(
      <>
        <h2>{label}?</h2>
        <p>
          {a.animalName} · {timeLabel(a.start)}
        </p>
        <Btn click={() => status(s)}>Confirm</Btn>
      </>,
    )
  return (
    <div className="row miniactions">
      {a.status === 'Rescheduled' &&
        (f ? (
          <Btn click={() => ask('Confirmed', 'Accept this time')}>Accept new time</Btn>
        ) : (
          <small>Awaiting farmer approval</small>
        ))}
      {f &&
        a.status === 'Completed' &&
        (a.withdrawn ? (
          <Tag>Sharing ended</Tag>
        ) : (
          <Btn
            cls="secondary"
            click={() =>
              open(
                <>
                  <h2>End record sharing?</h2>
                  <p>
                    {a.vetName} will lose access to {a.animalName}’s timeline and files through this
                    visit. Other open or completed visits can still grant access. Visit details and
                    messages remain available.
                  </p>
                  <Btn
                    click={() =>
                      run('withdraw', { id: a.id }, undefined, 'Sharing ended for this visit')
                    }
                  >
                    End sharing
                  </Btn>
                </>,
              )
            }
          >
            End sharing
          </Btn>
        ))}
      {f && a.status === 'Requested' && a.demo && d.roles.some((u: Row) => u.id === a.vet) && (
        <Btn
          cls="primary"
          click={() =>
            run('switch', { id: a.vet }, '/vet/appointments', 'Review the request as ' + a.vetName)
          }
        >
          Review as {a.vetName}
        </Btn>
      )}
      {v && a.status === 'Completed' && a.demo && d.roles.some((u: Row) => u.id === a.farmer) && (
        <Btn click={() => run('switch', { id: a.farmer }, '/farmer/animals/' + a.animal)}>
          View as farmer
        </Btn>
      )}
      {(v || staff) && a.status === 'Requested' && (
        <Btn click={() => status('Confirmed')}>Accept request</Btn>
      )}
      {!p && active && (
        <A cls="btn primary" href={'/' + role + '/consultations/' + a.id}>
          {a.status !== 'Confirmed' ? 'Messages' : 'Open consultation'}
        </A>
      )}
      {!p && a.status === 'Completed' && (
        <A cls="btn secondary" href={'/' + role + '/consultations/' + a.id}>
          View notes
        </A>
      )}
      {(v || staff) && active && (
        <Btn cls="secondary" click={() => open(<Reschedule a={a} />)}>
          Reschedule
        </Btn>
      )}
      {(v || staff) && active && a.status === 'Confirmed' && (
        <Btn cls="secondary" click={() => ask('No-show', 'Mark no-show')}>
          No-show
        </Btn>
      )}
      {(f || v || staff) && active && (
        <Btn
          cls="secondary"
          click={() =>
            ask(
              a.status === 'Requested' && !f ? 'Declined' : 'Cancelled',
              a.status === 'Requested' && !f ? 'Decline request' : 'Cancel visit',
            )
          }
        >
          {a.status === 'Requested' && !f ? 'Decline' : 'Cancel visit'}
        </Btn>
      )}
      {f && a.status === 'Completed' && !a.payment && (
        <Btn click={() => open(<Checkout a={a} />)}>Demo checkout</Btn>
      )}
      {a.payment && <Tag>{a.payment}</Tag>}
    </div>
  )
}
function Appointments() {
  const { d, role, sub, page, params } = useApp(),
    [filter, set] = useState(params.get('status') || 'All visits'),
    [date, setDate] = useState(params.get('date') || ''),
    [week, setWeek] = useState(0),
    [q, search] = useState('')
  if (sub) return <Room />
  const list: Row[] = d.appointments.filter(
    (a: Row) =>
      (!date || a.start.startsWith(date)) &&
      (filter === 'All visits' ||
        a.status === filter ||
        (filter === 'Upcoming' && a.status === 'Confirmed' && Date.parse(a.start) > Date.now())) &&
      matches(a.animalName + ' ' + a.tag + ' ' + a.vetName + ' ' + a.farmerName, q),
  )
  const order = [
    'Requested',
    'Confirmed',
    'Rescheduled',
    'Completed',
    'Declined',
    'Cancelled',
    'No-show',
  ]
  list.sort(
    (a, b) =>
      order.indexOf(a.status) - order.indexOf(b.status) ||
      (a.status === 'Requested' ? b.created.localeCompare(a.created) : 0),
  )
  return (
    <>
      <Heading title={titles[page]} desc="Times shown in your local time zone.">
        {role === 'farmer' && (
          <A cls="btn primary" href="/farmer/veterinarians">
            Book a vet
          </A>
        )}
      </Heading>
      {page === 'appointments' && role !== 'farmer' && (
        <Panel cls="agenda">
          <div className="spread">
            <h2>{dateLabel(today(week * 7))} · Week in UTC</h2>
            <div className="row">
              <button className="plain" onClick={() => setWeek(week - 1)}>
                Earlier
              </button>
              <button
                className="plain"
                onClick={() => {
                  setWeek(0)
                  setDate('')
                }}
              >
                This week
              </button>
              <button className="plain" onClick={() => setWeek(week + 1)}>
                Later
              </button>
            </div>
          </div>
          <div className="week">
            {Array.from({ length: 7 }, (_, i) => today(week * 7 + i)).map((day) => {
              const count = d.appointments.filter(
                (x: Row) => x.start.startsWith(day) && !ended.includes(x.status),
              ).length
              return (
                <button
                  key={day}
                  aria-label={dateLabel(day) + ' · ' + count + ' visits'}
                  aria-pressed={date === day}
                  onClick={() => {
                    setDate(date === day ? '' : day)
                    set('All visits')
                    search('')
                  }}
                >
                  <small>
                    {new Date(day).toLocaleDateString('en-US', {
                      weekday: 'short',
                      timeZone: 'UTC',
                    })}
                  </small>
                  <b>{Number(day.slice(-2))}</b>
                  <small>{count || '–'}</small>
                </button>
              )
            })}
          </div>
        </Panel>
      )}
      <div className="filters">
        <Query value={q} set={search} label="Search visits" />
        <label className="visitDay">
          Day (UTC)
          <input
            type="date"
            aria-label="Filter visits by UTC date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {date && (
          <Btn cls="secondary" click={() => setDate('')}>
            Clear date
          </Btn>
        )}
        <Choices
          value={filter}
          set={set}
          label="Status"
          items={['All visits', 'Upcoming', ...order]}
        />
      </div>
      <div className="stack">
        {list.map((a) => (
          <Panel key={a.id}>
            <div className="spread">
              <h2>
                {role !== 'practice' && d.animals.some((x: Row) => x.id === a.animal) ? (
                  <A href={(role === 'vet' ? '/vet/patients/' : '/farmer/animals/') + a.animal}>
                    {a.animalName} · {a.tag}
                  </A>
                ) : (
                  a.animalName
                )}
              </h2>
              <Tag>{a.status}</Tag>
            </div>
            <b>
              {timeLabel(a.start)} · {a.service}
            </b>
            <p>
              {role === 'farmer' ? a.vetName : a.farmerName}
              {role === 'practice' ? ' · ' + a.vetName : ''} · ${a.price}
              {a.office ? ' · ' + a.office : ''}
              {a.demo ? ' · Demo' : ''}
            </p>
            {a.concern && <p className="pre">{a.concern}</p>}
            {page === 'messages' &&
              d.messages
                .filter((x: Row) => x.appointment === a.id)
                .slice(-1)
                .map((x: Row) => (
                  <p key={x.id}>
                    <b>{x.name}</b> {x.body}
                  </p>
                ))}
            <ApptButtons a={a} />
          </Panel>
        ))}
        {!list.length && <Empty icon={0}>No matching appointments.</Empty>}
      </div>
    </>
  )
}
function Room() {
  const { d, role, sub, m, run, go } = useApp(),
    a = d.appointments.find((x: Row) => x.id === sub),
    v = role === 'vet',
    messages = d.messages.filter((x: Row) => x.appointment === sub)
  if (!a) return <Empty>Visit unavailable.</Empty>
  const done = a.status === 'Completed',
    active = a.status === 'Confirmed',
    viewable = d.animals.some((x: Row) => x.id === a.animal)
  return (
    <>
      <Heading
        title={a.animalName + ' · ' + a.service + ' visit'}
        desc={timeLabel(a.start) + ' · ' + a.vetName}
      >
        <Tag>{a.status}</Tag>
        {viewable && (
          <A cls="btn secondary" href={(v ? '/vet/patients/' : '/farmer/animals/') + a.animal}>
            Animal profile
          </A>
        )}
      </Heading>
      <div className="two">
        <div className="stack">
          {active && a.service === 'Virtual' && <VideoRoom key={a.id} appointment={a} />}
          <Panel title="Presenting concern">
            <p className="pre">{a.concern}</p>
            {a.status === 'Requested' && v && (
              <Btn click={() => run('status', { id: a.id, status: 'Confirmed' })}>
                Accept request
              </Btn>
            )}
          </Panel>
          {done && (
            <Panel title="Visit summary">
              {v && a.demo && d.roles.some((u: Row) => u.id === a.farmer) && (
                <Btn click={() => run('switch', { id: a.farmer }, '/farmer/animals/' + a.animal)}>
                  Return to {a.animalName}’s farm record
                </Btn>
              )}
              {viewable ? (
                <Timeline records={d.records.filter((r: Row) => r.appointment === sub)} />
              ) : (
                <p>Record sharing for this patient has ended.</p>
              )}
            </Panel>
          )}
          {v && active && (
            <Panel title="Clinical notes">
              <Form
                cls="stack"
                button="Complete consultation"
                submit={(p: Row) =>
                  run('complete', { ...p, id: sub }, undefined, 'Visit added to the health record')
                }
              >
                <Field
                  name="description"
                  label="Presenting concern"
                  value={a.concern}
                  type="area"
                />
                <Field
                  name="history"
                  label="History provided (optional)"
                  type="area"
                  optional
                  maxLength={2000}
                />
                <Field
                  name="findings"
                  label="Examination findings (if examined)"
                  type="area"
                  optional
                  maxLength={2000}
                />
                <Field name="observations" label="Clinical observations" type="area" />
                <Field name="assessment" label="Preliminary assessment" type="area" />
                <Field name="next" label="Recommended next steps" type="area" />
                <Field
                  name="treatment"
                  label="Treatment documentation (optional)"
                  optional
                  type="area"
                />
                <Field name="follow" label="Follow-up instructions (optional)" optional />
                <Field
                  name="due"
                  type="date"
                  min={today()}
                  label="Follow-up date (optional)"
                  optional
                />
                <small>Completion adds a permanent entry to the shared animal record.</small>
              </Form>
            </Panel>
          )}
        </div>
        <Panel title="Visit messages">
          <div className="thread">
            {messages.map((msg: Row) => (
              <div className={msg.author === m.id ? 'bubble mine' : 'bubble'} key={msg.id}>
                <small>
                  {msg.name} · {msg.created} UTC
                </small>
                {msg.body}
              </div>
            ))}
            {!messages.length && <p>No messages yet.</p>}
          </div>
          {active || a.status === 'Requested' || a.status === 'Rescheduled' ? (
            <Form
              cls="stack"
              button="Send message"
              submit={async (p: Row, f: HTMLFormElement) => {
                if (await run('message', { id: a.id, ...p })) f.reset()
              }}
            >
              <Field name="body" type="area" maxLength={2000} label="Your message" />
            </Form>
          ) : (
            <p>This visit is closed.</p>
          )}
        </Panel>
      </div>
    </>
  )
}
function Notifications() {
  const { run, d, role, go } = useApp(),
    unread = d.notices.filter((x: Row) => !x.read)
  return (
    <>
      <Heading title="Notifications">
        {unread.length > 0 && (
          <Btn click={() => run('read', { ids: unread.map((n: Row) => n.id) })}>Mark all read</Btn>
        )}
      </Heading>
      <Panel>
        {d.notices.map((n: Row) => (
          <button
            key={n.id}
            className="listrow note"
            onClick={async () => {
              if (!n.read) await run('read', { ids: [n.id] })
              go('/' + role + '/' + n.link)
            }}
          >
            <Bell size={18} />
            <div className="grow">
              {n.body}
              <small>{dateLabel(n.created)}</small>
            </div>
            {!n.read && <Tag>New</Tag>}
          </button>
        ))}
        {!d.notices.length && <Empty icon={1}>No notifications yet.</Empty>}
      </Panel>
    </>
  )
}

export { Appointments, Directory, Notifications }
