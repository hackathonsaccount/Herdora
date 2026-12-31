import { gateway, freeHealth, interpret } from '../lib/gateway.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const env = { ONE_PROVIDER: 'freeai', FREEAI_API_KEY: crypto.randomUUID() }
const original = global.fetch
try {
  assert.equal((await gateway({}, {})).status, 'missing_key')
  assert.equal(
    (await gateway({ ...env, FREEAI_BASE_URL: 'https://invalid.test' }, {})).status,
    'configuration',
  )
  for (const [code, expect] of [
    [401, 'unauthorized'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
    [404, 'model_unavailable'],
    [200, 'malformed'],
  ]) {
    global.fetch = async () => new Response('x', { status: code })
    assert.equal((await gateway(env, {})).status, expect)
  }
  global.fetch = async () => {
    throw new DOMException('slow', 'TimeoutError')
  }
  assert.equal((await gateway(env, {})).status, 'timeout')
  let value = '{"focus":["water"]}'
  global.fetch = async (url, opts) => {
    assert.equal(opts.headers.Authorization, 'Bearer ' + env.FREEAI_API_KEY)
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'auto/coding:free' }] })
    assert.equal(url, 'https://www.freeai.com/api/v1/chat/completions')
    assert.equal(JSON.parse(opts.body).model, 'auto/coding:free')
    return Response.json({ choices: [{ message: { content: value } }] })
  }
  assert.equal((await freeHealth(env, true)).completion, true)
  assert.deepEqual((await interpret(env, {}, ['water'])).focus, ['water'])
  value = '{"focus":["create_order"]}'
  assert.equal((await interpret(env, {}, ['water'])).status, 'malformed')
  assert.match(readFileSync('app/whole-farm.tsx', 'utf8'), /dir=\{ar\s*\?\s*'rtl'/)
  console.log('PASS gateway responses, quota, retry, timeout, selection validation, RTL switch')
} finally {
  global.fetch = original
}
