'use client'
import {lazy,Suspense} from 'react'
import {Home11,ProfitEngine,Production,Tools,Dock} from './v11'
import './v11.css'
import { MorningHome } from './morning'
const Atlas=lazy(()=>import('./atlas'))
function FarmMap(){return <Suspense fallback={<small>Loading farm map…</small>}><Atlas/></Suspense>}
import { WholeFarm } from './whole-farm'
import { CallbackDesk, ClinicShortcut } from './callbacks'
import { practiceLink } from './practice-links'
import { Market, Business } from './market'
import { Resources } from './resources'
import { StartHere } from './v9'
import { TwinPage } from './twin'
import { ForecastPage } from './advanced'
import { Farms } from './farms'
import { One, OnePage, Cashbook, Tasks } from './one'
import { LightSwitch } from './pixels'
import { Intelligence, PatternBanner } from './intelligence'
import {
  ArrowLeftRight,
  Bell,
  Bot,
  CalendarDays,
  Check,
  LogOut,
  Menu,
  Pill,
  Plus,
  Stethoscope,
  Syringe,
  NotebookPen,
} from 'lucide-react'
import { useState } from 'react'
import type { Row } from '../lib/common'
import { dateLabel, dueRecords, statuses, timeLabel, today } from '../lib/common'
import { Admin, Billing, Earnings } from './billing'
import {
  AnimalForm,
  AnimalProfile,
  AnimalRow,
  Assistant,
  Herd,
  Patients,
  RecordForm,
  RecordList,
} from './herd'
import { Availability, Clients, SettingsPage, StaffList, Team } from './practice'
import {
  A,
  Btn,
  Empty,
  Heading,
  icons,
  Logo,
  menus,
  Metrics,
  Panel,
  roles,
  Sprite,
  Tag,
  titles,
  useApp,
} from './ui'
import { Appointments, Directory, Notifications } from './visits'

