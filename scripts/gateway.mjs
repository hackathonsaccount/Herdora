// Pass one line of JSON per actual observation from the device's own adapter.
import { createInterface } from 'node:readline'
const { HERDORA_DEVICE_TOKEN: token, HERDORA_SERVER: origin } = process.env
if (!token || !origin)
  throw Error('Configure HERDORA_DEVICE_TOKEN and HERDORA_SERVER in the gateway environment.')
const endpoint = new URL('/api?telemetry=1', origin)
if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password)
  throw Error('Choose your trusted HTTPS site.')
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line.trim()) continue
  try {
    const { unit, amount, measured } = JSON.parse(line)
    if (!Number.isSafeInteger(measured) || !Number.isFinite(amount) || typeof unit !== 'string')
      throw Error()
    const res = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ unit, amount, measured }),
    })
    if (res.status === 201) console.log('Reading accepted for review.')
    else {
      process.exitCode = 1
      console.error(
        'Reading rejected. Check the key, unit, time and one-minute interval.',
        res.status,
      )
    }
  } catch {
    process.exitCode = 1
    console.error('Invalid line or network failure. Verify the sensor status before retrying.')
  }
}
