import { describe, expect, it } from 'vitest'
import {
  formatDueTime,
  formatDurationMs,
  humanizeRemaining,
  parseDurationMs,
  parseReminderArgs,
  parseTimerArgs,
} from '../src/main/services/commands/time'

const TIMER_USAGE = 'Usage: /timer <duration> <label> (e.g. /timer 10m stretch)'
const REMINDER_USAGE = 'Usage: /remind <HH:MM> <message> (e.g. /remind 18:30 call mom)'

describe('parseDurationMs', () => {
  it('parses valid duration segments', () => {
    expect(parseDurationMs('30s')).toBe(30_000)
    expect(parseDurationMs('10m')).toBe(600_000)
    expect(parseDurationMs('1h30m')).toBe(5_400_000)
    expect(parseDurationMs('1h2m3s')).toBe(3_723_000)
    expect(parseDurationMs('24h')).toBe(86_400_000)
  })

  it('rejects invalid, empty, spaced, and out-of-range durations', () => {
    expect(parseDurationMs('')).toBeNull()
    expect(parseDurationMs('0s')).toBeNull()
    expect(parseDurationMs('0h0m')).toBeNull()
    expect(parseDurationMs('10')).toBeNull()
    expect(parseDurationMs('10x')).toBeNull()
    expect(parseDurationMs('1h 30m')).toBeNull()
    expect(parseDurationMs('-5m')).toBeNull()
    expect(parseDurationMs('24h1s')).toBeNull()
    expect(parseDurationMs('25h')).toBeNull()
    expect(parseDurationMs('1.5h')).toBeNull()
  })
})

describe('formatDurationMs', () => {
  it('formats compact durations', () => {
    expect(formatDurationMs(45_000)).toBe('45s')
    expect(formatDurationMs(600_000)).toBe('10m')
    expect(formatDurationMs(5_400_000)).toBe('1h 30m')
    expect(formatDurationMs(3_600_000)).toBe('1h')
    expect(formatDurationMs(3_723_000)).toBe('1h 2m 3s')
    expect(formatDurationMs(0)).toBe('0s')
  })
})

describe('parseTimerArgs', () => {
  it('parses duration and label and defaults empty labels', () => {
    expect(parseTimerArgs('10m stretch')).toEqual({
      ok: true,
      durationMs: 600_000,
      message: 'stretch',
    })
    expect(parseTimerArgs(' 1h30m ')).toEqual({
      ok: true,
      durationMs: 5_400_000,
      message: 'Timer',
    })
    expect(parseTimerArgs('30s   deep  work')).toEqual({
      ok: true,
      durationMs: 30_000,
      message: 'deep  work',
    })
  })

  it('rejects invalid durations and too-long labels with exact usage text', () => {
    expect(parseTimerArgs('')).toEqual({ ok: false, error: TIMER_USAGE })
    expect(parseTimerArgs('10m')).toMatchObject({ ok: true })
    expect(parseTimerArgs('10x stretch')).toEqual({ ok: false, error: TIMER_USAGE })
    expect(parseTimerArgs('25h stretch')).toEqual({ ok: false, error: TIMER_USAGE })
    expect(parseTimerArgs('10m  x')).toMatchObject({ ok: true })
    expect(parseTimerArgs(`10m ${'a'.repeat(301)}`)).toEqual({
      ok: false,
      error: TIMER_USAGE,
    })
    expect(parseTimerArgs(`10m ${'a'.repeat(300)}`)).toMatchObject({
      ok: true,
      message: 'a'.repeat(300),
    })
  })
})

describe('parseReminderArgs', () => {
  it('schedules later today when the time is still in the future', () => {
    const now = new Date(2026, 0, 15, 9, 0, 0, 0).getTime()
    const result = parseReminderArgs('18:30 call mom', now)

    const expected = new Date(2026, 0, 15, 18, 30, 0, 0).getTime()
    expect(result).toEqual({ ok: true, dueAt: expected, message: 'call mom' })
  })

  it('schedules tomorrow when the time has passed or equals now', () => {
    const now = new Date(2026, 0, 15, 18, 30, 0, 0).getTime()
    const result = parseReminderArgs('18:30 call mom', now)

    const expected = new Date(2026, 0, 16, 18, 30, 0, 0).getTime()
    expect(result).toEqual({ ok: true, dueAt: expected, message: 'call mom' })
  })

  it('trims messages and validates times and message bounds', () => {
    const now = new Date(2026, 0, 15, 9, 0, 0, 0).getTime()
    expect(parseReminderArgs('00:00   midnight  note ', now)).toMatchObject({
      ok: true,
      message: 'midnight  note',
    })
    expect(parseReminderArgs('23:59 late', now)).toMatchObject({ ok: true })
    expect(parseReminderArgs('24:00 late', now)).toEqual({ ok: false, error: REMINDER_USAGE })
    expect(parseReminderArgs('12:60 late', now)).toEqual({ ok: false, error: REMINDER_USAGE })
    expect(parseReminderArgs('9:30 late', now)).toEqual({ ok: false, error: REMINDER_USAGE })
    expect(parseReminderArgs('18:30', now)).toEqual({ ok: false, error: REMINDER_USAGE })
    expect(parseReminderArgs('18:30    ', now)).toEqual({ ok: false, error: REMINDER_USAGE })
    expect(parseReminderArgs('18:30 ok', now)).toMatchObject({ ok: true })
    expect(parseReminderArgs(`18:30 ${'a'.repeat(300)}`, now)).toMatchObject({ ok: true })
    expect(parseReminderArgs(`18:30 ${'a'.repeat(301)}`, now)).toEqual({
      ok: false,
      error: REMINDER_USAGE,
    })
  })
})

describe('humanizeRemaining', () => {
  it('rounds up to seconds and minutes', () => {
    expect(humanizeRemaining(0)).toBe('0s')
    expect(humanizeRemaining(1)).toBe('1s')
    expect(humanizeRemaining(1_500)).toBe('2s')
    expect(humanizeRemaining(59_000)).toBe('59s')
    expect(humanizeRemaining(59_500)).toBe('60s')
    expect(humanizeRemaining(60_000)).toBe('1m')
    expect(humanizeRemaining(60_001)).toBe('2m')
    expect(humanizeRemaining(3_540_000)).toBe('59m')
  })

  it('formats hours and omits zero minutes', () => {
    expect(humanizeRemaining(3_600_000)).toBe('1h')
    expect(humanizeRemaining(3_600_001)).toBe('1h 1m')
    expect(humanizeRemaining(5_400_000)).toBe('1h 30m')
    expect(humanizeRemaining(7_199_000)).toBe('2h')
  })
})

describe('formatDueTime', () => {
  it('formats local HH:MM with two-digit fields', () => {
    expect(formatDueTime(new Date(2026, 0, 15, 9, 5, 0, 0).getTime())).toBe('09:05')
    expect(formatDueTime(new Date(2026, 0, 15, 18, 30, 0, 0).getTime())).toBe('18:30')
    expect(formatDueTime(new Date(2026, 0, 15, 0, 0, 0, 0).getTime())).toBe('00:00')
  })
})
