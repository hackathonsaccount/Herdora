'use client'
import { ArrowRight, CalendarCheck, ShieldCheck } from 'lucide-react'
import { A, Logo, Sprite, useApp } from './ui'
import { Trial14 } from './v14'

const steps = [
  [
    3,
    '01 · Front desk',
    'Assign the call',
    'Choose Update on Bella’s callback, select her vet and save. The due date stays with the visit.',
  ],
  [
    6,
    '02 · Veterinarian',
    'Log the result',
    'Switch to Bella’s vet. Choose Reached to finish, or No answer to schedule another attempt.',
  ],
  [
    1,
    '03 · Practice manager',
    'Check the history',
    'Switch back to the practice. Open History to see who changed the task and when.',
  ],
] as const
export function ClinicLaunch() {
  const { m, busy, run, go } = useApp()
  const start = () =>
    m.scope && m.role === 'practice'
      ? go('/practice/callbacks')
      : run('demo', { role: 'practice' }, '/practice/callbacks')
  return (
    <div className="hdPage clPage">
      <header>
        <div className="hdWidth hdSpread">
          <Logo />
          <nav aria-label="Clinic demo">
            <A href="/demo">Farm demo</A>
            <A href="/story?mode=pitch">Pitch deck</A>
            <A href="/pricing">Pricing</A>
          </nav>
        </div>
      </header>
      <main className="hdWidth">
        <section className="clHero">
          <div>
            <div className="hdLabel">
              <CalendarCheck size={21} /> Veterinary practices
            </div>
            <h1>
              Who calls <br />
              <span>Bella’s farmer?</span>
            </h1>
            <p>
              Bella’s visit is over. The front desk thinks the vet will call. The vet thinks the
              desk already did.
            </p>
            <p>
              HERDORA gives each follow-up an owner, a due date and a result the team can check.
            </p>
            <button className="hdGo" onClick={start} disabled={busy}>
              {busy ? 'Opening…' : 'Try the clinic desk'} <ArrowRight size={20} />
            </button>
            <small>Sample records · No sign-up · No calls sent</small>
          </div>
          <figure>
            <video
              controls
              playsInline
              preload="none"
              aria-label="The farm story behind Bella’s visit"
              poster="/HERDORA-V14.jpg"
              src="/HERDORA-V14-Devpost.mp4"
            >
              <track kind="captions" label="English" src="/HERDORA-V14-Devpost.vtt" srcLang="en" default />
            </video>
            <figcaption>
              <span>HERDORA One · V14</span>
              <span>AI narration · 2:03</span>
            </figcaption>
          </figure>
        </section>
        <section className="clSteps" aria-label="Try the handoff">
          {steps.map(([sprite, who, title, text]) => (
            <article key={who}>
              <div>
                <Sprite n={sprite} size={64} />
                <span className="hdLabel">{who}</span>
              </div>
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </section>
        <div className="clPrivacy">
          <ShieldCheck size={23} />
          <p>
            The front desk sees scheduling and callback details for assigned visits. Clinical notes
            stay with the farmer and authorised vet.
          </p>
        </div>
        <section className="clPrivacy">
          <div>
            <h2>Start with the calls you already make.</h2>
            <p>
              Our first customers would be livestock clinics. Farmers keep their basic records free.
              A clinic could pay $79 per month if the time saved justifies it. At 60 monthly calls
              and $25 an hour, that takes about 3 minutes and 10 seconds saved per call.
            </p>
            <A href="/story?mode=pitch">Read the founder pitch</A>
          </div>
        </section>
        <Trial14 />
        <section className="clBottom">
          <div>
            <span className="hdLabel">From demo to practice</span>
            <h2>Try one week of follow-ups.</h2>
            <p>
              Time how long it takes to organise a call today. Try the same task here with sample
              records. Compare the time and check how many callbacks still need an owner.
            </p>
          </div>
          <div>
            <A cls="hdGo" href="/register?role=practice">
              Create a practice <ArrowRight size={18} />
            </A>
            <button disabled={busy} onClick={start}>
              Revisit the sample desk
            </button>
          </div>
        </section>
      </main>
      <footer className="hdWidth hdSpread">
        <Logo />
        <A href="/pricing#model">Business model</A>
        <A href="/privacy">Privacy</A>
        <A href="/demo">Explore the farm demo →</A>
      </footer>
    </div>
  )
}
