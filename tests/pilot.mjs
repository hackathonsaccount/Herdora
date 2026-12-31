import { snapshot } from '../scripts/backup-pilot.mjs'
// Exercise the same zero-install entry point shipped in the release, with a disposable home.
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:net'

const data = mkdtempSync(join(tmpdir(), 'herdora-pilot-test-'))
const socket = createServer().listen(0, '127.0.0.1')
await once(socket, 'listening')
const port = socket.address().port
await new Promise((resolve) => socket.close(resolve))
const origin = 'http://127.0.0.1:' + port
let server,
  cookie = ''
async function start(directory = data) {
  server = spawn(process.execPath, ['pilot.mjs'], {
    env: { ...process.env, PORT: String(port), HERDORA_PILOT_DIR: directory },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const [chunk] = await Promise.race([once(server.stdout, 'data'), once(server, 'exit')])
  assert.match(String(chunk), /HERDORA V14/)
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return
  const end = once(server, 'exit')
  server.kill()
  await end
}
async function api(body) {
  const r = await fetch(origin + '/api', {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      cookie,
      origin,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  assert.equal(r.status, 200, body?.action)
  if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
  return r.json()
}
try {
  await start()
  const video=await fetch(origin+'/HERDORA-V14-Devpost.mp4',{headers:{Range:'bytes=0-63'}})
  assert.equal(video.status,206)
  assert.equal(video.headers.get('content-type'),'video/mp4')
  assert.equal((await video.arrayBuffer()).byteLength,64)
  const captions=await (await fetch(origin+'/HERDORA-V14-Devpost.vtt')).text()
  assert.match(captions,/^WEBVTT/)
  assert.match(captions,/HERDORA. See what needs you next/)
  const index = await (await fetch(origin)).text()
  for (const match of index.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    assert.equal((await fetch(origin + match[1])).status, 200, match[1])
  }
  assert.equal((await fetch(origin + '/pilot.mjs')).status, 404)
  assert.equal(
    (await fetch(origin + '/api', { method: 'POST', headers: { origin: 'https://example.test' } }))
      .status,
    403,
  )
  const sample = { email: 'pilot-owner@example.test', password: crypto.randomUUID() }
  await api({
    ...sample,
    action: 'register',
    name: 'Test owner',
    role: 'farmer',
    farm: 'Test',
    country: 'US',
    location: 'Vermont',
    species: 'Sheep',
    size: 2,
  })
  const d = await api()
  const day = d.whole.day
  await api({
    action: 'setupStock',
    day,
    confirm: true,
    revision: 0,
    entries: [
      {
        unit: 'L',
        name: 'Upper tank',
        stock: 9000,
        price: 2.2,
        daily: 400,
        lead: 1,
        reserve: 2,
        limit: 36,
      },
    ],
  })
  const r = (await api()).resources.rows[0]
  await api({
    action: 'morningCheck',
    day,
    revision: 1,
    confirm: true,
    counts: [{ resource: r.id, amount: 8200 }],
    note: 'Rechecked before use',
  })
  const copy = await snapshot(data)
  await api({ action: 'logout' })
  await stop()
  await start()
  await api({ action: 'login', ...sample })
  const result = await api()
  assert.equal(result.resources.rows[0].stock, 8200)
  assert.equal(result.whole.history[0].readings[0].expectedClose, 7800)
  assert.equal(result.whole.history[0].note, 'Rechecked before use')
  await stop()
  await start(copy)
  cookie = ''
  await api({action:'login', ...sample})
  const restored=await api()
  assert.equal(restored.whole.history[0].readings[0].amount,8200)
  assert.equal(restored.resources.revision,2)
  console.log('PASS SQLite backup, integrity and sign-in on the restored copy')
  console.log(
    'PASS prebuilt assets, owner registration, count correction, shutdown, restart and fresh sign-in',
  )
} finally {
  await stop()
  rmSync(data, { recursive: true, force: true })
}
