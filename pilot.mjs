// Single-computer evaluation server. Node 24 can run the release without npm install.
import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { readFileSync, readdirSync, mkdirSync, createReadStream, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handle } from './lib/server.ts'
import { GET as field } from './app/field/route.ts'

const root = fileURLToPath(new URL('.', import.meta.url))
const bundle = join(root, 'dist/client')
const index = readFileSync(join(bundle, 'index.html'), 'utf8')
const dir = resolve(process.env.HERDORA_PILOT_DIR || join(homedir(), '.herdora-pilot-v12'))
const port = Number(process.env.PORT || 4371)
const origin = 'http://127.0.0.1:' + port
process.umask(0o077)
mkdirSync(dir, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(join(dir, 'farm.sqlite'))
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;')
const version = db.prepare('PRAGMA user_version').get().user_version
if (version === 0) {
  const files = readdirSync(join(root, 'drizzle'))
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort()
    .map((f) => 'drizzle/' + f)
  db.exec('BEGIN IMMEDIATE')
  try {
    for (const file of [...files, 'tests/whole-schema.sql', 'tests/v11.sql'])
      db.exec(readFileSync(join(root, file), 'utf8'))
    db.exec(
      'CREATE TABLE local_objects (id TEXT PRIMARY KEY, body BLOB NOT NULL); PRAGMA user_version=12; COMMIT',
    )
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
} else if (version !== 12)
  throw Error('Unexpected local schema. Choose an empty HERDORA_PILOT_DIR.')
const local = {
  DB: {
    prepare(sql) {
      const q = db.prepare(sql)
      return {
        bind(...params) {
          return {
            first: () => q.get(...params),
            all: () => ({ results: q.all(...params) }),
            run: () => ({ meta: q.run(...params) }),
          }
        },
      }
    },
    batch(items) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results = items.map((x) => x.run())
        db.exec('COMMIT')
        return results
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  },
  BUCKET: {
    async get(k) {
      return db.prepare('SELECT body FROM local_objects WHERE id=?').get(k)
    },
    async put(k, bytes) {
      db.prepare(
        'INSERT INTO local_objects(id,body) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',
      ).run(k, new Uint8Array(bytes))
    },
    async delete(k) {
      db.prepare('DELETE FROM local_objects WHERE id=?').run(k)
    },
  },
}
const types = {
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt',
  '.jpg': 'image/jpeg',
}
function asset(req, res, path) {
  const base = path.startsWith('/assets/') ? join(bundle, 'assets') : join(root, 'public')
  const file = resolve(base, '.' + (path.startsWith('/assets/') ? path.slice(7) : path))
  if (!file.startsWith(base + sep) || !Object.hasOwn(types, extname(file)))
    return res.writeHead(404).end()
  const { size } = statSync(file)
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(size - 1, Number(range[2])) : size - 1
  if (start > end || !Number.isSafeInteger(start))
    return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
  res.writeHead(range ? 206 : 200, {
    'Content-Type': types[extname(file)],
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    ...(range ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size } : {}),
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file, { start, end })
    .on('error', () => res.destroy())
    .pipe(res)
}
const app = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  try {
    if (
      req.headers.host !== '127.0.0.1:' + port ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return res.writeHead(403).end()
    const url = new URL(req.url, origin)
    if (url.origin !== origin) return res.writeHead(403).end()
    const method = req.method
    if (!['GET', 'HEAD', 'POST'].includes(method)) return res.writeHead(405).end()
    if (url.pathname === '/api') {
      if (method === 'POST' && req.headers.origin !== origin) return res.writeHead(403).end()
      const headers = new Headers()
      for (const k of ['cookie', 'content-type', 'content-length', 'authorization'])
        if (req.headers[k]) headers.set(k, req.headers[k])
      const request = new Request(url, {
        method,
        headers,
        ...(method === 'POST' ? { body: req, duplex: 'half' } : {}),
      })
      const response = await handle(request, local)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      return res.end(Buffer.from(await response.arrayBuffer()))
    }
    if (method === 'POST') return res.writeHead(405).end()
    if (url.pathname === '/field') {
      const r = field()
      res.writeHead(r.status, Object.fromEntries(r.headers))
      return res.end(await r.text())
    }
    if (extname(url.pathname) && url.pathname !== '/index.html')
      return asset(req, res, url.pathname)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(index)
  } catch (e) {
    if (!res.headersSent) res.writeHead(e.code === 'ENOENT' ? 404 : 500)
    res.end()
  }
})
app.listen(port, '127.0.0.1', () => {
  console.log('HERDORA V14 · local evaluation · use fictional data')
  console.log(origin)
  console.log('Local data directory', dir)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  app.close(() => db.close())
  // A browser can leave speculative connections idle after the tab closes.
  app.closeIdleConnections()
  const drain=setTimeout(()=>app.closeAllConnections(),3000)
  drain.unref()
})
