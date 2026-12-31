import { flushQueue, queuedStatus, retryDelay } from './queue.mjs'
import { newSalt, deviceKey, seal, openQueue } from './field-vault.mjs'
try {
  document.documentElement.dataset.light =
    localStorage.getItem('herdora.appearance') === 'night' ? 'night' : 'day'
} catch {}
const el = (id) => document.getElementById(id),
  say = (message) => {
    el('status').textContent = message
  }
const practice = new URLSearchParams(location.search).get('practice') === '1'
const slot = practice ? 'herdora.field.practice.v1' : 'herdora.field.v1'
if (practice) {
  for (const a of document.querySelectorAll('a[href^="/farmer/"]')) a.search = '?practice=1'
  const login = document.querySelector('a[href="/login"]')
  if (login) {
    login.href = '/demo'
    login.textContent = 'Return to the demo'
  }
  document.querySelector('h1').textContent = 'Practice field notes'
}
let retryCount = 0,
  retryTimer,
  lockTimer
function rememberActivity() {
  clearTimeout(lockTimer)
  if (session)
    lockTimer = setTimeout(
      () => {
        if (!working && !el('note').elements.description.value.trim()) stop()
        else rememberActivity()
      },
      15 * 60 * 1000,
    )
}
for (const type of ['keydown', 'pointerdown']) addEventListener(type, rememberActivity)
let session,
  key,
  salt,
  last = localStorage.getItem(slot),
  working = false
const online = () => {
  el('net').textContent = navigator.onLine ? 'Online' : 'Offline'
}
online()
const available = el('available')
available.textContent = 'Keep this page open until offline access is ready.'
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/field-sw.js', { scope: '/field' })
    .then(async (reg) => {
      if (reg.installing)
        reg.installing.addEventListener('statechange', (e) => {
          if (e.target.state === 'redundant')
            available.textContent = 'Offline setup failed. Keep this page open and retry online.'
        })
      await navigator.serviceWorker.ready
      available.textContent = 'Ready offline. Bookmark this page on this device.'
    })
    .catch(() => {
      available.textContent = 'Offline setup unavailable. Keep this page open.'
    })
} else available.textContent = 'Offline reopening unavailable. Keep this page open.'
el('intro').textContent = last ? 'Unlock this device' : 'Set up offline access'
el('hint').textContent = last
  ? 'Use your separate field passphrase. Sign in to the same farm online before syncing.'
  : 'First sign in as a farmer online. On a personal device, choose a separate passphrase to encrypt ear tags, names and unsent notes. It cannot be recovered. Clearing browser data deletes drafts.'
