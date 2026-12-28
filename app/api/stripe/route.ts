import { env } from 'cloudflare:workers'
import { webhook } from '../../../lib/payments'
export const dynamic = 'force-dynamic'
export const POST = (request: Request) => webhook(request, env)
