import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { bridge } from './bridge.ts'
import shell from '../dist/server/index.js'
const root = resolve('dist/client')
const types = {
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.vtt': 'text/vtt',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.html': 'text/html',
}
createServer(async (req, res) => {
  try {
    const u = new URL(req.url, process.env.SITE_ORIGIN || 'http://localhost:3000')
    const file = resolve(root, '.' + u.pathname)
    const method = req.method
    const r = new Request(u, {
      method,
      headers: req.headers,
      ...(method === 'POST' ? { body: req, duplex: 'half' } : {}),
    })
    const data = u.pathname.startsWith('/api')
      ? await bridge(r, process.env, false)
      : file.startsWith(root + '/') && types[extname(file)]
        ? new Response(await readFile(file), { headers: { 'Content-Type': types[extname(file)] } })
        : await shell.fetch(r, {})
    res.writeHead(data.status, Object.fromEntries(data.headers))
    res.end(Buffer.from(await data.arrayBuffer()))
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(Number(process.env.PORT || 3000), '127.0.0.1')
