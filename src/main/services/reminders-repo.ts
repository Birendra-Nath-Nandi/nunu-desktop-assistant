import type { NunuDb } from '../db/database'
import { escapeLike } from '../util/like'

export interface ReminderRecord {
  id: string
  kind: 'timer' | 'reminder'
  message: string
  dueAt: number
  status: 'scheduled' | 'fired' | 'cancelled'
  createdAt: number
  firedAt: number | null
}

type ReminderPrefixResult =
  | { ok: true; reminder: ReminderRecord }
  | { ok: false; reason: 'not-found' | 'ambiguous' }

interface ReminderRow {
  id: string
  kind: 'timer' | 'reminder'
  message: string
  due_at: number
  status: 'scheduled' | 'fired' | 'cancelled'
  created_at: number
  fired_at: number | null
}

const REMINDER_COLUMNS = 'id, kind, message, due_at, status, created_at, fired_at'

function mapReminder(row: ReminderRow): ReminderRecord {
  return {
    id: row.id,
    kind: row.kind,
    message: row.message,
    dueAt: row.due_at,
    status: row.status,
    createdAt: row.created_at,
    firedAt: row.fired_at ?? null,
  }
}

function nowValue(now?: number): number {
  return now ?? Date.now()
}

export function createReminder(
  db: NunuDb,
  input: { kind: 'timer' | 'reminder'; message: string; dueAt: number },
  now?: number,
): ReminderRecord {
  const message = input.message.trim()
  if (message.length === 0) throw new Error('Message cannot be empty')
  const createdAt = nowValue(now)
  const id = crypto.randomUUID()

  db.prepare(
    'INSERT INTO reminders (id, kind, message, due_at, status, created_at, fired_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, input.kind, message, input.dueAt, 'scheduled', createdAt, null)

  return {
    id,
    kind: input.kind,
    message,
    dueAt: input.dueAt,
    status: 'scheduled',
    createdAt,
    firedAt: null,
  }
}

export function listReminders(
  db: NunuDb,
  status?: 'scheduled' | 'fired' | 'cancelled',
): ReminderRecord[] {
  const rows = status
    ? (db
        .prepare(
          `SELECT ${REMINDER_COLUMNS} FROM reminders WHERE status = ? ORDER BY due_at ASC`,
        )
        .all(status) as unknown as ReminderRow[])
    : (db
        .prepare(`SELECT ${REMINDER_COLUMNS} FROM reminders ORDER BY due_at ASC`)
        .all() as unknown as ReminderRow[])
  return rows.map(mapReminder)
}

export function getReminder(db: NunuDb, id: string): ReminderRecord | null {
  const row = db.prepare(`SELECT ${REMINDER_COLUMNS} FROM reminders WHERE id = ?`).get(id) as
    | ReminderRow
    | undefined
  return row ? mapReminder(row) : null
}

export function findReminderByPrefix(db: NunuDb, idOrPrefix: string): ReminderPrefixResult {
  const value = idOrPrefix.trim()
  if (value.length === 0) return { ok: false, reason: 'not-found' }

  const exact = getReminder(db, value)
  if (exact) return { ok: true, reminder: exact }
  if (value.length < 4) return { ok: false, reason: 'not-found' }

  const rows = db
    .prepare(
      `SELECT ${REMINDER_COLUMNS} FROM reminders WHERE id LIKE ? ESCAPE '\\' ORDER BY id ASC LIMIT 2`,
    )
    .all(`${escapeLike(value)}%`) as unknown as ReminderRow[]

  if (rows.length === 0) return { ok: false, reason: 'not-found' }
  if (rows.length > 1) return { ok: false, reason: 'ambiguous' }
  const [row] = rows
  return row ? { ok: true, reminder: mapReminder(row) } : { ok: false, reason: 'not-found' }
}

export function cancelReminder(db: NunuDb, idOrPrefix: string): ReminderPrefixResult {
  const found = findReminderByPrefix(db, idOrPrefix)
  if (!found.ok) return found
  if (found.reminder.status !== 'scheduled') {
    return { ok: false, reason: 'not-found' }
  }

  db.prepare("UPDATE reminders SET status = 'cancelled' WHERE id = ?").run(found.reminder.id)
  const updated = getReminder(db, found.reminder.id)
  return updated ? { ok: true, reminder: updated } : { ok: false, reason: 'not-found' }
}

export function markReminderFired(db: NunuDb, id: string, now?: number): ReminderRecord | null {
  const existing = getReminder(db, id)
  if (!existing || existing.status !== 'scheduled') return null

  const firedAt = nowValue(now)
  db.prepare("UPDATE reminders SET status = 'fired', fired_at = ? WHERE id = ?").run(
    firedAt,
    id,
  )
  return getReminder(db, id)
}

export function deleteReminder(db: NunuDb, id: string): void {
  db.prepare('DELETE FROM reminders WHERE id = ?').run(id)
}
