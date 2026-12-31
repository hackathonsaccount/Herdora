import assert from 'node:assert/strict'
import { newSalt, deviceKey, seal, openQueue } from '../public/field-vault.mjs'
const salt = newSalt()
const phrase = crypto.randomUUID()
const key = await deviceKey(phrase, salt)
const session = {
  owner: 'demo',
  farm: 'Green Valley',
  roster: [{ id: 'sample', label: 'COW-001' }],
  queue: [{ animal: 'sample', description: 'left feed', draft: crypto.randomUUID() }],
}
const original = await seal(session, key, salt)
assert.ok(!original.includes('Green Valley') && !original.includes('left feed'))
const saved = JSON.parse(original)
const restoredKey = await deviceKey(phrase, new Uint8Array(saved.salt))
assert.deepEqual(await openQueue(saved, restoredKey), session)
const second = JSON.parse(await seal(session, key, salt))
assert.notDeepEqual(second.iv, saved.iv)
const other = await deviceKey(crypto.randomUUID(), salt)
await assert.rejects(openQueue(saved, other))
console.log('PASS field storage, encrypted round trip and incorrect passphrase rejection')
