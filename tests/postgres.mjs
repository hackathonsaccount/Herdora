// Replay the same workflow assertions with PostgreSQL instead of SQLite.
import { writeFileSync, readFileSync, unlinkSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const test = new URL('./workflows.mjs', import.meta.url)
const out = new URL('./.postgres-run.mjs', test)
let s = readFileSync(test, 'utf8')
s =
  s.slice(0, s.indexOf('const store =')) +
  `
import {PGlite} from '@electric-sql/pglite'
import {citext} from '@electric-sql/pglite/contrib/citext'
import {farmStore} from '../lib/postgres.ts'
const pg=new PGlite({extensions:{citext}})
await pg.exec('create role anon;create role authenticated;create schema extensions;begin;'+readFileSync("supabase/migrations/20261229170311_herdora_whole_farm.sql",'utf8')+readFileSync('supabase/migrations/20261230111903_herdora_atlas_intelligence.sql','utf8')+'commit; set search_path=herdora,extensions,pg_catalog;')
function runner(p){return {pipeline:true,
  query:async (q,args)=>{const r=await p.query(q,args); return {rows:r.rows,count:r.affectedRows??0}},
  transaction:fn=>p.transaction(tx=>fn(runner(tx)))
}}
const database=farmStore(runner(pg),true)
const runSQL=(q,...params)=>database.prepare(q).bind(...params)
` +
  s.slice(s.indexOf('const objects ='))
s =
  s.slice(0, s.indexOf('  DB: {')) +
  ' DB:database, DEBUG_TEST:true,\n}' +
  s.slice(s.indexOf('\nlet checks'))
s = s
  .replace(/store\.prepare\(([^\n]+?)\)\.get\(([^)]*)\)\.n/g, '(await runSQL($1,$2).first()).n')
  .replace(/^store\.prepare\((.+)\)\.run\((.*)\)$/gm, 'await runSQL($1,$2).run()')
  .replace(/const \{ backup \}[\s\S]+?(?=console\.log\(\s*'PASS',\s*checks)/, '')
  .replace(/^.*PRAGMA foreign_key_check.*$/gm, '')
s += '\nawait pg.close()\n'
writeFileSync(out, s)
try {
  await import(out.href)
} finally {
  unlinkSync(out)
}
