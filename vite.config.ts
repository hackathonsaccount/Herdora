import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { sites } from './scripts/vite/sites-vite-plugin.ts'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
function local(): Plugin {
  return {
    name: 'local-practice',
    apply: 'serve',
    configureServer(server) {
      let ready: Promise<any> | undefined
      async function init() {
        const { PGlite } = await import('@electric-sql/pglite')
        const { citext } = await import('@electric-sql/pglite/contrib/citext')
        const { farmStore } = await import('./lib/postgres.ts')
        const pg = new PGlite({ extensions: { citext } })
        await pg.exec(
          'create role anon;create role authenticated;create schema extensions;begin;' +
            readFileSync(
              resolve('supabase/migrations/20261229170311_herdora_whole_farm.sql'),
              'utf8',
            ) +
            readFileSync(resolve('supabase/migrations/20261230111903_herdora_atlas_intelligence.sql'),'utf8') + 'commit; set search_path=herdora,extensions,pg_catalog;',
        )
        function exec(p: any): any {
          return {
            query: async (text: string, params: any[]) => {
              const r = await p.query(text, params)
              return { rows: r.rows, count: r.affectedRows ?? 0 }
            },
            transaction: (fn: any) => p.transaction((t: any) => fn(exec(t))),
          }
        }
        const files = new Map()
        return {
          DB: farmStore(exec(pg)),
          BUCKET: {
            get: async (k: string) => files.get(k),
            put: async (k: string, body: any) => files.set(k, { body }),
            delete: async (k: string) => files.delete(k),
          },
        }
      }
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost')
        if (!['/api', '/field'].includes(url.pathname)) return next()
        try {
          const headers = new Headers({
            'content-type': req.headers['content-type'] || '',
            cookie: req.headers.cookie || '',
          })
          const r =
            url.pathname === '/field'
              ? (await import('./app/field/route.ts')).GET()
              : await (
                  await import('./lib/server.ts')
                ).handle(
                  new Request(url, {
                    method: req.method,
                    headers,
                    ...(req.method === 'POST' ? { body: req as any, duplex: 'half' } : {}),
                  }),
                  await (ready ??= init()),
                )
          res.writeHead(r.status, Object.fromEntries(r.headers))
          res.end(Buffer.from(await r.arrayBuffer()))
        } catch {
          res.writeHead(503)
          res.end()
        }
      })
    },
  }
}
export default defineConfig({
  plugins: [react(), sites({ portable: true }), local()],
  build: { outDir: 'dist/client', emptyOutDir: true },
  server: {
    host: '0.0.0.0',
    allowedHosts: ['terminal.local'],
    fs: {
      deny: [
        '.env',
        '.env.*',
        '**/.git/**',
        '**/.sites-runtime/**',
        '**/server/**',
        '**/supabase/**',
      ],
    },
  },
})
