import { beforeEach, describe, expect, it } from 'vitest'
import { useFocusStore } from '../src/renderer/src/stores/focusStore'
import { formatCountdown } from '../src/renderer/src/lib/time'

beforeEach(() => {
  useFocusStore.getState().stop()
})

describe('formatCountdown', () => {
  it('formats minutes and seconds under one hour', () => {
    expect(formatCountdown(0)).toBe('00:00')
    expect(formatCountdown(65_000)).toBe('01:05')
    expect(formatCountdown(59 * 60_000 + 59_000)).toBe('59:59')
  })

  it('formats hours at and above one hour', () => {
    expect(formatCountdown(60 * 60_000)).toBe('01:00:00')
    expect(formatCountdown(2 * 60 * 60_000 + 3 * 60_000 + 4_000)).toBe('02:03:04')
  })

  it('clamps negative values to zero', () => {
    expect(formatCountdown(-5_000)).toBe('00:00')
  })
})

describe('useFocusStore', () => {
  it('starts a session with bounds', () => {
    useFocusStore.getState().start(1, 1_000)
    expect(useFocusStore.getState()).toMatchObject({
      active: true,
      paused: false,
      totalMs: 60_000,
      remainingMs: 60_000,
      endsAt: 61_000,
    })

    useFocusStore.getState().start(120, 0)
    expect(useFocusStore.getState().totalMs).toBe(120 * 60_000)

    useFocusStore.getState().stop()
    useFocusStore.getState().start(0, 0)
    expect(useFocusStore.getState().active).toBe(false)

    useFocusStore.getState().start(121, 0)
    expect(useFocusStore.getState().active).toBe(false)

    useFocusStore.getState().start(1.5, 0)
    expect(useFocusStore.getState().active).toBe(false)
  })

  it('pauses and resumes from explicit now values', () => {
    useFocusStore.getState().start(10, 0)
    useFocusStore.getState().pause(60_000)
    expect(useFocusStore.getState()).toMatchObject({
      active: true,
      paused: true,
      remainingMs: 540_000,
    })

    useFocusStore.getState().resume(120_000)
    expect(useFocusStore.getState()).toMatchObject({
      paused: false,
      endsAt: 660_000,
    })
  })

  it('ticks before the end', () => {
    useFocusStore.getState().start(1, 0)
    expect(useFocusStore.getState().tick(30_000)).toBe('none')
    expect(useFocusStore.getState().remainingMs).toBe(30_000)
    expect(useFocusStore.getState().active).toBe(true)
  })

  it('completes at or after the end', () => {
    useFocusStore.getState().start(1, 0)
    expect(useFocusStore.getState().tick(60_000)).toBe('completed')
    expect(useFocusStore.getState()).toMatchObject({
      active: false,
      remainingMs: 0,
      endsAt: null,
    })

    expect(useFocusStore.getState().tick(90_000)).toBe('none')
  })

  it('does not tick while paused or inactive', () => {
    expect(useFocusStore.getState().tick(1_000)).toBe('none')

    useFocusStore.getState().start(5, 0)
    useFocusStore.getState().pause(1_000)
    expect(useFocusStore.getState().tick(999_999)).toBe('none')
    expect(useFocusStore.getState().remainingMs).toBe(299_000)
  })

  it('stops and resets the session', () => {
    useFocusStore.getState().start(5, 0)
    useFocusStore.getState().stop()
    expect(useFocusStore.getState()).toMatchObject({
      active: false,
      paused: false,
      totalMs: 0,
      remainingMs: 0,
      endsAt: null,
    })
  })
})
