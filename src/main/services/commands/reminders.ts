import type { CommandResult } from '@shared/commands'
import type { ReminderScheduler } from '../scheduler'
import type { ReminderRecord } from '../reminders-repo'
import { shortId } from './format'
import {
  formatDueTime,
  formatDurationMs,
  humanizeRemaining,
  parseReminderArgs,
  parseTimerArgs,
} from './time'

const CANCEL_USAGE = 'Usage: /cancel <id>'

function metaFor(reminder: ReminderRecord, now: number): string {
  return `${humanizeRemaining(reminder.dueAt - now)} · ${formatDueTime(reminder.dueAt)}`
}

export function createReminderCommands(deps: {
  scheduler: ReminderScheduler
  now?: () => number
}): Record<string, (args: string) => CommandResult> {
  const { scheduler } = deps
  const now = deps.now ?? Date.now

  return {
    '/timer': (args) => {
      const parsed = parseTimerArgs(args)
      if (!parsed.ok) return { ok: false, error: parsed.error }

      const timestamp = now()
      try {
        const reminder = scheduler.schedule('timer', parsed.message, timestamp + parsed.durationMs)
        return {
          ok: true,
          kind: 'text',
          text: `Timer set for ${formatDurationMs(parsed.durationMs)} (#${shortId(reminder.id)}): ${parsed.message}`,
        }
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Command failed. Please try again.',
        }
      }
    },

    '/timers': () => {
      const timestamp = now()
      const timers = scheduler.list().filter((reminder) => reminder.kind === 'timer')
      if (timers.length === 0) {
        return {
          ok: true,
          kind: 'text',
          text: 'No timers running. Set one with /timer 10m <label>. It will wait; it is good at that.',
        }
      }

      return {
        ok: true,
        kind: 'list',
        title: 'Timers',
        items: timers.map((reminder) => ({
          id: shortId(reminder.id),
          text: reminder.message,
          meta: metaFor(reminder, timestamp),
        })),
      }
    },

    '/remind': (args) => {
      const parsed = parseReminderArgs(args, now())
      if (!parsed.ok) return { ok: false, error: parsed.error }

      try {
        const reminder = scheduler.schedule('reminder', parsed.message, parsed.dueAt)
        return {
          ok: true,
          kind: 'text',
          text: `Reminder set for ${formatDueTime(parsed.dueAt)} (#${shortId(reminder.id)}): ${parsed.message}`,
        }
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Command failed. Please try again.',
        }
      }
    },

    '/reminders': () => {
      const timestamp = now()
      const reminders = scheduler.list().filter((reminder) => reminder.kind === 'reminder')
      if (reminders.length === 0) {
        return {
          ok: true,
          kind: 'text',
          text: 'No reminders scheduled. Use /remind 18:30 <message>. Apparently you remember everything.',
        }
      }

      return {
        ok: true,
        kind: 'list',
        title: 'Reminders',
        items: reminders.map((reminder) => ({
          id: shortId(reminder.id),
          text: reminder.message,
          meta: metaFor(reminder, timestamp),
        })),
      }
    },

    '/cancel': (args) => {
      const value = args.trim()
      if (value.length === 0) return { ok: false, error: CANCEL_USAGE }

      const result = scheduler.cancel(value)
      if (!result.ok) return { ok: false, error: result.error }
      return { ok: true, kind: 'text', text: `Cancelled (#${shortId(result.reminder.id)}).` }
    },
  }
}
