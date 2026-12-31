import { build } from 'esbuild'
import { readFileSync, rmSync } from 'node:fs'
rmSync('dist/server', { recursive: true, force: true })
const opts = { platform: 'neutral', format: 'esm', target: 'es2022', bundle: true }
await build({
  ...opts,
  entryPoints: ['server/bridge.ts'],
  outfile: 'dist/server/index.js',
  define: { SITE_SHELL: JSON.stringify(readFileSync('dist/client/index.html', 'utf8')) },
})
await build({
  ...opts,
  entryPoints: ['supabase/functions/herdora-api/index.ts'],
  outfile: '.sites-runtime/edge/index.ts',
  external: ['npm:*'],
  minify: true,
  legalComments: 'none',
})