function Switcher() {
  const { d, m, run } = useApp()
  return (
    <>
      <h2>Switch workspace</h2>
      <p>
        Demo roles share your sample workflow. Clinical activity by a demo vet is always labelled.
      </p>
      <div className="stack">
        {d.roles.map((u: Row) => (
          <Btn
            key={u.id}
            cls="secondary left"
            disabled={u.id === m.id}
            click={() => run('switch', { id: u.id }, '/' + u.role + '/dashboard')}
          >
            {u.name}
            <small>
              {u.scope ? 'Demo · ' : ''}
              {roles[u.role]}
            </small>
            {u.id === m.id && <Check size={16} />}
          </Btn>
        ))}
      </div>
    </>
  )
}
function Workspace() {
  const { d, m, role, page, open, run, params } = useApp(),
    [expanded, expand] = useState(false),
    [show, set] = useState(false)
  const unread = d.notices.filter((n: Row) => !n.read).length
  const base = '/' + role + '/'
  const pages: Row = {
    callbacks: role === 'practice' || role === 'vet' ? CallbackDesk : Dashboard,
    dashboard: role === 'supplier' ? Market :
      role !== 'farmer' || !d.whole ? Dashboard :
      !d.v11 ? WholeFarm :
      params.get('view') === 'simple' ? Home11 :
      d.whole.owner && (params.get('view') === 'morning' ||
        (!params.has('view') && d.v11.atlas.mode === 'Simple')) ? MorningHome :
      !params.has('view') && d.v11.atlas.mode === 'Simple' ? Home11 : WholeFarm,
    atlas:FarmMap, profit:ProfitEngine, production:Production,
    livestock: Dashboard,
    market: Market,
    business: Business,
    farms: Farms,
    one: OnePage,
    twin: params.get('multi') === '1' ? Resources : TwinPage,
    forecast: ForecastPage,
    tasks: Tasks,
    cashbook: Cashbook,
    intelligence: Intelligence,
    animals: AnimalProfile,
    herd: Herd,
    'health-records': RecordList,
    vaccinations: RecordList,
    treatments: RecordList,
    appointments: Appointments,
    consultations: Appointments,
    messages: Appointments,
    assistant: Assistant,
    availability: Availability,
    settings: SettingsPage,
    profile: SettingsPage,
    notifications: Notifications,
    billing: Billing,
    earnings: Earnings,
    analytics: Earnings,
    clients: Clients,
    team: Team,
  }
  const Current =
    role === 'admin' && page !== 'market'
      ? Admin
      : page === 'patients'
        ? Patients
        : page === 'veterinarians'
          ? Directory
          : pages[page] || Dashboard
  const menu = menus[role].split(' ').filter((k: string) => {
    if (role !== 'farmer') return true
    if (!d.v11&&['atlas','profit','production'].includes(k))return false
    if (k === 'farms') return !!d.farms
    if (d.access === 'Worker')
      return ['dashboard', 'herd', 'tasks', 'farms', 'health-records'].includes(k)
    if (d.access === 'Manager')
      return [
        'dashboard',
        'livestock','atlas','production','profit',
        'herd',
        'one',
        'twin',
        'forecast',
        'tasks',
        'cashbook',
        'health-records',
        'farms',
        'vaccinations',
        'treatments',
      ].includes(k)
    return d.farm.owner === m.id || !['billing', 'settings'].includes(k)
  })
  const primary = d.v11?['dashboard','herd','atlas','one','profit']:[
    'dashboard',
    'one',
    'tasks',
    'herd',
    'twin',
    'appointments',
    'market',
    'callbacks',
    'team',
    'clients',
    'patients',
    'settings',
    'notifications',
  ]
  const compact = (role === 'farmer' || role === 'practice' || role === 'vet') && menu.length > 7
  const valid =
    (role === 'supplier' && page === 'market') ||
    menu.includes(page) ||
    (role === 'farmer' && page === 'animals')
  return (
    <div className={d.v11?"app farm11":"app"}>
      {show && <div className="backdrop" onClick={() => set(false)} />}
      <aside className={show ? 'show' : ''}>
        <Logo />
        <div className="org">
          <strong>{d.farm?.name || m.profile.company || m.profile.practice || m.name}</strong>
          <small>
            {d.access || roles[role]}
            {m.scope ? ' · Demo' : ''}
          </small>
        </div>
        <nav>
          {menu
            .filter((k: string) => !compact || expanded || primary.includes(k) || k === page)
            .map((k: string) => {
              const Icon = icons[k]
              return (
                <A
                  key={k}
                  href={base + k + (k === 'twin' ? '?multi=1' : '')}
                  cls={
                    (role === 'supplier' && k === 'dashboard' && page === 'market') ||
                    k === page ||
                    (page === 'animals' && k === 'herd')
                      ? 'selected'
                      : ''
                  }
                >
                  <Icon size={18} />
                  {role === 'admin' && k === 'veterinarians' ? 'Vet reviews' : d.v11?({dashboard:'Home',one:'AI Copilot',herd:'Herd'} as Row)[k]||titles[k]:titles[k]}
                  {k === 'notifications' && unread > 0 ? <Tag>{unread}</Tag> : null}
                </A>
              )
            })}
          {compact && (
            <button
              type="button"
              className="v9more"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              {expanded ? 'Fewer tools' : 'All tools'} <span>{expanded ? '−' : '+'}</span>
            </button>
          )}
        </nav>
        <button className="signout" onClick={() => run('logout', {}, '/')}>
          <LogOut size={17} />
          Sign out
        </button>
      </aside>
      <div className="work">
        <header className="workspacebar spread">
          <button className="icon mobile" aria-label="Open sidebar" onClick={() => set(true)}>
            <Menu />
          </button>
          <span className="desktop">{m.scope ? 'Demo workspace' : roles[role] + ' workspace'}</span>
          <div className="row">
            {d.v11&&<Tools/>}<LightSwitch />
            {role === 'farmer' && d.farms && (
              <A cls="btn secondary small" href="/farmer/farms">
                Farms
              </A>
            )}
            {d.roles.length > 1 && (
              <Btn cls="secondary small" click={() => open(<Switcher />)}>
                <ArrowLeftRight size={16} />
                {m.scope ? 'Switch role' : 'Demo roles'}
              </Btn>
            )}
            {['farmer', 'vet'].includes(role) && !['Worker', 'Manager'].includes(d.access) && (
              <A cls="bell" href={base + 'notifications'} aria-label="Notifications">
                <Bell size={20} />
                {unread > 0 && <i />}
              </A>
            )}
            <A
              cls="identity"
              href={
                base +
                (role === 'vet'
                  ? 'profile'
                  : d.farm && d.farm.owner !== m.id
                    ? 'farms'
                    : 'settings')
              }
            >
              <span>{m.name.replace('Dr. ', '').slice(0, 1)}</span>
              <b>{m.name}</b>
            </A>
          </div>
        </header>
        <main className="workspace">
          {m.scope && (
            <small className="demoline">
              {practiceLink('/api') !== '/api'
                ? 'Practice farm · Fictional data · Resets at midnight UTC'
                : 'Demo · Fictional professional profiles, simulated consultations and checkout'}{' '}
              <A href={page === 'callbacks' ? '/demo?clinic=1' : '/demo'}>
                {page === 'callbacks' ? 'Clinic demo' : 'Demo guide'}
              </A>{' '}
              {d.root === m.scope && (
                <button
                  className="plain"
                  onClick={() =>
                    open(
                      <>
                        <h2>Start a fresh demo?</h2>
                        <p>This replaces your current sample session with a new fictional farm.</p>
                        <Btn
                          click={() =>
                            run(
                              'demo',
                              { reset: true, confirm: true, role: 'farmer' },
                              '/farmer/one',
                              'Fresh demo ready',
                            )
                          }
                        >
                          Reset demo
                        </Btn>
                      </>,
                    )
                  }
                >
                  Reset demo
                </button>
              )}
            </small>
          )}
          {d.v11&&Current===WholeFarm&&<A cls="btn secondary small" href="/farmer/dashboard?view=simple">← Daily brief</A>}
          {valid ? (
            <Current />
          ) : (
            <Empty>
              <A href={base + 'dashboard'}>Open dashboard</A>
            </Empty>
          )}
        </main>
        {d.v11&&<Dock more={()=>{expand(true);set(true)}}/>}
      </div>
    </div>
  )
}
function Dashboard() {
  const { d, m, role, open } = useApp(),
    f = role === 'farmer',
    v = role === 'vet',
    animals: Row[] = d.animals,
    records: Row[] = d.records,
    ap: Row[] = d.appointments,
    att = animals.filter((a) => a.status === 'Needs attention'),
    due = dueRecords(records).filter((r) => f || r.author === m.id),
    up = ap.filter((a) => a.status === 'Confirmed' && Date.parse(a.start) > Date.now()),
    pending = ap.filter((a) => a.status === 'Requested'),
    done = ap.filter((a) => a.status === 'Completed')
  const vaccinations = records.filter((r) => r.kind === 'Vaccination'),
    given = vaccinations.filter((r) => r.notes.given)
  const metrics = f
    ? [
        ['Total animals', animals.length, 'herd'],
        ['Healthy', animals.filter((a) => a.status === 'Healthy').length, 'herd?status=Healthy'],
        ['Need attention', att.length, 'herd?status=Needs attention'],
        ['Vaccinations due', due.filter((r) => r.kind === 'Vaccination').length, 'vaccinations'],
        ['Upcoming visits', up.length, 'appointments?status=Upcoming'],
        ['Requests', pending.length, 'appointments?status=Requested'],
      ]
    : [
        [
          'Today (UTC)',
          ap.filter((a) => a.start.startsWith(today())).length,
          'appointments?date=' + today(),
        ],
        ['Requests', pending.length, 'appointments?status=Requested'],
        ['Upcoming visits', up.length, 'appointments?status=Upcoming'],
        ['Completed', done.length, 'consultations?status=Completed'],
        ['Clients', new Set(ap.map((a) => a.farmer)).size, v ? 'patients' : 'clients'],
        v ? ['Follow-ups', due.length, 'notifications'] : ['Team members', d.staff.length, 'team'],
      ]
  if (d.access === 'Worker')
    return (
      <>
        <Heading title={d.farm.name} desc="Worker access" />
        <Panel title="Field work">
          <A cls="btn primary" href="herd">
            Open herd
          </A>{' '}
          <A cls="btn secondary" href="tasks">
            Open reminders
          </A>
        </Panel>
        <Tasks />
      </>
    )
  if (d.access === 'Manager')
    return (
      <>
        <Heading title={d.farm.name} desc="Manager access">
          <Btn click={() => open(<AnimalForm />)}>Add animal</Btn>
        </Heading>
        <One home />
        <Metrics items={[metrics[0], metrics[2], metrics[3]]} />
        <Tasks />
      </>
    )
  const species = Array.from(new Set(animals.map((a) => a.species)))
  const recent = [
    ...(d.tasks || []).map((t: Row) => [t.created, 'Reminder · ' + t.title, t.animal]),
    ...(d.cash || []).map((t: Row) => [t.created, t.direction + ' · ' + t.category, '']),
    ...records.map((r) => [r.created, r.kind + ' · ' + r.animalName, r.animal]),
    ...animals.map((a) => [a.created, 'Registered · ' + a.name, a.id]),
    ...ap
      .filter((a) => animals.some((b) => b.id === a.animal))
      .map((a) => [a.updated, 'Visit ' + a.status.toLowerCase() + ' · ' + a.animalName, a.animal]),
  ].sort((a, b) => b[0].localeCompare(a[0]))
  return (
    <>
      <Heading
        title={f ? 'Farm overview' : v ? 'Vet overview' : 'Practice overview'}
        desc={d.farm?.name || m.profile.practice || m.name}
      >
        {f ? (
          <>
            {d.access !== 'Manager' && (
              <A href="veterinarians" cls="btn secondary">
                <Stethoscope size={18} />
                Book a vet
              </A>
            )}
            <Btn click={() => open(<AnimalForm />)}>
              <Plus size={18} />
              Add animal
            </Btn>
          </>
        ) : (
          <A href="appointments" cls="btn primary">
            View appointments
          </A>
        )}
      </Heading>
      {v && m.state !== 'Verified' && !m.scope && (
        <p className="callout">
          License review · {m.state}. <A href="profile">View professional profile</A>
        </p>
      )}
      {f && <StartHere />}
      {f && !animals.length && (
        <Panel>
          <Empty>
            <h2>Register your first animal</h2>
            <p>Add an animal to start tracking its care.</p>
            <Btn click={() => open(<AnimalForm />)}>Add first animal</Btn>
          </Empty>
        </Panel>
      )}
      {f && !!animals.length && <One home />}
      <Metrics items={f ? [metrics[0], metrics[2], metrics[3], metrics[4]] : metrics} />
      {(role === 'practice' || v) && <ClinicShortcut />}
      {(f || v) && <PatternBanner />}
      {f && animals.length > 0 && (
        <div className="row shortcuts">
          <a href={practiceLink('/field')}>
            <NotebookPen />
            Field notes
          </a>
          <A href="assistant">
            <Bot />
            Start intake
          </A>
          <button onClick={() => open(<RecordForm />)}>
            <NotebookPen />
            Record observation
          </button>
          <button onClick={() => open(<RecordForm kind="Vaccination" />)}>
            <Syringe />
            Schedule vaccine
          </button>
          <button onClick={() => open(<RecordForm kind="Treatment" />)}>
            <Pill />
            Record treatment
          </button>
        </div>
      )}
      <div className="two">
        <Panel
          title={f ? 'Needs your attention' : 'Appointment queue'}
          action={<A href="appointments">All visits</A>}
        >
          {f &&
            d.tasks
              .filter((r: Row) => !r.done)
              .slice(0, 3)
              .map((t: Row) => (
                <A key={t.id} href="tasks" cls="listrow">
                  <CalendarDays size={20} />
                  <div className="grow">
                    <b>{t.title}</b>
                    <small>Due {dateLabel(t.due)}</small>
                  </div>
                  <Tag>Reminder</Tag>
                </A>
              ))}
          {f &&
            due
              .filter((r) => r.due < today())
              .slice(0, 3)
              .map((r) => (
                <A cls="listrow" key={r.id} href={'animals/' + r.animal}>
                  <Syringe size={21} />
                  <div className="grow">
                    <b>
                      {r.animalName} · {r.description}
                    </b>
                    <small>Due {dateLabel(r.due)}</small>
                  </div>
                  <Tag>Overdue</Tag>
                </A>
              ))}
          {[...ap.filter((a) => a.status === 'Rescheduled'), ...pending, ...up]
            .slice(0, 4)
            .map((a) => (
              <A key={a.id} href="appointments" cls="listrow">
                <CalendarDays size={22} />
                <div className="grow">
                  <b>
                    {a.animalName} · {a.service}
                  </b>
                  <small>{timeLabel(a.start)}</small>
                </div>
                <Tag>{a.status}</Tag>
              </A>
            ))}
          {f && att.slice(0, 3).map((a) => <AnimalRow key={a.id} a={a} />)}
          {!pending.length &&
            !up.length &&
            !ap.some((a) => a.status === 'Rescheduled') &&
            !att.length && <Empty icon={1}>No open visits or flagged animals.</Empty>}
        </Panel>
        {f ? (
          <Panel title="Herd health" action={<A href="herd">View herd</A>}>
            <div className="row population">
              {species.map((sp, i) => (
                <div className="row" key={i}>
                  <Sprite n={sp === 'Sheep' ? 4 : 3} />
                  <div>
                    <strong>{animals.filter((a) => a.species === sp).length}</strong>
                    <small>{sp}</small>
                  </div>
                </div>
              ))}
            </div>
            {statuses.map((s) => {
              const count = animals.filter((a) => a.status === s).length
              return (
                <div key={s} className="progress">
                  <div className="spread">
                    {s}
                    <b>{count}</b>
                  </div>
                  <progress aria-label={s} value={count} max={animals.length || 1} />
                </div>
              )
            })}
            <p>
              Vaccinations administered · {given.length} of{' '}
              {vaccinations.filter((r) => r.notes.given || due.includes(r)).length}
            </p>
          </Panel>
        ) : v ? (
          <Panel title="Your patients" action={<A href="patients">View patients</A>}>
            {animals.slice(0, 5).map((a) => (
              <AnimalRow key={a.id} a={a} />
            ))}
            {!animals.length && <Empty>Patients appear after a request.</Empty>}
          </Panel>
        ) : (
          <Panel title="Practice team" action={<A href="team">Manage</A>}>
            <StaffList />
          </Panel>
        )}
        {role !== 'practice' && (
          <>
            <Panel title={v ? 'Follow-up tasks' : 'Upcoming care'}>
              {due
                .filter((r) => v || r.due >= today())
                .slice(0, 5)
                .map((r) => (
                  <A key={r.id} cls="listrow" href={(f ? 'animals/' : 'patients/') + r.animal}>
                    <div className="grow">
                      <b>{r.animalName}</b>
                      <small>
                        {r.kind === 'Vaccination' ? r.description : r.notes.follow || 'Follow-up'}
                        {r.due < today() ? ' · Overdue' : ''}
                      </small>
                    </div>
                    {dateLabel(r.due)}
                  </A>
                ))}
              {!due.some((r) => v || r.due >= today()) && (
                <Empty icon={1}>No upcoming reminders.</Empty>
              )}
            </Panel>
            <Panel title="Recent activity">
              {recent.slice(0, 5).map(([day, title, aid], i) => (
                <A
                  key={i}
                  className="listrow"
                  href={
                    aid
                      ? (f ? 'animals/' : 'patients/') + aid
                      : title.startsWith('Reminder')
                        ? 'tasks'
                        : 'cashbook'
                  }
                >
                  <span className="grow">{title}</span>
                  <small>{dateLabel(day)}</small>
                </A>
              ))}
              {!recent.length && <Empty icon={1}>Changes will appear here.</Empty>}
            </Panel>
          </>
        )}
      </div>
    </>
  )
}

export { Workspace }
