'use client'
import { WholeDemo } from './whole-farm'
import { ClinicLaunch } from './clinic-launch'
import { practiceLink, isPractice } from './practice-links'
import { X } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import type { Row } from '../lib/common'
import { prices } from '../lib/common'
import { LaunchFilm } from './launch8'
import { Hackathon } from './hackathon'
import { Public } from './public-views'
import { Btn, C, links, menus, Modal, titles } from './ui'
const Workspace = React.lazy(() =>
  import('./workspace').then(({ Workspace }) => ({ default: Workspace })),
)

export default function App({ initialPath = '/' }: { initialPath?: string }) {
  const [url, setUrl] = useState(initialPath),
    [d, setD] = useState<Row>({ plans: prices }),
    [busy, setBusy] = useState(false),
    [modal, open] = useState<React.ReactNode>(),
    [toast, flash] = useState(''),
    [failed, setFailed] = useState(false)
  const lock = useRef(false),
    seq = useRef(0)
  async function refresh() {
    const n = ++seq.current
    const res = await fetch(practiceLink('/api'), { cache: 'no-store' })
    if (!res.ok) throw Error('Could not load your workspace. Retry the connection.')
    const data = (await res.json()) as Row
    if (n === seq.current) {
      setD({ ...data, loaded: true })
      setFailed(false)
    }
    return data
  }
  function go(href: string) {
    href = practiceLink(href)
    const next = new URL(href, location.href)
    const nextPractice = next.pathname === '/demo' || next.searchParams.get('practice') === '1'
    if (nextPractice !== isPractice()) {
      window.location.assign(href)
      return
    }
    history.pushState({}, '', href)
    setUrl(location.pathname + location.search)
    open(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  async function run(
    action: string,
    p: Row = {},
    to?: string | ((r: Row) => string),
    msg?: string,
  ) {
    if (lock.current) return
    let accepted = false
    lock.current = true
    setBusy(true)
    flash('')
    try {
      const res = await fetch(practiceLink('/api'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...p, action, activeFarm: d.farm?.owner }),
      })
      const r = (await res.json()) as Row
      if (!res.ok) throw Error(r.error || 'Please try again.')
      // A read or a draft carries its result. Avoid fetching the full farm again.
      const quick =
        [
          'one',
          'atlasMap',
          'insightAI',
          'farmHealth',
          'farmExplain',
          'planAction',
          'prepareOne',
          'cancelOne',
        ].includes(action) && !to
      accepted = [
        'morningCheck',
        'setupStock',
        'finishWork',
        'farmApprove','trackOutlook',
        'farmItem',
        'resourcePlan',
      ].includes(action)
      const data = quick ? d : await refresh()
      if (quick && action === 'one' && r.turn)
        setD((old) => ({
          ...old,
          thread: [
            {
              id: r.turn,
              question: p.query,
              answer: r.answer,
              animal: r.animal,
              expires: Date.now() + 1800000,
            },
            ...(old.thread || []),
          ].slice(0, 8),
        }))
      open(null)
      if (to) go(typeof to === 'string' ? to : to({ ...r, ...data }))
      if (msg) flash(msg)
      return r
    } catch (e: any) {
      if (accepted) {
        open(null)
        setFailed(true)
        flash('Saved. Reconnect and refresh to see the latest records.')
      } else flash(e.message)
      return undefined
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  useEffect(() => {
    function back() {
      setUrl(location.pathname + location.search)
      open(null)
    }
    back()
    refresh().catch(() => setFailed(true))
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => flash(''), 5500)
      return () => clearTimeout(t)
    }
  }, [toast])
  // A modal opened on an old farm must not submit against a newly selected farm.
  const previousFarm = useRef(d.farm?.owner)
  useEffect(() => {
    if (previousFarm.current && previousFarm.current !== d.farm?.owner) open(null)
    previousFarm.current = d.farm?.owner
  }, [d.farm?.owner])
  const [path, search] = url.split('?'),
    [, role, page = 'dashboard', sub = ''] = path.split('/'),
    m = d.me || {},
    priv = Object.hasOwn(menus, role),
    params = new URLSearchParams(search)
  useEffect(() => {
    if (priv && m.id) {
      const timer = setInterval(
        () => {
          if (!document.hidden && !lock.current) refresh().catch(() => setFailed(true))
        },
        sub && page === 'consultations' ? 4500 : 30000,
      )
      return () => clearInterval(timer)
    }
  }, [url, m.id])
  useEffect(() => {
    if (location.hash === '#model')
      requestAnimationFrame(() => document.getElementById('model')?.scrollIntoView())
    document.title =
      (priv
        ? page === 'animals'
          ? 'Animal profile'
          : titles[page] || 'Workspace'
        : (
            {
              one: 'HERDORA One',
              marketplace: 'Supply market',
              ar: 'هيردورا',
              story: 'Pitch deck',
              demo:
                params.get('whole') === '1'
                  ? 'Whole-farm demo'
                  : params.get('clinic') === '1'
                    ? 'Clinic demo'
                    : 'HERDORA demo',
              trailer: 'Launch film',
              pilot: 'Join the pilot',
              intelligence: 'Herd Intelligence',
              login: 'Sign in',
              register: 'Get started',
              privacy: 'Privacy',
              terms: 'Terms',
              about: 'About',
              contact: 'Contact',
              ...links,
            } as Row
          )[role] || 'Whole-farm intelligence') + ' | HERDORA'
  }, [url])
  const value = { d, m, path, page, sub, role, go, run, open, busy, flash, refresh, params }
  const message = toast && (
    <div className="toast" role="alert">
      {toast}
      <button aria-label="Dismiss" className="icon" onClick={() => flash('')}>
        <X size={16} />
      </button>
    </div>
  )
  return (
    <C.Provider value={value}>
      {failed && d.loaded && priv && (
        <div className="mr-offline" role="status">
          Latest records unavailable.{' '}
          <button onClick={() => refresh().catch(() => setFailed(true))}>Refresh</button>
        </div>
      )}
      <div
        key={
          role === 'demo' || role === 'trailer'
            ? url
            : url + '-' + ((m.id || 'guest') + '-' + (d.farm?.owner || ''))
        }
      >
        {role === 'demo' ? (
          params.get('whole') === '1' ? (
            <WholeDemo />
          ) : params.get('clinic') === '1' ? (
            <ClinicLaunch />
          ) : params.get('tour') === '1' ? (
            <Hackathon />
          ) : (
            <LaunchFilm />
          )
        ) : priv ? (
          !d.loaded ? (
            <div className="loading">
              {failed ? (
                <Btn click={() => refresh().catch(() => setFailed(true))}>Retry connection</Btn>
              ) : (
                'Loading your workspace…'
              )}
            </div>
          ) : m.role === role ? (
            <React.Suspense
              fallback={
                <p role="status" className="wrap">
                  Loading workspace…
                </p>
              }
            >
              <Workspace />
            </React.Suspense>
          ) : isPractice() ? (
            <div className="loading">
              <a className="btn primary" href="/demo">
                Open the demo to choose a practice workspace
              </a>
            </div>
          ) : (
            <Public login />
          )
        ) : (
          <Public />
        )}
      </div>
      {modal ? (
        <Modal close={() => open(null)}>
          {modal}
          {message}
        </Modal>
      ) : (
        message
      )}
    </C.Provider>
  )
}
