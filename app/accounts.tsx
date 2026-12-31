'use client'
import {goals} from '../lib/insights'
import React, { useState } from 'react'
import type { Row } from '../lib/common'
import { currencies } from '../lib/farm'
import { defaultHours, prices } from '../lib/common'
import { A, DemoOptions, Field, Form, roles, useApp } from './ui'

const species = ['Cattle & Sheep', 'Cattle', 'Sheep', 'Goats', 'Poultry', 'Mixed']
function FarmFields({ f = {} }: any) {
  return (
    <>
      <Field name="farm" label="Farm name" value={f.name} wide />
      {!f.owner&&<Field name="goal" label="What matters most today?" options={goals} wide/>}
      <Field name="location" label="City or region" value={f.location} />
      <Field name="country" label="Country" value={f.country} />
      <Field name="species" label="Livestock" options={species} value={f.species} />
      <Field
        name="reminderDays"
        label="Show care notifications"
        options={[
          ['7', '7 days ahead'],
          ['14', '14 days ahead'],
          ['30', '30 days ahead'],
          ['60', '60 days ahead'],
        ]}
        value={f.reminderDays ?? 30}
      />
      <Field
        name="currency"
        label="Farm currency"
        options={currencies}
        value={f.currency || 'USD'}
      />
      <Field
        name="zone"
        label="Farm time zone"
        options={Array.from(
          new Set([
            'UTC',
            f.zone || Intl.DateTimeFormat().resolvedOptions().timeZone,
            ...(Intl.supportedValuesOf?.('timeZone') || []),
          ]),
        )}
        value={f.zone || Intl.DateTimeFormat().resolvedOptions().timeZone}
      />
      <Field name="size" type="number" label="Approximate herd size" min={0} value={f.size} />
    </>
  )
}
function VetFields({ p = {} }: any) {
  return (
    <>
      <Field name="license" label="License number" value={p.license} />
      <Field name="qualifications" label="Professional qualifications" value={p.qualifications} />
      <Field name="location" label="City or region" value={p.location} />
      <Field name="country" label="Country" value={p.country} />
      <Field name="specialty" label="Specialization" value={p.specialty} />
      <Field
        name="experience"
        type="number"
        min={0}
        max={90}
        label="Years in practice"
        value={p.experience}
      />
      <Field name="languages" label="Languages" value={p.languages} />
      <Field name="species" label="Livestock" options={species} value={p.species} />
      <Field
        name="services"
        label="Visit types"
        options={['Virtual & In-person', 'Virtual', 'In-person']}
        value={p.services}
      />
      <Field name="fee" type="number" min={0} label="Consultation fee (USD)" value={p.fee} />
      <Field name="bio" label="Biography" type="area" value={p.bio} wide />
    </>
  )
}
export function SupplierFields({ p = {} }: any) {
  return (
    <>
      <Field name="company" label="Business name" value={p.company} wide />
      <Field name="location" label="City or region" value={p.location} />
      <Field name="country" label="Country" value={p.country} />
      <Field
        name="registration"
        label="Business registration number (private)"
        value={p.registration}
        wide
      />
      <Field name="bio" label="Public business description" type="area" value={p.bio} wide />
      <small className="wide">
        Listings stay private until your business registration is reviewed. Changes require a new
        review.
      </small>
    </>
  )
}
function PracticeFields({ p = {} }: any) {
  return (
    <>
      <Field name="practice" label="Practice name" value={p.practice} />
      <Field name="size" type="number" min={1} label="Team size" value={p.size} />
      <Field name="address" label="Address" value={p.address} />
      <Field name="contact" label="Contact number" value={p.contact} />
      <Field name="services" label="Services" value={p.services} />
      <Field name="staff" label="Staff names (optional)" value={p.staff} optional />
    </>
  )
}
function Hours({ p = defaultHours }: any) {
  return (
    <>
      <p className="wide">Availability uses UTC. Separate start times and weekdays with commas.</p>
      <Field name="hours" label="Appointment starts (HH:MM)" value={p.hours} wide />
      <Field name="days" label="Days (Sun 0 through Sat 6)" value={p.days} />
      <Field
        name="capacity"
        label="Daily capacity"
        value={p.capacity}
        type="number"
        min={1}
        max={48}
      />
      <Field
        name="blocked"
        label="Blocked dates (optional)"
        placeholder="YYYY-MM-DD, YYYY-MM-DD"
        value={p.blocked}
        optional
        wide
      />
    </>
  )
}
function Auth({ login }: any) {
  const { params, run, open, d, m } = useApp()
  const initial = params.get('role') || 'farmer',
    plan = params.get('plan')
  const [type, set] = useState(
    ['farmer', 'vet', 'practice', 'supplier'].includes(initial) ? initial : 'farmer',
  )
  const billed = plan && type === initial && Object.keys(prices).slice(0, 4).includes(plan)
  return (
    <main className="auth">
      <section className="panel">
        <h1>{login ? 'Sign in' : 'Get started'}</h1>
        <p>{login ? 'Access your HERDORA workspace.' : 'Create your HERDORA account.'}</p>
        {m.id && (
          <p className="callout">
            Signed in as {m.name}. <A href={'/' + m.role + '/dashboard'}>Open dashboard</A>
          </p>
        )}
        {!login && (
          <div className="tabs">
            {Object.keys(roles)
              .filter((r) => r !== 'admin')
              .map((r) => (
                <button key={r} className={type === r ? 'chosen' : ''} onClick={() => set(r)}>
                  {roles[r]}
                </button>
              ))}
          </div>
        )}
        <Form
          cls={login ? 'stack' : 'gridform'}
          button={login ? 'Sign In' : billed ? 'Create account & review plan' : 'Create account'}
          submit={(p: Row) =>
            run(
              login ? 'login' : 'register',
              { ...p, role: type },
              (r) => '/' + r.me.role + (billed ? '/billing?plan=' + plan : '/dashboard'),
            )
          }
        >
          {!login && <Field name="name" label="Full name" autoComplete="name" wide />}
          <Field
            name="email"
            label={type === 'practice' ? 'Business email' : 'Email address'}
            type="email"
            autoComplete="email"
          />
          <Field
            name="password"
            type="password"
            label={login ? 'Password' : 'Password (10+ characters)'}
            autoComplete={login ? 'current-password' : 'new-password'}
            minLength={10}
            maxLength={128}
          />
          {!login && (
            <React.Fragment key={type}>
              <h3 className="wide">
                {type === 'farmer'
                  ? 'Your farm'
                  : type === 'vet'
                    ? 'Professional details'
                    : type === 'supplier'
                      ? 'Supplier profile'
                      : 'Practice details'}
              </h3>
              {type === 'farmer' ? (
                <FarmFields />
              ) : type === 'vet' ? (
                <>
                  <VetFields />
                  <Hours />
                  <p className="wide fine">
                    Your profile stays out of the directory until a platform administrator reviews
                    your license.
                  </p>
                </>
              ) : type === 'supplier' ? (
                <SupplierFields />
              ) : (
                <PracticeFields />
              )}
              {billed && (
                <p className="wide callout">
                  {plan} · ${d.plans[plan]}/month · Demo checkout after registration
                </p>
              )}
              <small className="wide">
                Evaluation environment. Use sample information.{' '}
                <A href="/privacy">Privacy details</A>
              </small>
            </React.Fragment>
          )}
        </Form>
        {login && !m.id && (
          <details>
            <summary style={{ cursor: 'pointer' }}>Use a recovery code</summary>
            <p>
              Enter the single-use code you saved from Settings. Resetting your password signs out
              all sessions.
            </p>
            <Form
              button="Reset password and sign out all sessions"
              submit={(p: Row) =>
                run(
                  'recover',
                  { ...p, confirm: true },
                  '/login?reset=1',
                  'Password changed. Sign in again.',
                )
              }
            >
              <Field type="email" name="email" label="Account email" wide />
              <Field type="password" name="code" label="Recovery code" autoComplete="off" wide />
              <Field
                type="password"
                name="password"
                label="New password (10–128 characters)"
                autoComplete="new-password"
                wide
              />
            </Form>
          </details>
        )}
        <div className="under">
          <A href={login ? '/register' : '/login'}>
            {login ? 'Create an account' : 'Already registered? Sign in'}
          </A>
          <button className="plain" onClick={() => open(<DemoOptions />)}>
            Try a demo account
          </button>
        </div>
      </section>
    </main>
  )
}

export { Auth, FarmFields, Hours, PracticeFields, VetFields }
