'use client'
import { useState } from 'react'
import { Radio } from 'lucide-react'
import { A, Btn, Field, Form, Panel, Sprite, useApp } from './ui'
import type { Row } from '../lib/common'

export function Discover({ full = false }) {
  const { run, busy, m, go, d } = useApp()
  const Title = full ? 'h1' : 'h2'
  return (
    <section className="wrap discover">
      <div className="stack">
        <span className="sigLabel">
          <Radio size={20} /> Herd Intelligence
        </span>
        <Title>What changed across the herd?</Title>
        <p>
          Bella left her feed. So did Poppy and Rosie. HERDORA spots the change across three
          records, shows the original notes and lets the farmer ask one vet to review them.
        </p>
        <div className="row">
          <Btn
            disabled={busy}
            click={() =>
              m.id && !m.scope
                ? go('/' + m.role + '/dashboard')
                : run('demo', { role: 'farmer' }, '/farmer/intelligence')
            }
          >
            {busy ? 'Opening…' : m.id && !m.scope ? 'My dashboard' : 'Try Herd Intelligence'}
          </Btn>
          <A href="/pilot" cls="btn secondary">
            Join the pilot
          </A>
        </div>
        <small>Fictional example · For review by a veterinarian</small>
      </div>
      <div className="demoSignal">
        <div className="spread">
          <strong>Dairy herd</strong>
          <small>Green Valley · Demo</small>
        </div>
        <h3>Appetite changes</h3>
        <div className="compare">
          <span>Previous 3 days</span>
          <div>
            <i style={{ width: '33%' }} />
          </div>
          <b>1</b>
        </div>
        <div className="compare">
          <span>Last 3 days</span>
          <div>
            <i />
          </div>
          <b>3</b>
        </div>
        <div className="row">
          {['Bella', 'Poppy', 'Rosie'].map((n) => (
            <div className="row" key={n}>
              <Sprite n={3} size={40} />
              <b>{n}</b>
            </div>
          ))}
        </div>
      </div>
      {full && (
        <div className="wide stack">
          <h2>Try both sides of a review</h2>
          <p>
            Open the sample farm, choose “Share with a vet” and confirm the three reports. Select
            “Review as” to write a reply, then return to the farm. The other animals’ histories stay
            private unless shared separately.
          </p>
          <A href="/story">View the pitch deck</A>
        </div>
      )}
    </section>
  )
}
export function Pilot() {
  const { run } = useApp()
  const [sent, setSent] = useState(false)
  return (
    <main className="wrap discover">
      <section className="stack">
        <span className="sigLabel">EARLY ACCESS</span>
        <h1>Help shape HERDORA.</h1>
        <p>
          We’re looking for cattle and sheep farmers, independent vets, suppliers and rural
          practices to try a fictional case together. Tell us how you track animal care today and
          where it breaks down.
        </p>
        <A href="/intelligence">Explore the sample case</A>
      </section>
      <Panel>
        {sent ? (
          <div className="stack">
            <h2>Thanks for your interest.</h2>
            <p>Your enquiry is on file. This doesn’t reserve a place or start a subscription.</p>
            <A href="/">Back home</A>
          </div>
        ) : (
          <Form
            button="Register interest"
            submit={async (p: Row) => {
              if (await run('pilot', p)) setSent(true)
            }}
          >
            <Field
              label="Your role"
              name="role"
              options={['Farmer', 'Veterinarian', 'Practice manager', 'Supplier']}
            />
            <Field label="Country or region" name="region" maxLength={100} />
            <Field label="Contact email" name="email" type="email" wide />
            <Field
              label="What is the hardest part of coordinating animal care? Leave out patient and identifying details."
              name="challenge"
              maxLength={800}
              type="area"
              wide
            />
            <Field
              label="What monthly budget would you consider? (USD)"
              name="budget"
              options={['Unsure', 'No budget', 'Under $20', '$20–49', '$50–99', '$100+']}
              wide
            />
            <label className="wide row">
              <input required type="checkbox" name="consent" />
              <span className="grow">
                HERDORA may keep these details and contact me about a pilot.
              </span>
            </label>
          </Form>
        )}
      </Panel>
    </main>
  )
}
export function PilotInbox() {
  const { d, run } = useApp()
  const list: Row[] = d.pilot
  return (
    <Panel title="Pilot enquiries">
      <p>
        {list.length} recent enquiries ·{' '}
        {list.filter((x) => !['Unsure', 'No budget'].includes(x.budget)).length} with a potential
        budget · {list.filter((x) => x.stage === 'Pilot agreed').length} pilots agreed
      </p>
      {list.map((x) => (
        <div className="entry stack" key={x.id}>
          <b>
            {x.email} · {x.role} · {x.region}
          </b>
          <p>{x.challenge}</p>
          <small>Monthly budget · {x.budget} USD</small>
          <Form
            button="Update stage"
            submit={(p: Row) =>
              run('pilotStage', { ...p, id: x.id }, undefined, 'Pilot stage saved')
            }
          >
            <Field
              label="Status"
              name="stage"
              value={x.stage}
              options={['New', 'Contacted', 'Interviewed', 'Pilot agreed', 'Closed']}
            />
          </Form>
        </div>
      ))}
    </Panel>
  )
}
