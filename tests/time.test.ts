import { describe, expect, it } from 'vitest'
import { formatClock, formatDate } from '../src/renderer/src/lib/time'

describe('time helpers', () => {
  it('formats a daytime clock and date', () => {
    const date = new Date(2026, 11, 18, 9, 5, 7)
    expect(formatClock(date)).toBe('09:05:07')
    expect(formatDate(date)).toBe('18 Dec 2026')
  })

  it('formats midnight with a single-digit day', () => {
    const date = new Date(2026, 0, 5, 0, 0, 0)
    expect(formatClock(date)).toBe('00:00:00')
    expect(formatDate(date)).toBe('05 Jan 2026')
  })

  it('formats afternoon and late-evening times', () => {
    expect(formatClock(new Date(2026, 6, 9, 13, 4, 9))).toBe('13:04:09')
    expect(formatClock(new Date(2026, 6, 9, 23, 59, 59))).toBe('23:59:59')
    expect(formatDate(new Date(2026, 6, 9, 23, 59, 59))).toBe('09 Jul 2026')
  })
})
