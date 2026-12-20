import type { NunuDb } from '../db/database'
import {
  cancelReminder,
  createReminder,
  findReminderByPrefix,
  listReminders,
  markReminderFired,
  type ReminderRecord,
} from './reminders-repo'

export interface ReminderSchedulerDeps {
  db: NunuDb
  now?: () => number
  setTimeoutFn?: (fn: () => void, ms: number) => unknown
  clearTimeoutFn?: (handle: unknown) => void
  onFire: (reminder: ReminderRecord) => void
}

export interface ReminderScheduler {
  start(): void
  stop(): void
  schedule(kind: 'timer' | 'reminder', message: string, dueAt: number): ReminderRecord
  cancel(idOrPrefix: string): { ok: true; reminder: ReminderRecord } | { ok: false; error: string }
  list(): ReminderRecord[]
  refresh(): void
  cancelAll(): void
}

const MAX_SCHEDULED = 100

export function createScheduler(deps: ReminderSchedulerDeps): ReminderScheduler {
  const now = deps.now ?? Date.now
  const setTimeoutFn =
    deps.setTimeoutFn ?? ((fn: () => void, ms: number): unknown => setTimeout(fn, ms))
  const clearTimeoutFn =
    deps.clearTimeoutFn ?? ((handle: unknown): void => clearTimeout(handle as ReturnType<typeof setTimeout>))

  let handle: unknown = null
  let armed = false

  function clearTimer(): void {
    if (armed) {
      clearTimeoutFn(handle)
      armed = false
      handle = null
    }
  }

  function nextScheduled(): ReminderRecord | null {
    return listReminders(deps.db, 'scheduled')[0] ?? null
  }

  function armNext(): void {
    clearTimer()
    const next = nextScheduled()
    if (!next) return

    const delay = Math.max(0, next.dueAt - now())
    armed = true
    handle = setTimeoutFn(() => {
      armed = false
      handle = null
      const fired = markReminderFired(deps.db, next.id, now())
      if (fired) deps.onFire(fired)
      armNext()
    }, delay)
  }

  function start(): void {
    const overdue = listReminders(deps.db, 'scheduled').filter((reminder) => reminder.dueAt <= now())
    for (const reminder of overdue) {
      const fired = markReminderFired(deps.db, reminder.id, now())
      if (fired) deps.onFire(fired)
    }
    armNext()
  }

  function stop(): void {
    clearTimer()
  }

  function schedule(
    kind: 'timer' | 'reminder',
    message: string,
    dueAt: number,
  ): ReminderRecord {
    if (listReminders(deps.db, 'scheduled').length >= MAX_SCHEDULED) {
      throw new Error('Too many scheduled reminders (max 100)')
    }

    const reminder = createReminder(deps.db, { kind, message, dueAt }, now())
    armNext()
    return reminder
  }

  function cancel(
    idOrPrefix: string,
  ): { ok: true; reminder: ReminderRecord } | { ok: false; error: string } {
    const found = findReminderByPrefix(deps.db, idOrPrefix)
    if (!found.ok) {
      return {
        ok: false,
        error:
          found.reason === 'ambiguous'
            ? 'More than one scheduled item matches that id.'
            : 'Nothing scheduled matches that id.',
      }
    }

    const cancelled = cancelReminder(deps.db, found.reminder.id)
    if (!cancelled.ok) {
      return { ok: false, error: 'Nothing scheduled matches that id.' }
    }

    armNext()
    return { ok: true, reminder: cancelled.reminder }
  }

  function list(): ReminderRecord[] {
    return listReminders(deps.db, 'scheduled')
  }

  function refresh(): void {
    armNext()
  }

  function cancelAll(): void {
    for (const reminder of listReminders(deps.db, 'scheduled')) {
      cancelReminder(deps.db, reminder.id)
    }
    clearTimer()
  }

  return { start, stop, schedule, cancel, list, refresh, cancelAll }
}
