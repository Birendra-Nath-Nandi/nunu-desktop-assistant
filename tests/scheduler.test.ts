import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createScheduler } from '../src/main/services/scheduler'
import { createReminder } from '../src/main/services/reminders-repo'
import type { ReminderRecord } from '../src/main/services/reminders-repo'

let db: NunuDb
let now: number

beforeEach(() => {
  db = openDatabase(':memory:')
  now = 1_000
})

afterEach(() => {
  db.close()
})

describe('reminder scheduler', () => {
  it('rehydrates scheduled reminders in due order and arms the earliest', () => {
    createReminder(db, { kind: 'timer', message: 'second', dueAt: now + 1000 }, 1)
    createReminder(db, { kind: 'timer', message: 'first', dueAt: now + 500 }, 2)

    const timeouts: Array<{ callback: () => void; ms: number }> = []
    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: (fn, ms) => {
        timeouts.push({ callback: fn, ms })
        return timeouts.length
      },
      clearTimeoutFn: () => {},
      onFire: () => {},
    })

    scheduler.start()

    expect(timeouts).toHaveLength(1)
    expect(timeouts[0]?.ms).toBe(500)
    expect(scheduler.list().map((item) => item.message)).toEqual(['first', 'second'])
  })

  it('fires overdue reminders immediately on start and then arms the next', () => {
    createReminder(db, { kind: 'timer', message: 'overdue', dueAt: now - 10 }, 1)
    createReminder(db, { kind: 'timer', message: 'future', dueAt: now + 1000 }, 2)

    const fired: ReminderRecord[] = []
    const timeouts: Array<{ callback: () => void; ms: number }> = []
    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: (fn, ms) => {
        timeouts.push({ callback: fn, ms })
        return timeouts.length
      },
      clearTimeoutFn: () => {},
      onFire: (reminder) => fired.push(reminder),
    })

    scheduler.start()

    expect(fired.map((item) => item.message)).toEqual(['overdue'])
    expect(timeouts).toHaveLength(1)
    expect(timeouts[0]?.ms).toBe(1000)
  })

  it('fires a future timer through the injected timeout callback', () => {
    const fired: ReminderRecord[] = []
    const timeouts: Array<{ callback: () => void; ms: number }> = []
    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: (fn, ms) => {
        timeouts.push({ callback: fn, ms })
        return timeouts.length
      },
      clearTimeoutFn: () => {},
      onFire: (reminder) => fired.push(reminder),
    })

    const reminder = scheduler.schedule('timer', 'tea', now + 500)
    expect(timeouts).toHaveLength(1)
    expect(timeouts[0]?.ms).toBe(500)

    timeouts[0]?.callback()
    expect(fired.map((item) => item.id)).toEqual([reminder.id])
    expect(scheduler.list()).toEqual([])
  })

  it('cancels a scheduled reminder and clears its timer', () => {
    const fired: ReminderRecord[] = []
    const cleared: unknown[] = []
    const timeouts: Array<{ callback: () => void; ms: number }> = []
    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: (fn, ms) => {
        timeouts.push({ callback: fn, ms })
        return 'handle'
      },
      clearTimeoutFn: (handle) => cleared.push(handle),
      onFire: (reminder) => fired.push(reminder),
    })

    const reminder = scheduler.schedule('timer', 'tea', now + 500)
    const result = scheduler.cancel(reminder.id.slice(0, 4))
    expect(result).toEqual({ ok: true, reminder: expect.objectContaining({ id: reminder.id }) })
    expect(cleared).toEqual(['handle'])
    expect(scheduler.list()).toEqual([])
    expect(fired).toEqual([])
  })

  it('stops without firing and refreshes after database changes', () => {
    const fired: ReminderRecord[] = []
    const cleared: unknown[] = []
    const timeouts: Array<{ callback: () => void; ms: number }> = []
    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: (fn, ms) => {
        timeouts.push({ callback: fn, ms })
        return 'handle'
      },
      clearTimeoutFn: (handle) => cleared.push(handle),
      onFire: (reminder) => fired.push(reminder),
    })

    scheduler.schedule('timer', 'tea', now + 500)
    scheduler.stop()
    expect(cleared).toEqual(['handle'])

    createReminder(db, { kind: 'timer', message: 'manual', dueAt: now + 100 }, 1)
    scheduler.refresh()
    expect(timeouts.at(-1)?.ms).toBe(100)
    expect(fired).toEqual([])
  })

  it('enforces the 100 scheduled reminder limit', () => {
    for (let index = 0; index < 100; index += 1) {
      createReminder(db, { kind: 'timer', message: `item ${index}`, dueAt: now + 10_000 }, 1)
    }

    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: () => 'handle',
      clearTimeoutFn: () => {},
      onFire: () => {},
    })

    expect(() => scheduler.schedule('timer', 'overflow', now + 100)).toThrow(
      'Too many scheduled reminders (max 100)',
    )
  })

  it('cancels all scheduled reminders', () => {
    createReminder(db, { kind: 'timer', message: 'one', dueAt: now + 100 }, 1)
    createReminder(db, { kind: 'timer', message: 'two', dueAt: now + 200 }, 2)

    const scheduler = createScheduler({
      db,
      now: () => now,
      setTimeoutFn: () => 'handle',
      clearTimeoutFn: () => {},
      onFire: () => {},
    })
    scheduler.start()
    scheduler.cancelAll()

    expect(scheduler.list()).toEqual([])
    expect(db.prepare("SELECT COUNT(*) AS count FROM reminders WHERE status = 'scheduled'").get()).toEqual(
      { count: 0 },
    )
  })
})
