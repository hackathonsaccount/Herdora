'use client'
import { practiceLink } from './practice-links'
import {
  Bell, MapPinned,
  Layers3,
  ChartNoAxesCombined,
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Clock,
  Contact,
  FileHeart,
  LayoutDashboard,
  Radio,
  MessagesSquare,
  Pill,
  Search,
  Settings,
  Stethoscope,
  Syringe,
  Tractor,
  UserRound,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react'
import { Sprout, Store, ListChecks, Coins } from 'lucide-react'
import React, { createContext, useContext, useEffect, useRef } from 'react'
import type { Row } from '../lib/common'

type El = React.ReactNode
type Context = {
  d: Row
  m: Row
  path: string
  page: string
  sub: string
  role: string
  go: (path: string) => void
  run: (
    action: string,
    p?: Row,
    to?: string | ((r: Row) => string),
    msg?: string,
  ) => Promise<Row | undefined>
  open: (el: El) => void
  busy: boolean
  flash: (s: string) => void
  refresh: () => Promise<Row>
  params: URLSearchParams
}
const C = createContext<Context>(null!)
const useApp = () => useContext(C)
const roles: Row = {
  farmer: 'Farmer',
  vet: 'Veterinarian',
  practice: 'Practice admin',
  supplier: 'Supplier',
  admin: 'Platform admin',
}
const titles: Row = {
  atlas:'Atlas', profit:'Business', production:'Production & breeding',
  callbacks: 'Callback desk',
  business: 'Business reports',
  dashboard: 'Overview',
  livestock: 'Herd overview',
  farms: 'Farms & team',
  one: 'HERDORA One',
  twin: 'Farm Digital Twin',
  forecast: 'Herd forecast',
  market: 'Supply market',
  cashbook: 'Cashbook',
  tasks: 'Reminders',
  intelligence: 'Herd Intelligence',
  herd: 'My herd',
  appointments: 'Appointments',
  consultations: 'Consultations',
  veterinarians: 'Find a vet',
  'health-records': 'Health records',
  vaccinations: 'Vaccinations',
  treatments: 'Treatments',
  assistant: 'HERDORA Assistant',
  notifications: 'Notifications',
  billing: 'Billing',
  settings: 'Settings',
  profile: 'Profile',
  patients: 'Patients',
  availability: 'Availability',
  earnings: 'Earnings',
  messages: 'Messages',
  team: 'Team',
  clients: 'Clients',
  analytics: 'Analytics',
  users: 'Users',
  practices: 'Practices',
  subscriptions: 'Subscriptions',
  reports: 'Reports',
}
const menus: Row = {
  farmer:
    'dashboard herd atlas one profit production livestock twin forecast tasks market cashbook farms veterinarians appointments intelligence health-records vaccinations treatments consultations assistant notifications billing settings',
  supplier: 'dashboard business settings',
  vet: 'dashboard callbacks business intelligence appointments consultations patients availability messages notifications earnings profile',
  practice: 'dashboard callbacks business team appointments clients analytics billing settings',
  admin:
    'dashboard market users veterinarians practices consultations subscriptions reports settings',
}
const icons: Row = {
  atlas:MapPinned,profit:ChartColumn,production:Sprout,
  callbacks: ListChecks,
  business: ChartColumn,
  dashboard: LayoutDashboard,
  livestock: Sprout,
  farms: Building2,
  one: Sprout,
  tasks: ListChecks,
  market: Store,
  cashbook: Coins,
  intelligence: Radio,
  twin: Layers3,
  forecast: ChartNoAxesCombined,
  herd: Tractor,
  appointments: CalendarDays,
  consultations: Video,
  veterinarians: Stethoscope,
  'health-records': FileHeart,
  vaccinations: Syringe,
  treatments: Pill,
  assistant: Bot,
  notifications: Bell,
  billing: Wallet,
  settings: Settings,
  profile: UserRound,
  patients: ClipboardList,
  availability: Clock,
  earnings: Wallet,
  messages: MessagesSquare,
  team: Users,
  clients: Contact,
  analytics: ChartColumn,
  users: Users,
  practices: Building2,
  subscriptions: Wallet,
  reports: BookOpen,
}
const links: Row = {
  platform: 'Product', atlas:'Atlas', one:'AI Copilot',
  farmers: 'Farmers',
  veterinarians: 'Vets',
  pricing: 'Pricing',
  enterprise:'Enterprise',
}
function Sprite({ n, size = 56 }: { n: number; size?: number }) {
  return (
    <i
      aria-hidden
      className="sprite"
      style={{
        width: size,
        height: size,
        backgroundPosition: `${(n % 3) * 50}% ${Math.floor(n / 3) * 50}%`,
      }}
    />
  )
}
function Logo() {
  return (
    <A href="/" cls="logo" aria-label="HERDORA home">
      <img src="/favicon.svg" alt="" width="42" height="42" />
      <span>HERDORA</span>
    </A>
  )
}
function A({ href, children, cls = '', ...rest }: any) {
  const { go } = useApp()
  return (
    <a
      href={practiceLink(href)}
      className={cls}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault()
          go(href)
        }
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
function Btn({ children, click, cls = 'primary', ...rest }: any) {
  return (
    <button type="button" className={'btn ' + cls} onClick={click} {...rest}>
      {children}
    </button>
  )
}
function Field({
  name,
  label,
  options,
  value,
  type = 'text',
  optional = false,
  wide = false,
  change,
  ...rest
}: any) {
  const base = { name, required: !optional, defaultValue: value, onChange: change, ...rest }
  return (
    <label className={wide ? 'wide' : ''}>
      {label}
      {options ? (
        <select {...base}>
          {options.map((op: any) =>
            Array.isArray(op) ? (
              <option key={op[0]} value={op[0]}>
                {op[1]}
              </option>
            ) : (
              <option key={op}>{op}</option>
            ),
          )}
        </select>
      ) : type === 'area' ? (
        <textarea rows={3} {...base} />
      ) : (
        <input type={type} {...base} />
      )}
    </label>
  )
}
function Form({ children, submit, button = 'Save changes', cls = 'gridform' }: any) {
  const { busy } = useApp()
  return (
    <form
      className={cls}
      onSubmit={(e) => {
        e.preventDefault()
        const f = e.currentTarget
        submit(Object.fromEntries(new FormData(f)), f)
      }}
    >
      {children}
      {button && (
        <button className="btn primary wide" disabled={busy}>
          {busy ? 'Saving…' : button}
        </button>
      )}
    </form>
  )
}
function Modal({ children, close }: any) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let x = ref.current!
    x.showModal()
    return () => x.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <button className="icon dismiss" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
function Empty({ children, icon = 2 }: { children: El; icon?: number }) {
  return (
    <div className="empty">
      <Sprite n={icon} size={70} />
      {children}
    </div>
  )
}
function Tag({ children }: any) {
  return (
    <span
      className={
        'tag ' +
        ([
          'Pending',
          'Needs attention',
          'Requested',
          'Monitoring',
          'Overdue',
          'Suspended',
          'Rejected',
          'Cancelled',
          'Declined',
          'Rescheduled',
          'Unassessed',
        ].includes(children)
          ? 'warn'
          : '')
      }
    >
      {children}
    </span>
  )
}
function Panel({ title, children, action, cls = '' }: any) {
  return (
    <section className={'panel ' + cls}>
      {title && (
        <div className="spread">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
function Heading({ title, desc, children }: any) {
  return (
    <div className="spread heading">
      <div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      <div className="row">{children}</div>
    </div>
  )
}
function Choices({ value, set, items, label }: any) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {items.map((a: any) =>
        Array.isArray(a) ? (
          <option key={a[0]} value={a[0]}>
            {a[1]}
          </option>
        ) : (
          <option key={a}>{a}</option>
        ),
      )}
    </select>
  )
}
function Query({ value, set, label = 'Search' }: any) {
  return (
    <div className="search">
      <Search size={18} />
      <input
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}
function Metrics({ items }: any) {
  return (
    <div className="metrics">
      {items.map(([label, num, href]: any) => (
        <A key={label} href={href} cls="metric">
          <span>{label}</span>
          <strong>{num}</strong>
        </A>
      ))}
    </div>
  )
}
function matches(text: string, q: string) {
  return text.toLowerCase().includes(q.trim().toLowerCase())
}
function Avatar({ a, size = 48 }: any) {
  return a.photo ? (
    <img
      alt={a.name}
      src={practiceLink('/api?photo=' + a.id)}
      className="avatar"
      width={size}
      height={size}
    />
  ) : (
    <Sprite n={a.details.avatar} size={size} />
  )
}
function DemoOptions() {
  const { run, busy } = useApp()
  return (
    <>
      <h2>Explore the demo</h2>
      <A href="/demo" cls="btn secondary">
        Watch the V14 film · 2:03
      </A>
      <p>
        Try a private sample workspace with 73 animals at Green Valley Livestock Farm. Switch roles
        to follow the same visit.
      </p>
      <div className="stack">
        <Btn disabled={busy} click={() => run('demo', { role: 'farmer' }, '/farmer/one')}>
          <Sprout size={20} />
          Try HERDORA One
        </Btn>
        <Btn
          cls="secondary"
          disabled={busy}
          click={() => run('demo', { role: 'farmer' }, '/farmer/intelligence')}
        >
          <Radio size={19} />
          Try Herd Intelligence
        </Btn>
        {Object.keys(roles).map((r, i) => (
          <Btn
            key={r}
            cls="secondary left"
            disabled={busy}
            click={() => run('demo', { role: r }, '/' + r + '/dashboard')}
          >
            <Sprite n={[3, 6, 2, 2, 1][i]} size={38} />
            {roles[r]} demo
          </Btn>
        ))}
      </div>
      <small>Fictional profiles. No real bookings, calls or payments.</small>
    </>
  )
}

export {
  A,
  Avatar,
  Btn,
  C,
  Choices,
  DemoOptions,
  Empty,
  Field,
  Form,
  Heading,
  icons,
  links,
  Logo,
  matches,
  menus,
  Metrics,
  Modal,
  Panel,
  Query,
  roles,
  Sprite,
  Tag,
  titles,
  useApp,
}
