import { freeHealth } from '../lib/gateway.ts'
const health = await freeHealth(process.env, true)
console.log(JSON.stringify(health))
if (health.status !== 'ready' || !health.completion) process.exitCode = 1
