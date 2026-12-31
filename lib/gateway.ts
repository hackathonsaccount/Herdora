const base = 'https://www.freeai.com/api/v1'
type Config = Pick<
  HerdoraEnv,
  | 'FREEAI_API_KEY'
  | 'FREEAI_MODEL'
  | 'FREEAI_BASE_URL'
  | 'ONE_PROVIDER'
  | 'DEEPSEEK_API_KEY'
  | 'DEEPSEEK_MODEL'
>
export function inference(env: Config) {
  const provider = env.ONE_PROVIDER || 'freeai'
  if (provider === 'deepseek' && env.DEEPSEEK_API_KEY)
    return {
      key: env.DEEPSEEK_API_KEY,
      endpoint: 'https://api.deepseek.com/chat/completions',
      model: env.DEEPSEEK_MODEL === 'deepseek-v4-pro' ? env.DEEPSEEK_MODEL : 'deepseek-flash',
      name: 'DeepSeek',
    }
  if (
    provider !== 'freeai' ||
    !env.FREEAI_API_KEY?.trim() ||
    (env.FREEAI_BASE_URL || base).replace(/\/$/, '') !== base
  )
    return
  const model = env.FREEAI_MODEL || 'auto/coding:free'
  if (!/^[a-zA-Z0-9_./:-]{1,100}$/.test(model)) return
  return {
    key: env.FREEAI_API_KEY.trim(),
    endpoint: base + '/chat/completions',
    model,
    name: 'FreeAI',
  }
}
export type GatewayStatus =
  | 'ready'
  | 'missing_key'
  | 'configuration'
  | 'unauthorized'
  | 'rate_limited'
  | 'unavailable'
  | 'malformed'
  | 'timeout'
  | 'network'
  | 'model_unavailable'
export async function gateway(
  env: Config,
  body?: Record<string, unknown>,
): Promise<{ status: GatewayStatus; message?: any; models?: any[]; resolved?: string }> {
  const config = inference(env)
  if (!config) return { status: env.FREEAI_API_KEY ? 'configuration' : 'missing_key' }
  if (!body && config.name !== 'FreeAI') return { status: 'configuration' }
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(body ? config.endpoint : base + '/models', {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(18500),
        body: body ? JSON.stringify({ ...body, model: config.model }) : undefined,
      })
      if (!r.ok) {
        if (!i && [502, 503, 504].includes(r.status)) {
          await new Promise((res) => setTimeout(res, 230))
          continue
        }
        return {
          status:
            r.status === 429
              ? 'rate_limited'
              : [401, 403].includes(r.status)
                ? 'unauthorized'
                : r.status === 404
                  ? 'model_unavailable'
                  : 'unavailable',
        }
      }
      const limit = body ? 32000 : 1200000
      if (!r.body || Number(r.headers.get('Content-Length') || 0) > limit)
        return { status: 'malformed' }
      const reader = r.body.getReader(),
        decoder = new TextDecoder()
      let size = 0,
        text = ''
      for (;;) {
        const part = await reader.read()
        if (part.done) break
        size += part.value.length
        if (size > limit) {
          await reader.cancel()
          return { status: 'malformed' }
        }
        text += decoder.decode(part.value, { stream: true })
      }
      let data
      try {
        data = JSON.parse(text + decoder.decode())
      } catch {
        return { status: 'malformed' }
      }
      if (!body)
        return Array.isArray(data?.data)
          ? { status: 'ready', models: data.data }
          : { status: 'malformed' }
      const message = data?.choices?.[0]?.message
      if (typeof message?.content !== 'string' && !Array.isArray(message?.tool_calls))
        return { status: 'malformed' }
      return {
        status: 'ready',
        message,
        resolved:
          typeof data.model === 'string' && /^[\w:./-]{1,100}$/.test(data.model)
            ? data.model
            : undefined,
      }
    } catch (e: any) {
      if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return { status: 'timeout' }
      if (i) return { status: 'network' }
    }
  }
  return { status: 'network' }
}
export async function freeHealth(env: Config, probe = false) {
  const config = inference(env),
    list = await gateway(env)
  const match = list.models?.find((m) => m?.id === config?.model)
  const status = list.status !== 'ready' ? list.status : !match ? 'model_unavailable' : 'ready'
  const result = {
    status,
    model: config?.model,
    vision: !!match?.architecture?.input_modalities?.includes?.('image'),
    at: new Date().toISOString(),
  }
  if (!probe || status !== 'ready') return result
  const r = await gateway(env, {
    messages: [{ role: 'user', content: 'Respond with the single word READY.' }],
    max_tokens: 550,
  })
  const completion = r.status === 'ready' && !!r.message.content?.trim()
  return {
    ...result,
    status: r.status === 'ready' && !completion ? 'malformed' : r.status,
    completion,
    resolved: r.resolved,
  }
}
// Cloud interpretation only selects identifiers. No generated text, quantities, dates,
// database IDs or instructions are used as evidence or writes.
export async function interpret(env: Config, summary: Record<string, unknown>, choices: string[]) {
  const r = await gateway(env, {
    temperature: 0,
    max_tokens: 1800,
    reasoning: { effort: 'none' },
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You prioritise farm checks. Based on the numeric evidence pick one or two risk labels. Allowed labels ONLY: ' +
          choices.join(', ') +
          '. Never choose a metric name or a number. Reply only with a JSON object whose sole key is focus and value is an array of these exact labels.',
      },
      {
        role: 'user',
        content:
          'Farm evidence ' +
          JSON.stringify(summary) +
          '\nReturn focus as an array within the object. Valid labels: ' +
          choices.join(', '),
      },
    ],
  })
  if (r.status !== 'ready') return { status: r.status, focus: [] }
  try {
    const v = JSON.parse(r.message.content.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ''))
    if (
      Object.keys(v).length === 1 &&
      Array.isArray(v.focus) &&
      v.focus.length > 0 &&
      v.focus.length <= 3 &&
      new Set(v.focus).size === v.focus.length &&
      v.focus.every((x: unknown) => typeof x === 'string' && choices.includes(x))
    )
      return { status: r.status, focus: v.focus as string[], resolved: r.resolved }
  } catch {}
  return { status: 'malformed', focus: [] }
}
