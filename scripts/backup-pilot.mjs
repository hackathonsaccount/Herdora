// Snapshots include uploads, credentials, and sessions. Protect them as you would the live file.
import { DatabaseSync, backup } from 'node:sqlite'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function snapshot(dir) {
  const db = new DatabaseSync(join(dir, 'farm.sqlite'), { readOnly: true })
  try {
    if (db.prepare('PRAGMA user_version').get().user_version !== 12) throw Error('Expected a V12 pilot database.')
    const parent = join(dir, 'backups')
    mkdirSync(parent, { recursive: true, mode: 0o700 })
    const output = mkdtempSync(join(parent, new Date().toISOString().replace(/[:.]/g, '-') + '-'))
    const file = join(output, 'farm.sqlite')
    await backup(db, file)
    const copy = new DatabaseSync(file, { readOnly: true })
    try {
      if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
          copy.prepare('PRAGMA foreign_key_check').all().length) throw Error('Backup failed integrity checks.')
    } finally { copy.close() }
    return output
  } finally { db.close() }
}
if (pathToFileURL(process.argv[1]).href === import.meta.url) {
  process.umask(0o077)
  const dir = resolve(process.env.HERDORA_PILOT_DIR || join(homedir(), '.herdora-pilot-v12'))
  console.log('Verified local snapshot', await snapshot(dir))
}
