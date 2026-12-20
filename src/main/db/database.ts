import { DatabaseSync } from 'node:sqlite'
import { MIGRATIONS } from './migrations'

export type NunuDb = DatabaseSync

export function openDatabase(filePath: string): NunuDb {
  const db = new DatabaseSync(filePath)
  db.exec('PRAGMA foreign_keys = ON')
  if (filePath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL')
  }

  const versionRow = db.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined
  let currentVersion = Number(versionRow?.user_version ?? 0)

  for (const migration of [...MIGRATIONS].sort((a, b) => a.version - b.version)) {
    if (currentVersion >= migration.version) continue
    db.exec(migration.sql)
    db.exec(`PRAGMA user_version = ${migration.version}`)
    currentVersion = migration.version
  }

  return db
}
