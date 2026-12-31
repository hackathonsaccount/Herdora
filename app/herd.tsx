'use client'
import { practiceLink } from './practice-links'
import { CareTrail } from './bridge'
import { suggestTag } from '../lib/intelligence'
import { Category } from './intelligence'
import { Download, Paperclip, CalendarDays } from 'lucide-react'
import { fileLimit } from '../lib/documents'
import { useEffect, useRef, useState } from 'react'
import type { Row } from '../lib/common'
import {
  dateLabel,
  dueRecords,
  intakeQuestions,
  intakeSummary,
  statuses,
  timeLabel,
  today,
  types,
} from '../lib/common'
import {
  A,
  Avatar,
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

function AnimalRow({ a }: any) {
  const { role } = useApp()
  return (
    <A cls="listrow" href={(role === 'vet' ? '/vet/patients/' : '/farmer/animals/') + a.id}>
      <Avatar a={a} />
      <div className="grow">
        <b>{a.name}</b>
        <small>
          {a.tag} · {a.breed}
        </small>
      </div>
      <Tag>{a.status}</Tag>
    </A>
  )
}
function Patients() {
  return useApp().sub ? <AnimalProfile /> : <Herd />
}
function Groups() {
  const { d, run, open } = useApp()
  return (
    <>
      <h2>Manage herd groups</h2>
      <p>
        Move animals out of a group before archiving it. You can restore an archived group at any
        time.
      </p>
      <div className="stack">
        {d.groups.map((name: string) => (
          <div className="spread" key={name}>
            <b>{name}</b>
            <div className="row">
              <Btn
                cls="secondary small"
                click={() =>
                  open(
                    <>
                      <h2>Rename group</h2>
                      <Form
                        cls="stack"
                        button="Rename group"
                        submit={(p: Row) =>
                          run('group', { ...p, previous: name }, undefined, 'Group renamed')
                        }
                      >
                        <Field label="Group name" value={name} name="name" />
                      </Form>
                    </>,
                  )
                }
              >
                Rename
              </Btn>
              <Btn
                cls="secondary small"
                click={() =>
                  open(
                    <>
                      <h2>Archive {name}?</h2>
                      <p>This removes the empty group from the active list.</p>
                      <Btn
                        click={() =>
                          run(
                            'group',
                            { name, previous: name, mode: 'archive' },
                            undefined,
                            'Group archived',
                          )
                        }
                      >
                        Archive group
                      </Btn>
                    </>,
                  )
                }
              >
                Archive
              </Btn>
            </div>
          </div>
        ))}
        {d.archivedGroups.map((name: string) => (
          <div className="spread" key={name}>
            {name} · Archived
            <Btn
              cls="secondary small"
              click={() =>
                run('group', { name, previous: name, mode: 'restore' }, undefined, 'Group restored')
              }
            >
              Restore
            </Btn>
          </div>
        ))}
        <Form
          cls="stack"
          button="Create group"
          submit={(p: Row) => run('group', p, undefined, 'Group created')}
        >
          <Field name="name" label="New group name" />
        </Form>
      </div>
    </>
  )
}
function Herd() {
  const { params, d, role, open, run } = useApp(),
    farmer = role === 'farmer'
  const [q, search] = useState(''),
    [sp, setSp] = useState('All species'),
    [status, setStatus] = useState(params.get('status') || 'All statuses'),
    [group, setGroup] = useState('All groups')
  const list: Row[] = d.animals.filter(
    (a: Row) =>
      matches([a.name, a.tag, a.breed, a.details.ear].join(' '), q) &&
      (sp === 'All species' || a.species === sp) &&
      (status === 'All statuses' || a.status === status) &&
      (group === 'All groups' || group === a.herd),
  )
  function download() {
    const csv = [
      ['ID', 'Name', 'Species', 'Breed', 'Sex', 'Birth date', 'Weight (kg)', 'Group', 'Status'],
      ...list.map((a) => [
        a.tag,
        a.name,
        a.species,
        a.breed,
        a.details.sex,
        a.details.dob,
        a.details.weight,
        a.herd,
        a.status,
      ]),
    ]
      .map((row) =>
        row
          .map(
            (s) =>
              '"' +
              String(s ?? '')
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n')
    const a = document.createElement('a')
    a.download = 'herd.csv'
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1500)
  }
  return (
    <>
      <Heading title={farmer ? 'My herd' : 'Patients'} desc={d.animals.length + ' animals'}>
        {farmer && d.access !== 'Worker' && (
          <>
            <Btn cls="secondary" click={download}>
              <Download size={16} />
              CSV
            </Btn>
            <Btn
              cls="secondary"
              click={() => {
                setGroup('All groups')
                open(<Groups />)
              }}
            >
              Manage groups
            </Btn>
            <Btn click={() => open(<AnimalForm />)}>Add animal</Btn>
          </>
        )}
      </Heading>
      {farmer && (
        <div className="row chips">
          {d.groups.map((g: string) => (
            <button
              className={g === group ? 'selected' : ''}
              key={g}
              onClick={() => setGroup(group === g ? 'All groups' : g)}
            >
              {g} · {d.animals.filter((a: Row) => a.herd === g).length}
            </button>
          ))}
        </div>
      )}
      <Panel>
        <div className="filters">
          <Query label="Search name, ID or breed" value={q} set={search} />
          <Choices
            label="Species"
            items={['All species', 'Cattle', 'Sheep', 'Goats', 'Poultry']}
            value={sp}
            set={setSp}
          />
          <Choices
            label="Status"
            value={status}
            set={setStatus}
            items={['All statuses', ...statuses]}
          />
          {farmer && (
            <Choices
              label="Group"
              value={group}
              set={setGroup}
              items={['All groups', ...d.groups]}
            />
          )}
        </div>
        <small>{list.length} results</small>
        {list.map((a) => (
          <AnimalRow a={a} key={a.id} />
        ))}
        {!list.length && (
          <Empty>
            {d.animals.length
              ? 'No animals match these filters.'
              : farmer
                ? 'Add an animal to start your herd.'
                : 'Patients appear when farmers request a visit.'}
          </Empty>
        )}
      </Panel>
    </>
  )
}
async function photoData(file: File) {
  if (!file?.size) return ''
  const img = await createImageBitmap(file),
    scale = Math.min(1, 950 / Math.max(img.width, img.height)),
    canvas = document.createElement('canvas')
  canvas.width = img.width * scale
  canvas.height = img.height * scale
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return canvas.toDataURL('image/jpeg', 0.83)
}
function AnimalForm({ a = { details: {} } }: any) {
  const { d, run, flash } = useApp(),
    x = a.details
  return (
    <>
      <h2>{a.id ? 'Edit animal' : 'Add animal'}</h2>
      <Form
        button={a.id ? 'Save changes' : 'Register animal'}
        submit={async (p: Row) => {
          try {
            const photo = await photoData(p.photo)
            await run(
              'animal',
              { ...p, id: a.id, photo },
              (r) => '/farmer/animals/' + r.id,
              'Animal saved',
            )
          } catch {
            flash('Choose a supported photo.')
          }
        }}
      >
        <Field name="name" label="Animal name (optional)" optional value={a.name} />
        <Field
          name="tag"
          label="Unique animal ID"
          value={a.tag}
          placeholder="COW-001"
          maxLength={60}
        />
        <Field
          name="species"
          label="Species"
          options={['Cattle', 'Sheep', 'Goats', 'Poultry']}
          value={a.species || (d.farm.species === 'Sheep' ? 'Sheep' : 'Cattle')}
        />
        <Field name="breed" label="Breed (optional)" optional value={a.breed} />
        <Field
          name="sex"
          label="Sex"
          options={['Female', 'Male', 'Unknown']}
          value={x.sex || 'Unknown'}
        />
        <Field
          name="dob"
          label="Birth date (estimate or leave blank)"
          optional
          type="date"
          max={today()}
          value={x.dob}
        />
        <Field
          name="weight"
          type="number"
          min={1}
          max={5000}
          label="Weight in kg (optional)"
          optional
          value={x.weight ?? ''}
        />
        <Field name="herd" label="Herd group" options={d.groups} value={a.herd} />
        <Field name="ear" label="Ear tag (optional)" optional value={x.ear} />
        <Field
          name="acquired"
          label="Acquired (optional)"
          type="date"
          max={today()}
          optional
          value={x.acquired}
        />
        <Field
          name="status"
          label="Recorded health status"
          options={statuses}
          value={a.status || 'Unassessed'}
        />
        <Field name="photo" type="file" label="Photo (optional)" accept="image/*" optional />
        <Field type="area" name="notes" label="Notes (optional)" wide optional value={x.notes} />
      </Form>
    </>
  )
}
function AnimalProfile() {
  const { d, role, sub, open } = useApp(),
    a = d.animals.find((x: Row) => x.id === sub),
    farmer = role === 'farmer'
  const [filter, set] = useState('All events'),
    [profileTab, chooseTab] = useState('Timeline')
  if (!a)
    return (
      <Empty>
        This animal is unavailable. <A href={'/' + role + '/dashboard'}>Go to overview</A>
      </Empty>
    )
  const x = a.details,
    all: Row[] = d.records.filter((r: Row) => r.animal === sub),
    weights = all.filter((r) => r.kind === 'Weight').reverse(),
    high = Math.max(...weights.map((r) => r.notes.weight), 1)
  const ap = d.appointments.filter((p: Row) => p.animal === sub)
  const months = x.dob ? Math.floor((Date.now() - Date.parse(x.dob)) / 2629800000) : null
  const documents = d.documents.filter((file: Row) => file.animal === a.id)
  const activity = d.activity.filter((entry: Row) => entry.target === a.id)
  const due = dueRecords(all)

  return (
    <>
      <Heading title={a.name} desc={a.tag + ' · ' + a.species + ' · ' + a.breed}>
        {farmer && d.access === 'Worker' && (
          <Btn click={() => open(<RecordForm animal={a.id} />)}>Add observation</Btn>
        )}
        {farmer && d.access !== 'Worker' && (
          <>
            <Btn cls="secondary" click={() => open(<AnimalForm a={a} />)}>
              Edit animal
            </Btn>
            <Btn cls="secondary" click={() => open(<RecordForm animal={a.id} />)}>
              Add record
            </Btn>
            {d.access !== 'Manager' && (
              <A cls="btn primary" href={'/farmer/assistant?animal=' + a.id}>
                Start intake
              </A>
            )}
          </>
        )}
      </Heading>
      {farmer && d.access !== 'Worker' && <CareTrail animal={a} />}
      <div className="tabs profileTabs">
        {['Timeline', 'Profile', 'Care', 'Files'].map((t) => (
          <button
            type="button"
            aria-pressed={profileTab === t}
            className={profileTab === t ? 'chosen' : ''}
            onClick={() => chooseTab(t)}
            key={t}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="profilegrid" data-tab={profileTab}>
        <div className="stack">
          <Panel>
            <div className="row">
              <Avatar a={a} size={92} />
              <Tag>{a.status}</Tag>
            </div>
            {[
              ['Sex', x.sex],
              [
                'Age',
                months === null
                  ? 'Unknown'
                  : months >= 12
                    ? Math.floor(months / 12) + ' yr'
                    : Math.max(months, 0) + ' mo',
              ],
              ['Born', dateLabel(x.dob)],
              ['Weight', x.weight ? x.weight + ' kg' : 'Unknown'],
              ...(farmer ? [['Farm', d.farm.name]] : []),
              ['Group', a.herd],
              ['Ear tag', x.ear || '—'],
              ['Acquired', dateLabel(x.acquired)],
            ].map(([key, val]) => (
              <div className="detail" key={key}>
                <span>{key}</span>
                <b>{val}</b>
              </div>
            ))}
            <p>{x.notes}</p>
            {farmer && !['Manager', 'Worker'].includes(d.access) && (
              <A href={'/farmer/veterinarians?animal=' + a.id} cls="btn primary full">
                Book a vet
              </A>
            )}
          </Panel>
          <Panel cls="carePanel" title="Care schedule">
            {!due.length && <p>No open care tasks.</p>}
            {due.map((r) => (
              <div key={r.id} className="entry">
                <div className="row">
                  <CalendarDays size={18} />
                  <b>{dateLabel(r.due)}</b>
                  {r.due < today() && <Tag>Overdue</Tag>}
                </div>
                <p>
                  {r.kind === 'Vaccination'
                    ? r.description
                    : r.notes.follow || r.notes.next || r.kind + ' follow-up'}
                </p>
                {farmer && d.access !== 'Worker' && (
                  <Btn
                    cls="secondary small"
                    click={() =>
                      open(
                        <RecordForm
                          animal={a.id}
                          kind={r.kind === 'Vaccination' ? 'Vaccination' : 'Observation'}
                          closes={r}
                        />,
                      )
                    }
                  >
                    Record follow-up
                  </Btn>
                )}
              </div>
            ))}
            {all
              .filter((r) => r.notes.closes)
              .map((r) => (
                <small key={r.id}>
                  Completed · {dateLabel(r.day)} · {r.kind}
                </small>
              ))}
          </Panel>
          <Panel cls="filePanel" title="Documents">
            {documents.map((f: Row) => (
              <DocumentLink key={f.id} file={f} />
            ))}
            {!documents.length && (
              <p>
                {farmer ? 'Attach a file when adding a health record.' : 'No shared documents.'}
              </p>
            )}
          </Panel>
          <Panel title="Weight history">
            {!weights.length && <p>No weight logged.</p>}
            {weights.slice(-8).map((w) => (
              <div className="progress" key={w.id}>
                <div className="spread">
                  {dateLabel(w.day)}
                  <b>{w.notes.weight} kg</b>
                </div>
                <progress
                  aria-label={dateLabel(w.day) + ' weight'}
                  value={w.notes.weight}
                  max={high}
                />
              </div>
            ))}
          </Panel>
          <Panel cls="carePanel" title="Visits">
            {ap.map((v: Row) => (
              <A
                className="listrow"
                href={
                  d.access === 'Manager'
                    ? '/farmer/one?animal=' + a.id
                    : '/' + role + '/consultations/' + v.id
                }
                key={v.id}
              >
                <div>
                  {timeLabel(v.start)}
                  <small>
                    {v.vetName} · {v.status}
                  </small>
                </div>
              </A>
            ))}
            {!ap.length && <p>No consultations yet.</p>}
          </Panel>
          {activity.length > 0 && (
            <Panel title="Profile activity">
              {activity.map((r: Row) => (
                <div className="entry" key={r.id}>
                  <b>{r.action}</b>
                  <small>
                    {r.name} · {r.created} UTC
                  </small>
                </div>
              ))}
            </Panel>
          )}
        </div>
        <Panel
          title="Health timeline"
          action={
            <Choices
              label="Event type"
              value={filter}
              set={set}
              items={[
                'All events',
                ...types,
                'Consultation',
                'Correction',
                'Follow-up',
                'Documents',
              ]}
            />
          }
        >
          <Timeline
            records={all.filter(
              (r) =>
                filter === 'All events' ||
                r.kind === filter ||
                (filter === 'Follow-up' && r.notes.closes) ||
                (filter === 'Documents' && documents.some((f: Row) => f.record === r.id)),
            )}
          />
          {filter === 'All events' && (
            <div className="entry">
              <b>Animal registered</b>
              <small>{dateLabel(a.created)}</small>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
export const animalOptions = (d: Row) => d.animals.map((a: Row) => [a.id, a.name + ' · ' + a.tag])
function DocumentLink({ file }: { file: Row }) {
  return (
    <a className="docLink" download={file.filename} href={practiceLink('/api?document=' + file.id)}>
      <Paperclip size={16} />
      {file.filename} · {Math.ceil(file.bytes / 1024)} KB
    </a>
  )
}
async function fileInput(file: File) {
  if (!file?.size) return
  if (file.size > fileLimit) throw Error('Choose a file up to 1.2 MB.')
  const encoded = await new Promise((ok, fail) => {
    const reader = new FileReader()
    reader.onload = () => ok(reader.result)
    reader.onerror = () => fail(Error('Unable to read this file.'))
    reader.readAsDataURL(file)
  })
  return { encoded, name: file.name }
}
function RecordForm({ animal, kind = 'Observation', closes }: any) {
  const { d, run, flash } = useApp(),
    [k, set] = useState(kind),
    [note, updateNote] = useState(''),
    [schedule, setSchedule] = useState(kind === 'Vaccination' && !closes)
  const vaccine = k === 'Vaccination',
    scheduled = vaccine && schedule
  return (
    <>
      <h2>{closes ? 'Complete reminder' : 'Add health record'}</h2>
      <Form
        button={scheduled ? 'Schedule vaccination' : 'Save record'}
        submit={async (p: Row) => {
          try {
            const attachment = await fileInput(p.attachment)
            await run(
              'record',
              {
                ...p,
                attachment,
                kind: k,
                animal: animal || p.animal,
                closes: closes?.id,
                scheduled,
              },
              undefined,
              'Health record saved',
            )
          } catch (e: any) {
            flash(e.message)
          }
        }}
      >
        {animal ? (
          <h3 className="wide">{d.animals.find((a: Row) => a.id === animal)?.name}</h3>
        ) : (
          <Field name="animal" label="Animal" options={animalOptions(d)} wide />
        )}
        {!closes && (
          <Field
            name="kind"
            label="Record type"
            options={d.access === 'Worker' ? ['Observation'] : types.slice(0, -1)}
            value={k}
            change={(e: any) => {
              set(e.target.value)
              updateNote('')
            }}
            wide
          />
        )}
        {vaccine && !closes && (
          <div className="tabs wide">
            {['Schedule', 'Already given'].map((s, i) => (
              <button
                type="button"
                className={schedule === (i === 0) ? 'chosen' : ''}
                key={s}
                onClick={() => setSchedule(!i)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <Field
          key={k}
          change={(e: any) => updateNote(e.target.value)}
          name="description"
          label={
            (
              {
                Breeding: 'Breeding or pregnancy event',
                Feeding: 'Feed, amount and unit',
                Weight: 'Weight (kg)',
                Vaccination: 'Vaccine name',
                Treatment: 'Treatment or medication',
                Observation: closes ? 'Follow-up observation' : 'Farmer observation',
              } as Row
            )[k]
          }
          value={closes && vaccine ? closes.description : ''}
          type={k === 'Weight' ? 'number' : k === 'Observation' ? 'area' : 'text'}
          maxLength={k === 'Observation' ? 500 : 200}
          min={1}
          max={5000}
          wide
        />
        {k === 'Observation' && !closes && <Category note={note} />}
        {scheduled ? (
          <input type="hidden" name="day" value={today()} />
        ) : (
          <Field
            name="day"
            label={
              vaccine ? 'Administration date' : k === 'Treatment' ? 'Start date' : 'Record date'
            }
            value={today()}
            max={today()}
            type="date"
          />
        )}
        {k !== 'Weight' && (
          <Field
            name="due"
            label={
              scheduled
                ? 'Planned date'
                : vaccine
                  ? 'Next due (optional)'
                  : k === 'Breeding'
                    ? 'Delivery due (optional)'
                    : 'Follow-up (optional)'
            }
            type="date"
            min={scheduled ? today() : undefined}
            optional={!scheduled}
          />
        )}
        {(vaccine || k === 'Treatment') && (
          <Field
            name="professional"
            label={scheduled ? 'Professional (optional)' : 'Administering professional'}
            optional={scheduled}
            wide
          />
        )}
        {k === 'Treatment' && (
          <>
            <Field name="reason" label="Reason for treatment" wide />
            <Field
              name="treatmentState"
              label="Treatment status"
              options={['In progress', 'Planned', 'Completed', 'Stopped']}
            />
            <Field name="end" label="End date (optional)" type="date" optional />
            <small className="wide">
              Record the care your professional provided. Medication instructions belong in the
              veterinarian’s consultation notes.
            </small>
          </>
        )}
        <Field
          name="attachment"
          type="file"
          label="Supporting document (PDF, PNG or JPEG up to 1.2 MB)"
          accept="image/jpeg,image/png,application/pdf"
          optional
          wide
        />
        <Field name="text" type="area" optional label="Additional notes (optional)" wide />
        <small className="wide">Saved as a farmer record. Entries stay in the timeline.</small>
      </Form>
    </>
  )
}
function Timeline({ records }: any) {
  const { d, role, open, run, m } = useApp(),
    due = dueRecords(d.records)
  if (!records.length) return <Empty icon={1}>No matching records yet.</Empty>
  return (
    <>
      {records.map((r: Row) => (
        <article className="entry" key={r.id}>
          <div className="spread">
            <A href={'/' + role + (role === 'vet' ? '/patients/' : '/animals/') + r.animal}>
              <b>
                {r.animalName} · {r.kind}
                {r.notes.closes ? ' · Follow-up' : ''}
                {r.kind === 'Vaccination' && (!r.notes.given ? ' scheduled' : ' given')}
              </b>
            </A>
            <small>{dateLabel(r.day)}</small>
          </div>
          <small>
            {r.authorName} ·{' '}
            {r.kind === 'Intake'
              ? 'Rule-based intake'
              : r.role === 'vet'
                ? r.demo
                  ? 'Demo veterinarian'
                  : 'Veterinarian'
                : 'Farmer record'}
          </small>
          {r.notes.source && (
            <small>Correction to {r.notes.source} · Original entry retained</small>
          )}
          <p className="pre">{r.description}</p>
          {r.notes.category && <Tag>{r.notes.category}</Tag>}
          {r.notes.field && <small>From field notes</small>}
          {d.documents
            .filter((file: Row) => file.record === r.id)
            .map((f: Row) => (
              <DocumentLink file={f} key={f.id} />
            ))}
          {r.answers?.length > 0 && (
            <details>
              <summary>Original farmer responses</summary>
              {r.answers.map((a: Row) => (
                <p key={a.question}>
                  <b>{a.question}</b>
                  <br />
                  {a.answer}
                </p>
              ))}
            </details>
          )}
          {role === 'farmer' &&
            !['Manager', 'Worker'].includes(d.access) &&
            r.kind === 'Observation' &&
            !r.notes.closes && (
              <A cls="plain" href={'/farmer/assistant?animal=' + r.animal + '&from=' + r.id}>
                Use in intake
              </A>
            )}
          {Object.entries({
            history: 'Reported history',
            findings: 'Examination findings',
            reason: 'Reason',
            status: 'Treatment status',
            end: 'End date',
            professional: 'Professional',
            text: 'Notes',
            observations: 'Observations',
            assessment: 'Preliminary assessment',
            next: 'Next steps',
            treatment: 'Treatment',
            follow: 'Follow-up',
          }).map(
            ([k, label]) =>
              r.notes[k] && (
                <p className="pre" key={k}>
                  <b>{label} · </b>
                  {r.notes[k]}
                </p>
              ),
          )}
          {r.due && (
            <div className="row">
              <Tag>
                {due.includes(r)
                  ? r.due < today()
                    ? 'Overdue'
                    : r.kind === 'Breeding'
                      ? 'Delivery due'
                      : 'Due'
                  : 'Addressed'}
              </Tag>
              {dateLabel(r.due)}
              {role === 'farmer' && d.access !== 'Worker' && due.includes(r) && (
                <button
                  className="plain"
                  onClick={() =>
                    open(
                      <RecordForm
                        animal={r.animal}
                        kind={r.kind === 'Vaccination' ? 'Vaccination' : 'Observation'}
                        closes={r}
                      />,
                    )
                  }
                >
                  Record follow-up
                </button>
              )}
            </div>
          )}
          <details>
            <summary>Record details</summary>
            {r.notes.original && <small>Original record {r.notes.original}</small>}
            {m.id === r.author && (
              <button
                className="plain"
                onClick={() =>
                  open(
                    <>
                      <h2>Append a correction</h2>
                      <p>
                        {r.kind} · {dateLabel(r.day)}. Your original entry and reminders will stay
                        on the record.
                      </p>
                      <Form
                        cls="stack"
                        button="Append correction"
                        submit={(p: Row) =>
                          run('correction', { record: r.id, ...p }, undefined, 'Correction added')
                        }
                      >
                        <Field
                          type="area"
                          name="description"
                          label="What needs correcting?"
                          maxLength={2000}
                        />
                      </Form>
                    </>,
                  )
                }
              >
                Add correction
              </button>
            )}
            <small>
              Record {r.id}
              <br />
              Animal {r.tag} · {r.created} UTC
              {r.appointment && (
                <>
                  <br />
                  Consultation {r.appointment}
                </>
              )}
            </small>
          </details>
        </article>
      ))}
    </>
  )
}
function RecordList() {
  const { d, page, open } = useApp(),
    kind = page === 'vaccinations' ? 'Vaccination' : page === 'treatments' ? 'Treatment' : ''
  const [q, search] = useState(''),
    [filter, set] = useState('All records')
  const list = d.records.filter(
    (r: Row) =>
      (!kind || r.kind === kind || (kind === 'Treatment' && r.notes.treatment)) &&
      matches(r.animalName + ' ' + r.tag + ' ' + r.description + ' ' + r.kind, q),
  )
  const due = dueRecords(d.records).filter((r) => list.includes(r))
  const weeks = [3, 2, 1, 0].map((n) => ({
    label: dateLabel(today(-7 * n - 6)),
    count: list.filter((r: Row) => r.day >= today(-7 * n - 6) && r.day <= today(-7 * n)).length,
  }))
  return (
    <>
      <Heading
        title={titles[page]}
        desc={list.length + ' records · ' + due.length + ' open reminders'}
      >
        {d.animals.length ? (
          <Btn click={() => open(<RecordForm kind={kind || 'Observation'} />)}>
            {kind ? 'Add ' + kind.toLowerCase() : 'Add record'}
          </Btn>
        ) : (
          <Btn click={() => open(<AnimalForm />)}>Add animal</Btn>
        )}
      </Heading>
      {!kind && (
        <Panel title="Health events by week">
          <div className="trends">
            {weeks.map((w) => (
              <div className="progress" key={w.label}>
                <div className="spread">
                  <small>From {w.label}</small>
                  <b>{w.count}</b>
                </div>
                <progress
                  aria-label={'Events from ' + w.label}
                  value={w.count}
                  max={Math.max(...weeks.map((k) => k.count), 1)}
                />
              </div>
            ))}
          </div>
        </Panel>
      )}
      <Panel>
        <div className="filters">
          <Query value={q} set={search} label="Search health records" />
          <Choices
            label="View"
            items={['All records', 'Upcoming', 'Overdue']}
            value={filter}
            set={set}
          />
        </div>
        <Timeline
          records={
            filter === 'All records'
              ? list
              : due.filter((r) => (filter === 'Upcoming' ? r.due >= today() : r.due < today()))
          }
        />
      </Panel>
    </>
  )
}
function Assistant() {
  const { d, run, params, busy, open } = useApp(),
    [animal, setAnimal] = useState(params.get('animal') || d.animals[0]?.id),
    [answers, set] = useState<string[]>(() => {
      const r = d.records.find(
        (x: Row) => x.id === params.get('from') && x.animal === animal && x.kind === 'Observation',
      )
      return r ? [r.description.slice(0, 500)] : []
    }),
    [saved, save] = useState('')
  const a = d.animals.find((x: Row) => x.id === animal),
    complete = answers.length === intakeQuestions.length
  const summary = complete ? intakeSummary(a, answers) : ''
  const nextStep = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (answers.length) nextStep.current?.scrollIntoView({ block: 'nearest' })
  }, [answers.length])
  async function store(go: boolean) {
    const to = (id: string) => '/farmer/veterinarians?animal=' + animal + '&record=' + id
    const r = await run(
      'record',
      { animal, kind: 'Intake', answers, day: today() },
      go ? (x) => to(x.id) : undefined,
      'Intake saved to health records',
    )
    if (r) save(r.id)
  }
  return (
    <>
      <Heading title="HERDORA Assistant" desc="Guided intake · On-device category suggestions" />
      <div className="narrow">
        <Panel>
          <div className="row">
            <Sprite n={0} />
            <p className="grow">
              Prepare observations for your vet. This guide cannot diagnose or prescribe.
            </p>
          </div>
          <p className="callout">
            If your animal may need urgent care, contact a veterinarian immediately. Do not wait for
            an online reply.
          </p>
          {!a ? (
            <Empty>
              <Btn click={() => open(<AnimalForm />)}>Register an animal first</Btn>
            </Empty>
          ) : (
            <>
              <label>
                Animal
                <Choices
                  label="Animal"
                  items={animalOptions(d)}
                  set={(x: string) => {
                    setAnimal(x)
                    set([])
                    save('')
                  }}
                  value={animal}
                />
              </label>
              {!answers.length &&
                d.records.some((r: Row) => r.animal === animal && r.kind === 'Observation') && (
                  <Btn
                    cls="secondary small"
                    click={() =>
                      set([
                        d.records
                          .find((r: Row) => r.animal === animal && r.kind === 'Observation')
                          .description.slice(0, 500),
                      ])
                    }
                  >
                    Use latest observation
                  </Btn>
                )}
              {answers[0] && suggestTag(answers[0]) && (
                <p className="callout">
                  Suggested category · <strong>{suggestTag(answers[0])}</strong>. Check this
                  suggestion before using it. Intake summaries preserve your answers and do not
                  change herd counts.
                </p>
              )}
              <div className="intake-progress">
                <progress
                  aria-label="Questions answered"
                  value={answers.length}
                  max={intakeQuestions.length}
                />
                <small>
                  {answers.length} / {intakeQuestions.length} answered
                </small>
              </div>
              {intakeQuestions.slice(0, answers.length + 1).map((s, i) => (
                <div key={i} className="question">
                  <b>{s}</b>
                  {answers[i] && <div className="bubble">{answers[i]}</div>}
                </div>
              ))}
              {complete ? (
                <>
                  <div className="summary">
                    <h3>Intake summary</h3>
                    <p className="pre">{summary}</p>
                  </div>
                  <div className="row">
                    {saved ? (
                      <A
                        cls="btn primary"
                        href={'/farmer/veterinarians?animal=' + animal + '&record=' + saved}
                      >
                        Find a vet
                      </A>
                    ) : (
                      <>
                        <Btn disabled={busy} click={() => store(true)}>
                          Save & find a vet
                        </Btn>
                        <Btn cls="secondary" disabled={busy} click={() => store(false)}>
                          Save to records
                        </Btn>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <Form
                  key={answers.length}
                  cls="stack"
                  button="Continue"
                  submit={(p: Row) => p.reply.trim() && set([...answers, p.reply.trim()])}
                >
                  <Field
                    name="reply"
                    label="Your response"
                    type="area"
                    placeholder="Describe what you observed"
                    maxLength={500}
                  />
                </Form>
              )}
              {answers.length > 0 && !saved && (
                <button className="plain back" onClick={() => set(answers.slice(0, -1))}>
                  Revise last answer
                </button>
              )}
              <div ref={nextStep} />
            </>
          )}
        </Panel>
      </div>
    </>
  )
}

export {
  AnimalForm,
  AnimalProfile,
  AnimalRow,
  Assistant,
  Herd,
  Patients,
  RecordForm,
  RecordList,
  Timeline,
}
