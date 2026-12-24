// The database file used by the Node server.
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { tables } from './store.mjs'

export function openFile(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL')
  const { user_version: version } = db.prepare('PRAGMA user_version').get()
  if (version > 2) {
    db.close()
    throw new Error('Unsupported LocalWorks data version. Restore a compatible database or upgrade the app.')
  }
  db.exec('BEGIN IMMEDIATE;' + tables + 'PRAGMA user_version = 2; COMMIT;')
  return {
    prepare: text => db.prepare(text),
    // All callbacks are synchronous. Never hold the write lock across password hashing or network I/O.
    transaction(fn, write = true) {
      db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN')
      try {
        const result = fn()
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    close: () => db.close(),
  }
}
