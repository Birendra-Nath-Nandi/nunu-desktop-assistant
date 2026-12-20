import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type NunuDb } from '../src/main/db/database'

const openDbs: NunuDb[] = []
const tempDirs: string[] = []

function openTracked(filePath: string): NunuDb {
  const db = openDatabase(filePath)
  openDbs.push(db)
  return db
}

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    db.close()
  }
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('openDatabase', () => {
  it('applies migration v1 with all contract tables', () => {
    const db = openTracked(':memory:')

    const version = db.prepare('PRAGMA user_version').get() as { user_version: number }
    expect(Number(version.user_version)).toBe(1)

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as Array<{ name: string }>
    const names = tables.map((row) => row.name).filter((name) => name !== 'sqlite_sequence')
    expect(names).toEqual([
      'audit_log',
      'conversations',
      'items',
      'messages',
      'reminders',
    ])
  })

  it('enforces foreign keys and cascades conversation message deletion', () => {
    const db = openTracked(':memory:')

    expect(() =>
      db.prepare(
        'INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run('m1', 'missing-conversation', 'user', 'hello', 1),
    ).toThrow()

    db.prepare(
      'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)',
    ).run('c1', 'Chat', 1, 1)
    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run('m2', 'c1', 'user', 'hello', 2)

    db.prepare('DELETE FROM conversations WHERE id = ?').run('c1')

    const count = db.prepare('SELECT COUNT(*) AS count FROM messages').get() as { count: number }
    expect(Number(count.count)).toBe(0)
  })

  it('reopens a file database idempotently', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nunu-db-'))
    tempDirs.push(dir)
    const filePath = join(dir, 'nunu.db')

    const first = openTracked(filePath)
    first
      .prepare('INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run('c1', 'Chat', 1, 1)
    first.close()
    openDbs.splice(openDbs.indexOf(first), 1)

    const second = openTracked(filePath)
    const version = second.prepare('PRAGMA user_version').get() as { user_version: number }
    expect(Number(version.user_version)).toBe(1)
    const row = second.prepare('SELECT title FROM conversations WHERE id = ?').get('c1') as
      | { title: string }
      | undefined
    expect(row?.title).toBe('Chat')
  })
})