el('continue').textContent = last ? 'Unlock' : 'Save roster on this device'
el('erase').hidden = !last
el('erase').onclick = () => {
  if (confirm('This erases this device’s roster and all unsynced observations. Continue?')) {
    localStorage.removeItem(slot)
    location.reload()
  }
}
function stop() {
  session = key = null
  el('desk').hidden = true
  el('note').reset()
  el('list').replaceChildren()
  location.reload()
}
el('lock').onclick = stop
addEventListener('storage', (e) => {
  if (e.key === slot || e.key === null) stop()
})
addEventListener('pageshow', (e) => {
  if (e.persisted) stop()
})
async function request(p) {
  const endpoint = new URL('/api', location.origin)
  if (!p) endpoint.searchParams.set('roster', '1')
  if (practice) endpoint.searchParams.set('practice', '1')
  const res = await fetch(endpoint, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
    ...(p
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }
      : {}),
  })
  const data = await res.json()
  if (!res.ok)
    throw Object.assign(Error(data.error || 'Check your connection.'), { status: res.status })
  if (!p && data.me?.role !== 'farmer') throw Error('Sign in as a farmer online to continue.')
  return data
}
function roster(data) {
  return data.animals.map(({ tag, name, id }) => ({ id, tag, label: tag + ' · ' + name }))
}
async function save(next) {
  const fresh = await seal(next, key, salt)
  if (localStorage.getItem(slot) !== last)
    throw Error('The roster changed in another tab. Reload this page.')
  localStorage.setItem(slot, fresh)
  last = fresh
  session = next
  render()
}
function render() {
  el('access').hidden = true
  el('desk').hidden = false
  el('farm').textContent = session.farm
  const choice = el('animal').value
  el('animal').replaceChildren(
    new Option('Select ear tag', ''),
    ...session.roster.map((a) => new Option(a.label, a.id)),
  )
  el('animal').value = choice
  el('synced').textContent = session.synced
    ? 'Last sync · ' + new Date(session.synced).toLocaleString()
    : 'No completed sync yet'
  el('count').textContent = session.queue.length + ' pending'
  el('list').replaceChildren()
  for (const item of session.queue) {
    const p = document.createElement('p')
    p.textContent = item.label + ' · ' + item.day + ' · ' + item.description + ' '
    const discard = document.createElement('button')
    discard.type = 'button'
    discard.className = 'aside'
    discard.textContent = 'Discard'
    discard.onclick = () => {
      if (!working && confirm('Delete this pending note from this device?'))
        task(() => save({ ...session, queue: session.queue.filter((x) => x !== item) }))
    }
    const issue = queuedStatus(item, session.roster)
    if (issue) {
      const reason = document.createElement('b')
      reason.textContent = ' — ' + issue + '. Held for review. '
      p.append(reason)
      const matched = session.roster.find((r) => r.id === item.animal)
      if (matched) {
        const approve = document.createElement('button')
        approve.type = 'button'
        approve.textContent = 'Review tag'
        approve.onclick = () => {
          if (!working && confirm('Same animal ID. Confirm ' + matched.label + ' for this note?'))
            task(async () => {
              await save({
                ...session,
                queue: session.queue.map((x) =>
                  x === item ? { ...x, label: matched.label, fieldTag: matched.tag } : x,
                ),
              })
              await sync()
            })
        }
        p.append(approve)
      }
    }
    p.append(discard)
    el('list').append(p)
  }
}
async function task(fn) {
  if (working) return
  working = true
  say('')
  for (const id of ['sync', 'continue', 'erase']) el(id).disabled = true
  el('note').querySelector('button').disabled = true
  try {
    await fn()
    rememberActivity()
  } catch (e) {
    say(
      (e.name === 'OperationError'
        ? 'Check your field passphrase.'
        : e.name === 'QuotaExceededError'
          ? 'Device storage is full. The new note was not saved.'
          : e.message) + (session?.queue?.length ? ' Pending notes remain on this device.' : ''),
    )
  } finally {
    working = false
    for (const id of ['sync', 'continue', 'erase']) el(id).disabled = false
    el('note').querySelector('button').disabled = false
  }
}
const now = () => new Date().toISOString().slice(0, 10)
el('day').value = el('day').max = now()
el('day').onfocus = () => {
  el('day').max = now()
}
el('login').onsubmit = (e) => {
  e.preventDefault()
  task(async () => {
    const saved = last && JSON.parse(last)
    salt = saved ? new Uint8Array(saved.salt) : newSalt()
    const pending = deviceKey(el('pass').value, salt)
    el('pass').value = ''
    key = await pending
    if (saved) {
      session = await openQueue(saved, key)
      render()
      if (navigator.onLine) await sync()
    } else {
      const d = await request()
      await save({
        farm: d.farm.name,
        owner: d.me.id,
        actor: d.me.actor,
        roster: roster(d),
        queue: [],
        synced: Date.now(),
      })
      if (!session.roster.length) say('Add animals to the farm online, then sync here.')
    }
  })
}
async function sync() {
  if (!session) return
  if (!navigator.onLine) return say('Saved on this device. Reconnect to sync.')
  say('Checking farm and syncing…')
  clearTimeout(retryTimer)
  try {
    const d = await request()
    const { sent, pending } = await flushQueue(session, { ...d, roster: roster(d) }, request, save)
    retryCount = 0
    say(
      (sent ? sent + ' synced. ' : 'Roster up to date. ') +
        (pending ? pending + ' held for review.' : ''),
    )
  } catch (e) {
    if (
      session?.queue.length &&
      retryCount < 6 &&
      (e.status >= 500 || ['TypeError', 'TimeoutError', 'AbortError'].includes(e.name))
    ) {
      const ms = retryDelay(retryCount++)
      clearTimeout(retryTimer)
      retryTimer = setTimeout(() => {
        if (session && navigator.onLine) task(sync)
      }, ms)
      throw Error('Connection interrupted. Retrying in ' + ms / 1000 + ' seconds.')
    }
    throw e
  }
}
el('note').onsubmit = (e) => {
  e.preventDefault()
  task(async () => {
    const p = Object.fromEntries(new FormData(el('note')))
    if (!p.description.trim() || p.day > now()) throw Error('Check the date and observation.')
    await save({
      ...session,
      queue: [
        ...session.queue,
        {
          ...p,
          draft: crypto.randomUUID(),
          fieldTag: session.roster.find((x) => x.id === p.animal)?.tag,
          label: el('animal').selectedOptions[0].text,
        },
      ],
    })
    el('note').reset()
    el('day').value = now()
    await sync()
  })
}
el('sync').onclick = () => task(sync)
addEventListener('online', () => {
  online()
  if (session) task(sync)
})
addEventListener('offline', online)
