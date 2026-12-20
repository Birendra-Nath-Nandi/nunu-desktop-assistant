import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createReminderCommands } from '../src/main/services/commands/reminders'
import { createScheduler, type ReminderScheduler } from '../src/main/services/scheduler'
import type { ReminderRecord } from '../src/main/services/reminders-repo'
import type { CommandResult } from '../src/shared/commands'

let db: NunuDb
let now: number
let scheduler: ReminderScheduler

beforeEach(() => {
  db = openDatabase(':memory:')
  now = new Date(2026, 0, 15, 12, 0, 0, 0).getTime()
  scheduler = createScheduler({
    db,
    now: () => now,
    setTimeoutFn: () => 'handle',
    clearTimeoutFn: () => {},
    onFire: () => {},
  })
})

afterEach(() => {
  db.close()
})

function commands() {
  return createReminderCommands({ scheduler, now: () => now })
}

function text(result: CommandResult): string {
  expect(result.ok).toBe(true)
  if (!result.ok || result.kind !== 'text') throw new Error('Expected text result')
  return result.text
}

function list(result: CommandResult) {
  expect(result.ok).toBe(true)
  if (!result.ok || result.kind !== 'list') throw new Error('Expected list result')
  return result
}

describe('reminder slash commands', () => {
  it('schedules timers and lists them with meta', () => {
    const handlers = commands()
    const message = text(handlers['/timer']?.('10m stretch'))
    expect(message).toMatch(/^Timer set for 10m \(#[0-9a-f]{8}\): stretch$/)

    const listed = list(handlers['/timers']?.(''))
    expect(listed.title).toBe('Timers')
    expect(listed.items).toHaveLength(1)
    expect(listed.items[0]).toMatchObject({ text: 'stretch' })
    expect(listed.items[0]?.meta).toBe('10m · 12:10')
  })

  it('schedules reminders and lists only reminder rows', () => {
    const handlers = commands()
    text(handlers['/timer']?.('5m tea'))
    const message = text(handlers['/remind']?.('18:30 call mom'))
    expect(message).toMatch(/^Reminder set for 18:30 \(#[0-9a-f]{8}\): call mom$/)

    const listed = list(handlers['/reminders']?.(''))
    expect(listed.title).toBe('Reminders')
    expect(listed.items).toHaveLength(1)
    expect(listed.items[0]).toMatchObject({ text: 'call mom', meta: '6h 30m · 18:30' })
  })

  it('returns empty states and usage errors', () => {
    const handlers = commands()
    expect(handlers['/timers']?.('')).toEqual({
      ok: true,
      kind: 'text',
      text: 'No timers running. Set one with /timer 10m <label>. It will wait; it is good at that.',
    })
    expect(handlers['/reminders']?.('')).toEqual({
      ok: true,
      kind: 'text',
      text: 'No reminders scheduled. Use /remind 18:30 <message>. Apparently you remember everything.',
    })
    expect(handlers['/timer']?.('')).toEqual({
      ok: false,
      error: 'Usage: /timer <duration> <label> (e.g. /timer 10m stretch)',
    })
    expect(handlers['/remind']?.('25:00 nope')).toEqual({
      ok: false,
      error: 'Usage: /remind <HH:MM> <message> (e.g. /remind 18:30 call mom)',
    })
    expect(handlers['/cancel']?.('')).toEqual({
      ok: false,
      error: 'Usage: /cancel <id>',
    })
  })

  it('cancels timers and reminders by prefix with exact messages', () => {
    const handlers = commands()
    const timer = text(handlers['/timer']?.('10m stretch'))
    const timerId = /\(#([0-9a-f]{8})\)/.exec(timer)?.[1] ?? ''
    const reminder = text(handlers['/remind']?.('18:30 call mom'))
    const reminderId = /\(#([0-9a-f]{8})\)/.exec(reminder)?.[1] ?? ''

    expect(text(handlers['/cancel']?.(timerId.slice(0, 4)))).toBe(`Cancelled (#${timerId}).`)
    expect(text(handlers['/cancel']?.(reminderId))).toBe(`Cancelled (#${reminderId}).`)
    expect(handlers['/cancel']?.(timerId)).toEqual({
      ok: false,
      error: 'Nothing scheduled matches that id.',
    })
  })

  it('reports ambiguous cancel prefixes', () => {
    const handlers = commands()
    const first = text(handlers['/timer']?.('10m one'))
    const firstId = /\(#([0-9a-f]{8})\)/.exec(first)?.[1] ?? ''
    const second = text(handlers['/timer']?.('10m two'))
    const secondId = /\(#([0-9a-f]{8})\)/.exec(second)?.[1] ?? ''
    db.prepare('UPDATE reminders SET id = ? WHERE id LIKE ?').run('abcd-first', `${firstId}%`)
    db.prepare('UPDATE reminders SET id = ? WHERE id LIKE ?').run('abcd-second', `${secondId}%`)

    expect(handlers['/cancel']?.('abcd')).toEqual({
      ok: false,
      error: 'More than one scheduled item matches that id.',
    })
  })

  it('surfaces the scheduler limit error', () => {
    const handlers = commands()
    for (let index = 0; index < 100; index += 1) {
      scheduler.schedule('timer', `item ${index}`, now + 10_000)
    }

    expect(handlers['/timer']?.('5m overflow')).toEqual({
      ok: false,
      error: 'Too many scheduled reminders (max 100)',
    })
  })

  it('formats fired rows out of the listing', () => {
    const handlers = commands()
    text(handlers['/timer']?.('10m stretch'))
    const scheduled = scheduler.list()[0] as ReminderRecord
    db.prepare("UPDATE reminders SET status = 'fired' WHERE id = ?").run(scheduled.id)

    expect(handlers['/timers']?.('')).toEqual({
      ok: true,
      kind: 'text',
      text: 'No timers running. Set one with /timer 10m <label>. It will wait; it is good at that.',
    })
  })
})
