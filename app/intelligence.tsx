'use client'
import { practiceLink } from './practice-links'
import { useState } from 'react'
import { Activity, ClipboardCheck, FileDown, Radio, WifiOff, ShieldCheck } from 'lucide-react'
import { A, Btn, Choices, Empty, Field, Form, Heading, Panel, Sprite, Tag, useApp } from './ui'
import { dateLabel, today, type Row } from '../lib/common'
import { categories, suggestTag } from '../lib/intelligence'

export function Category({ note }: { note: string }) {
  const { d, flash } = useApp()
  const [category, select] = useState('Other')
  const [cloud, setCloud] = useState<Row | null>(null),
    [pending, setPending] = useState(false)
  const local = suggestTag(note)
  async function ask() {
    if (
      !window.confirm(
        'Send only the observation text to OpenAI for a category suggestion? Remove identifying details first.',
      )
    )
      return
    setPending(true)
    try {
      const r = await fetch(practiceLink('/api'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'providerTag', description: note, consent: true }),
      })
      const j = (await r.json()) as Row
      if (!r.ok) throw Error(j.error)
      setCloud({ note, category: j.category })
    } catch (e: any) {
      flash(e.message)
    } finally {
      setPending(false)
    }
  }
  const useCloud = cloud?.note === note
  const tag = useCloud ? cloud?.category : local
  return (
    <div className="wide classify">
      <label>
        Observation category
        <select name="category" value={category} onChange={(e) => select(e.target.value)}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <small>
        {tag
          ? (useCloud ? 'OpenAI suggestion' : 'On-device AI suggestion') + ' · ' + tag
          : 'Choose a change you observed. Other stays out of pattern counts.'}{' '}
        {tag && tag !== category && (
          <button type="button" className="plain" onClick={() => select(tag)}>
            Use {tag}
          </button>
        )}
      </small>
      {d.aiReady && note.trim() && (
        <button type="button" className="plain" disabled={pending} onClick={ask}>
          {pending ? 'Checking…' : 'Ask OpenAI to suggest a category'}
        </button>
      )}
    </div>
  )
}
export function PatternBanner() {
  const { d, role } = useApp()
  const s = d.patterns?.find((x: Row) => x.flag)
  const n = d.reviews.filter((x: Row) => x.state === (role === 'vet' ? 'Sent' : 'Reviewed')).length
  if (role === 'practice' || (!s && !n)) return null
  return (
    <A cls="patternBanner" href={'/' + role + '/intelligence'}>
      <span className="radar">
        <Radio size={24} />
      </span>
      <div className="grow">
        <small>HERD INTELLIGENCE</small>
        <b>
          {s
            ? s.herd +
              ' · ' +
              s.count +
              ' animals with ' +
              s.category.toLowerCase() +
              ' changes in 3 days'
            : n + ' herd review' + (n === 1 ? '' : 's') + ' awaiting attention'}
        </b>
      </div>
      <span className="btn secondary small">Review {s ? 'pattern' : 'requests'}</span>
    </A>
  )
}
function Share({ signal: s }: { signal: Row }) {
  const { d, run } = useApp()
  const vets = d.vets
    .filter((v: Row) => v.profile.species.includes(s.species))
    .sort(
      (a: Row, b: Row) =>
        Number(!!a.scope) - Number(!!b.scope) ||
        Number(d.appointments.some((p: Row) => p.vet === a.id)) -
          Number(d.appointments.some((p: Row) => p.vet === b.id)),
    )
  const [ids, choose] = useState<string[]>(s.evidence.slice(0, 50).map((r: Row) => r.id))
  return (
    <>
      <h2>Share for veterinary review</h2>
      <p>
        Share only the checked observations, animal names, IDs, dates, farm and group with one vet.
        This grants no access to attachments or full histories. Existing appointment permissions are
        unchanged.
      </p>
      <Form
        cls="stack"
        button="Send for review"
        submit={(p: Row) =>
          run('sendReview', { ...p, ids }, undefined, 'Review sent to the veterinary inbox')
        }
      >
        <Field
          label="Veterinarian"
          name="vet"
          options={vets.map((v: Row) => [
            v.id,
            v.name + (v.scope ? ' · Demo only' : ' · Verified'),
          ])}
        />
        <div className="evidenceList">
          {s.evidence.map((r: Row) => (
            <label className="row" key={r.id}>
              <input
                type="checkbox"
                checked={ids.includes(r.id)}
                onChange={(e) =>
                  choose(e.target.checked ? [...ids, r.id] : ids.filter((i) => i !== r.id))
                }
              />
              <span className="grow">
                <b>
                  {r.animalName} · {r.tag}
                </b>
                <small>{r.description}</small>
              </span>
            </label>
          ))}
        </div>
        <small>
          {ids.length} selected · Choose 3 to 50. Demo requests reach fictional profiles only.
        </small>
        <Field
          name="message"
          type="area"
          optional
          maxLength={800}
          label="Context for the vet (optional)"
        />
        <label className="row">
          <input type="checkbox" required name="consent" />
          <span className="grow">
            I authorize this veterinarian to review the selected reports.
          </span>
        </label>
      </Form>
    </>
  )
}
function Review({ item: r }: { item: Row }) {
  const { role, run, open, d } = useApp(),
    farmer = role === 'farmer'
  const other = farmer ? r.vet : r.farmer
  const canSwitch = r.demo && d.roles.some((x: Row) => x.id === other)
  return (
    <Panel>
      <div className="spread">
        <h3>
          {r.category} · {r.herd}
        </h3>
        <Tag>{r.state}</Tag>
      </div>
      <small>
        {farmer ? r.vetName : r.farmName} · {dateLabel(r.created)}
        {r.demo ? ' · Demo' : ''}
      </small>
      {r.state !== 'Withdrawn' && (
        <>
          {r.message && <p>{r.message}</p>}
          {r.items.map((x: Row) => (
            <div className="reportLine" key={x.id}>
              <b>
                {x.name} · {x.tag}
              </b>
              <small>{dateLabel(x.day)}</small>
              <p>{x.description}</p>
            </div>
          ))}
          {r.response && (
            <div className="summary">
              <b>{r.vetName} · Review</b>
              <p className="pre">{r.response}</p>
            </div>
          )}
          <div className="row">
            {!farmer && r.state === 'Sent' && (
              <Btn
                click={() =>
                  open(
                    <>
                      <h2>Reply to {r.farmName}</h2>
                      <p>
                        Only the shared observations are visible here. Request a visit for an
                        individual animal if more context is needed.
                      </p>
                      <Form
                        cls="stack"
                        button="Send review"
                        submit={(p: Row) =>
                          run(
                            'respondReview',
                            { ...p, id: r.id },
                            undefined,
                            'Reply delivered to the farm',
                          )
                        }
                      >
                        <Field
                          name="response"
                          label="Review and next steps"
                          type="area"
                          maxLength={1500}
                        />
                      </Form>
                    </>,
                  )
                }
              >
                Write review
              </Btn>
            )}
            {canSwitch && (farmer ? r.state === 'Sent' : r.state === 'Reviewed') && (
              <Btn
                cls="secondary"
                click={() =>
                  run(
                    'switch',
                    { id: other },
                    farmer ? '/vet/intelligence' : '/farmer/intelligence',
                  )
                }
              >
                {farmer ? 'Review as ' + r.vetName : 'Return to farm'}
              </Btn>
            )}
            {farmer && r.state === 'Reviewed' && (
              <A href="/farmer/veterinarians" cls="btn primary">
                Request visit
              </A>
            )}
            {farmer && (
              <button
                className="plain"
                onClick={() =>
                  open(
                    <>
                      <h2>Withdraw this review?</h2>
                      <p>
                        The vet will lose access to this report. Separate appointment permissions
                        stay unchanged.
                      </p>
                      <Btn
                        click={() =>
                          run('withdrawReview', { id: r.id }, undefined, 'Review withdrawn')
                        }
                      >
                        Withdraw report
                      </Btn>
                    </>,
                  )
                }
              >
                End sharing
              </button>
            )}
          </div>
        </>
      )}
    </Panel>
  )
}
function Pattern({ s }: { s: Row }) {
  const { open, d } = useApp()
  const max = Math.max(...s.days.map((x: Row) => x.count), 1)
  const sent = d.reviews.some(
    (r: Row) => r.fingerprint === s.fingerprint && r.state !== 'Withdrawn',
  )
  return (
    <div className="patternCard">
      <div className="patternTop">
        <div className="spread">
          <span className="sigLabel">
            <Activity size={17} />
            {s.flag ? 'Pattern for review' : 'Recent reports'}
          </span>
          <small>
            {s.herd} · {s.species}
          </small>
        </div>
        <h2>{s.category} changes</h2>
        <p>
          <strong>
            {s.count} of {s.total}
          </strong>{' '}
          animals in the last 3 days, compared with <strong>{s.previous}</strong> in the previous 3
          days.
        </p>
        <div className="signalChart" aria-label="Distinct animals per day">
          {s.days.map((x: Row, i: number) => (
            <div
              className={i >= 11 ? 'currentBar' : i >= 8 ? 'previousBar' : ''}
              key={x.day}
              title={dateLabel(x.day) + ' · ' + x.count + ' animals'}
            >
              <small>{x.count || ''}</small>
              <div style={{ height: 3 + (64 * x.count) / max }} />
              <small>{x.day.slice(-2)}</small>
            </div>
          ))}
        </div>
        <div className="spread">
          <small>{dateLabel(today(-13))}</small>
          <small>Today · UTC</small>
        </div>
        <div className="row">
          {s.flag && (
            <Btn click={() => open(<Share signal={s} />)}>
              <ShieldCheck size={17} />
              {sent ? 'Share with another vet' : 'Share with a vet'}
            </Btn>
          )}
          <Btn cls="secondary" click={() => window.print()}>
            <FileDown size={17} />
            Print report
          </Btn>
        </div>
      </div>
      <div className="patternBody">
        <div className="spread">
          <h3>Latest report per animal</h3>
          {sent && <Tag>Shared</Tag>}
        </div>
        {s.evidence.map((r: Row) => (
          <A key={r.id} href={'/farmer/animals/' + r.animal} cls="listrow">
            <Sprite n={s.species === 'Cattle' ? 3 : 4} size={46} />
            <div className="grow">
              <b>
                {r.animalName} · {r.tag}
              </b>
              <small>{r.description}</small>
            </div>
            <small>{dateLabel(r.day)}</small>
          </A>
        ))}
        {!s.count && <p>No tagged reports in the last three days.</p>}
      </div>
    </div>
  )
}
export function Intelligence() {
  const { d, role, m, run, open, busy } = useApp()
  const [group, set] = useState('All groups'),
    [index, pick] = useState('0')
  const farmer = role === 'farmer'
  const list = (d.patterns || []).filter((s: Row) => group === 'All groups' || group === s.herd)
  const s = list[Number(index)] || list[0]
  return (
    <>
      <Heading
        title="Herd Intelligence"
        desc={farmer ? 'Changes reported on ' + d.farm.name : 'Reports shared directly with you'}
      >
        {farmer && (
          <A href="/farmer/forecast" cls="btn primary">
            Herd forecast
          </A>
        )}
        {farmer && (
          <a className="btn secondary" href="/field">
            <WifiOff size={16} />
            Field notes
          </a>
        )}
      </Heading>
      {farmer && (
        <div className="filters">
          <Choices
            label="Herd group"
            value={group}
            set={(v: string) => {
              set(v)
              pick('0')
            }}
            items={['All groups', ...d.groups]}
          />
          {list.length > 0 && (
            <Choices
              label="Pattern"
              value={index}
              set={pick}
              items={list.map((x: Row, i: number) => [
                String(i),
                x.category + ' · ' + x.herd + ' · ' + x.species,
              ])}
            />
          )}
        </div>
      )}
      <div className={farmer ? 'signalLayout' : 'stack'}>
        {farmer && (
          <div className="signalMain">
            {s ? (
              <Pattern s={s} />
            ) : (
              <Panel>
                <Empty icon={2}>
                  <h2>No recent categories</h2>
                  <p>Add a tagged observation to see changes here.</p>
                  <A cls="btn primary" href="/farmer/health-records">
                    Record observations
                  </A>
                </Empty>
              </Panel>
            )}
            {m.scope === m.id && !d.patterns.some((p: Row) => p.flag) && (
              <Btn
                cls="secondary"
                disabled={busy}
                click={() =>
                  open(
                    <>
                      <h2>Load a fictional example?</h2>
                      <p>
                        Add three current appetite observations and a previous report to this
                        fictional farm.
                      </p>
                      <Btn
                        click={() => run('example', {}, '/farmer/intelligence', 'Example recorded')}
                      >
                        Load example
                      </Btn>
                    </>,
                  )
                }
              >
                Load sample pattern
              </Btn>
            )}
            <details className="method" open>
              <summary>How a pattern is flagged</summary>
              <p>
                HERDORA compares the last three UTC dates with the three before them. It flags an
                increase involving at least three different animals with the same recorded change,
                species and current group. Each animal counts once per window. Only the latest note
                per animal is offered for sharing.
              </p>
              <p>
                Only farmer-tagged observations count. Follow-ups and corrected entries are
                excluded. The threshold is illustrative and has no clinical validation. Missing
                reports can hide changes. Contact a veterinarian directly for urgent concerns.
              </p>
            </details>
          </div>
        )}
        <section className="stack reviews">
          <h2>
            <ClipboardCheck size={21} /> Veterinary reviews
          </h2>
          {farmer && m.scope === m.id && s?.flag && !d.reviews.length && (
            <div className="reviewTip">
              <b>Try the demo</b>
              <p>
                Send the three reports to a fictional vet. Choose “Review as” to write a reply, then
                return to the farm.
              </p>
            </div>
          )}
          {d.reviews.length ? (
            d.reviews.map((r: Row) => <Review key={r.id} item={r} />)
          ) : (
            <Panel>
              <Empty icon={6}>
                {farmer
                  ? 'Choose a pattern and send the relevant observations to one vet. Their reply will appear here.'
                  : 'Shared observations will appear here. They do not grant access to full animal histories.'}
              </Empty>
            </Panel>
          )}
        </section>
      </div>
    </>
  )
}
