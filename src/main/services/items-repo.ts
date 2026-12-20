import type { NunuDb } from '../db/database'
import { escapeLike } from '../util/like'

export type ItemKind = 'note' | 'todo' | 'memory'

export interface ItemRecord {
  id: string
  kind: ItemKind
  body: string
  done: boolean
  createdAt: number
  updatedAt: number
  completedAt: number | null
}

type ItemPrefixResult =
  | { ok: true; item: ItemRecord }
  | { ok: false; reason: 'not-found' | 'ambiguous' }

interface ItemRow {
  id: string
  kind: ItemKind
  body: string
  done: number
  created_at: number
  updated_at: number
  completed_at: number | null
}

const ITEM_COLUMNS = 'id, kind, body, done, created_at, updated_at, completed_at'

function mapItem(row: ItemRow): ItemRecord {
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    done: row.done !== 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at ?? null,
  }
}

function nowValue(now?: number): number {
  return now ?? Date.now()
}

export function createItem(db: NunuDb, kind: ItemKind, body: string, now?: number): ItemRecord {
  const trimmed = body.trim()
  if (trimmed.length === 0) throw new Error('Body cannot be empty')
  const timestamp = nowValue(now)
  const id = crypto.randomUUID()

  db.prepare(
    'INSERT INTO items (id, kind, body, done, created_at, updated_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, kind, trimmed, 0, timestamp, timestamp, null)

  return {
    id,
    kind,
    body: trimmed,
    done: false,
    createdAt: timestamp,
    updatedAt: timestamp,
    completedAt: null,
  }
}

export function listItems(
  db: NunuDb,
  kind: ItemKind,
  opts?: { query?: string },
): ItemRecord[] {
  const query = opts?.query?.trim()
  const rows =
    query && (kind === 'note' || kind === 'memory')
      ? (db
          .prepare(
            `SELECT ${ITEM_COLUMNS} FROM items WHERE kind = ? AND body LIKE ? ESCAPE '\\' ORDER BY created_at DESC, id DESC`,
          )
          .all(kind, `%${escapeLike(query)}%`) as unknown as ItemRow[])
      : (db
          .prepare(`SELECT ${ITEM_COLUMNS} FROM items WHERE kind = ? ORDER BY created_at DESC, id DESC`)
          .all(kind) as unknown as ItemRow[])
  return rows.map(mapItem)
}

export function getItem(db: NunuDb, id: string): ItemRecord | null {
  const row = db.prepare(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`).get(id) as
    | ItemRow
    | undefined
  return row ? mapItem(row) : null
}

export function findItemByPrefix(db: NunuDb, idOrPrefix: string): ItemPrefixResult {
  const value = idOrPrefix.trim()
  if (value.length === 0) return { ok: false, reason: 'not-found' }

  const exact = getItem(db, value)
  if (exact) return { ok: true, item: exact }
  if (value.length < 4) return { ok: false, reason: 'not-found' }

  const rows = db
    .prepare(`SELECT ${ITEM_COLUMNS} FROM items WHERE id LIKE ? ESCAPE '\\' ORDER BY id ASC LIMIT 2`)
    .all(`${escapeLike(value)}%`) as unknown as ItemRow[]

  if (rows.length === 0) return { ok: false, reason: 'not-found' }
  if (rows.length > 1) return { ok: false, reason: 'ambiguous' }
  const [row] = rows
  return row ? { ok: true, item: mapItem(row) } : { ok: false, reason: 'not-found' }
}

export function setItemDone(
  db: NunuDb,
  idOrPrefix: string,
  done: boolean,
  now?: number,
): ItemPrefixResult {
  const found = findItemByPrefix(db, idOrPrefix)
  if (!found.ok) return found

  const timestamp = nowValue(now)
  db.prepare('UPDATE items SET done = ?, updated_at = ?, completed_at = ? WHERE id = ?').run(
    done ? 1 : 0,
    timestamp,
    done ? timestamp : null,
    found.item.id,
  )

  const updated = getItem(db, found.item.id)
  return updated ? { ok: true, item: updated } : { ok: false, reason: 'not-found' }
}

export function deleteItem(db: NunuDb, idOrPrefix: string): ItemPrefixResult {
  const found = findItemByPrefix(db, idOrPrefix)
  if (!found.ok) return found

  db.prepare('DELETE FROM items WHERE id = ?').run(found.item.id)
  return found
}

export function sortTodoItems(items: ItemRecord[]): ItemRecord[] {
  return [...items].sort((first, second) => {
    if (first.done !== second.done) return first.done ? 1 : -1
    if (first.createdAt !== second.createdAt) return second.createdAt - first.createdAt
    if (first.id === second.id) return 0
    return first.id < second.id ? 1 : -1
  })
}

export function countItems(db: NunuDb, kind: ItemKind): number {
  const row = db
    .prepare('SELECT COUNT(*) AS count FROM items WHERE kind = ?')
    .get(kind) as { count: number }
  return Number(row.count)
}
