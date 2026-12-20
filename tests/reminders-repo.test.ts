import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import {
  cancelReminder,
  createReminder,
  deleteReminder,
  findReminderByPrefix,
  getReminder,
  listReminders,
  markReminderFired,
} from '../src/main/services/reminders-repo'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

describe('reminders repository', () => {
  it('creates reminders, trims messages, and rejects empty messages', () => {
    const reminder = createReminder(
      db,
      { kind: 'timer', message: '  drink water  ', dueAt: 500 },
      100,
    )
    expect(reminder.message).toBe('drink water')
    expect(reminder.status).toBe('scheduled')
    expect(reminder.firedAt).toBeNull()
    expect(getReminder(db, reminder.id)).toEqual(reminder)
    expect(() => createReminder(db, { kind: 'reminder', message: '   ', dueAt: 1 })).toThrow(
      'Message cannot be empty',
    )
  })

  it('lists by due date and filters status', () => {
    const late = createReminder(db, { kind: 'timer', message: 'late', dueAt: 300 }, 1)
    const early = createReminder(db, { kind: 'reminder', message: 'early', dueAt: 100 }, 2)
    const fired = createReminder(db, { kind: 'timer', message: 'fired', dueAt: 200 }, 3)
    markReminderFired(db, fired.id, 250)

    expect(listReminders(db).map((item) => item.id)).toEqual([early.id, fired.id, late.id])
    expect(listReminders(db, 'scheduled').map((item) => item.id)).toEqual([early.id, late.id])
    expect(listReminders(db, 'fired').map((item) => item.id)).toEqual([fired.id])
    expect(listReminders(db, 'cancelled')).toEqual([])
  })

  it('resolves exact IDs and prefixes with minimum length and ambiguity', () => {
    const first = createReminder(db, { kind: 'timer', message: 'one', dueAt: 100 }, 1)
    const second = createReminder(db, { kind: 'timer', message: 'two', dueAt: 100 }, 2)
    db.prepare('UPDATE reminders SET id = ? WHERE id = ?').run('abcd-first', first.id)
    db.prepare('UPDATE reminders SET id = ? WHERE id = ?').run('abcd-second', second.id)

    expect(findReminderByPrefix(db, 'abcd-first')).toEqual({
      ok: true,
      reminder: expect.objectContaining({ id: 'abcd-first' }),
    })
    expect(findReminderByPrefix(db, 'abc')).toEqual({ ok: false, reason: 'not-found' })
    expect(findReminderByPrefix(db, 'abcd')).toEqual({ ok: false, reason: 'ambiguous' })
    expect(findReminderByPrefix(db, 'none')).toEqual({ ok: false, reason: 'not-found' })
  })

  it('cancels only scheduled reminders', () => {
    const scheduled = createReminder(db, { kind: 'timer', message: 'cancel me', dueAt: 100 }, 1)
    const fired = createReminder(db, { kind: 'timer', message: 'fired', dueAt: 200 }, 2)
    markReminderFired(db, fired.id, 250)
    const cancelled = createReminder(db, { kind: 'timer', message: 'done', dueAt: 300 }, 3)
    cancelReminder(db, cancelled.id)

    expect(cancelReminder(db, scheduled.id.slice(0, 4))).toMatchObject({
      ok: true,
      reminder: { id: scheduled.id, status: 'cancelled' },
    })
    expect(cancelReminder(db, fired.id)).toEqual({ ok: false, reason: 'not-found' })
    expect(cancelReminder(db, cancelled.id)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('marks fired only once and records firedAt', () => {
    const reminder = createReminder(db, { kind: 'reminder', message: 'ping', dueAt: 100 }, 1)

    expect(markReminderFired(db, reminder.id, 200)).toMatchObject({
      id: reminder.id,
      status: 'fired',
      firedAt: 200,
    })
    expect(markReminderFired(db, reminder.id, 300)).toBeNull()
    expect(getReminder(db, reminder.id)?.firedAt).toBe(200)
  })

  it('hard-deletes reminders', () => {
    const reminder = createReminder(db, { kind: 'timer', message: 'delete', dueAt: 100 }, 1)
    deleteReminder(db, reminder.id)
    expect(getReminder(db, reminder.id)).toBeNull()
  })
})
