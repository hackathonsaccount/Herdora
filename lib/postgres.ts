// Only parameterised SQL literals from application services cross this boundary.
// No SQL, parameters or table names are accepted from the network or a model.
type Result = { rows: Record<string, any>[]; count: number }
export type Executor = {
  pipeline?: boolean
  query: (text: string, args: any[]) => Promise<Result>
  transaction: <T>(work: (tx: Executor) => Promise<T>) => Promise<T>
}
export function pgText(input: string, previous = 0) {
  let i = 0
  const ignore = /INSERT OR IGNORE INTO/i.test(input)
  const room = /INSERT OR REPLACE INTO call_rooms/i.test(input)
  const text = input
    .replace(
      "datetime('now','-30 days')",
      "to_char((now() at time zone 'utc')-interval '30 days','YYYY-MM-DD HH24:MI:SS')",
    )
    .replace(
      /date\((start|\?),'\+30 days'\)/g,
      "to_char(($1::timestamptz at time zone 'utc')+interval '30 days','YYYY-MM-DD')",
    )
    .replace(/INSERT OR (?:IGNORE|REPLACE) INTO/gi, 'INSERT INTO')
    .replace(/\bdate\('now'\)/gi, "to_char(now() at time zone 'utc','YYYY-MM-DD')")
    .replace(
      /\bCURRENT_TIMESTAMP\b/g,
      "to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS')",
    )
    .replace(
      /\bjson_extract\(([\w.]+),'\$\.([\w]+)'\)(=1)?/g,
      (_, c, k, n) => '(' + c + "::jsonb->>'" + k + "')" + (n ? " IN ('1','true')" : ''),
    )
    .replace(
      "json_set(details,'$.weight',?)",
      "jsonb_set(details::jsonb,'{weight}',to_jsonb(?::numeric))::text",
    )
    .replace(/([\w.]+)=\? COLLATE NOCASE/g, 'lower($1)=lower(?::text)')
    .replace(/ COLLATE NOCASE/g, '')
    .replace(/changes\(\)/g, String(Number(previous)))
    .replace(/LIMIT -1 OFFSET/g, 'OFFSET')
    .replace(/attempts=attempts\+1/g, 'attempts=attempts.attempts+1')
    .replace(/calls=calls\+1/g, 'calls=one_meter.calls+1')
    .replace("WHERE status='Revoked'", "WHERE farm_members.status='Revoked'")
    .replace(/\? IS NULL/g, '?::text IS NULL')
    .replace(/\b([a-z]+[A-Z][A-Za-z]+)\b(?=[\s,]|$)/g, '"$1"')
    .replace(/'([^']|'')*'|\?/g, (m) => (m === '?' ? '$' + ++i : m))
  return (
    text +
    (ignore ? ' ON CONFLICT DO NOTHING' : '') +
    (room
      ? ' ON CONFLICT (appointment) DO UPDATE SET room=excluded.room,offer=excluded.offer,expires=excluded.expires,answer=null'
      : '')
  )
}
export function farmStore(db: Executor, debug = false): FarmStore {
  class Query {
    text: string
    args: any[]
    constructor(text: string, args: any[] = []) {
      this.text = text
      this.args = args
    }
    bind(...args: any[]) {
      return new Query(this.text, args)
    }
    async exec(tx: Executor, previous = 0) {
      const text = pgText(this.text, previous)
      try {
        const result = await tx.query(text, this.args)
        for (const row of result.rows) {
          delete row.rowid
          for (const k of [
            'elapsed',
            'total',
            'prior',
            'recent',
            'n',
            'count',
            'farms',
            'average',
            'value',
            'qty',
            'amount',
            'heads',
            'calls',
            'expenses',
            'sum',
            'price',
            'revision',
            'expires',
            'issued',
            'received',
            'measured',
            'started',
            'size',
            'stock',
            'balance',
            'rate',
            'attempts',
            'bytes',
            'lead',
            'minutes',
          ]) {
            if (k in row && typeof row[k] === 'string' && /^-?\d+(\.\d+)?$/.test(row[k]))
              row[k] = Number(row[k])
          }
        }
        return { results: result.rows, meta: { changes: result.count } }
      } catch (e: any) {
        if (debug && e.code !== '23505') console.error(e.code, e.message?.slice(0, 130), text)
        if (e.code === '23505') throw new Error('UNIQUE constraint')
        throw e
      }
    }
    async first<T = Record<string, any>>() {
      return ((await this.exec(db)).results[0] as T) ?? null
    }
    async all<T = Record<string, any>>() {
      return { results: (await this.exec(db)).results as T[] }
    }
    async run() {
      return this.exec(db)
    }
  }
  return {
    prepare: (text) => new Query(text),
    batch: (stmts) =>
      db.transaction(async (tx) => {
        // A reserved Postgres.js connection executes pipelined statements in submission order.
        // Keep changes()-dependent operations sequential.
        if (
          tx.pipeline &&
          stmts.every((s) => s instanceof Query && !s.text.includes('changes()'))
        ) {
          return Promise.all(stmts.map((s) => (s as Query).exec(tx)))
        }
        const out = []
        let previous = 0
        for (const stmt of stmts) {
          if (!(stmt instanceof Query)) throw new Error('Invalid query')
          const result = await stmt.exec(tx, previous)
          previous = result.meta.changes
          out.push(result)
        }
        return out
      }),
  }
}
