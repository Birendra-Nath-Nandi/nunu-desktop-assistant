import { describe, expect, it } from 'vitest'
import {
  createCoreClickTracker,
  createKonamiTracker,
} from '../src/renderer/src/lib/secret-sequences'

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

describe('createCoreClickTracker', () => {
  it('returns true only on the fifth click within 3000 ms', () => {
    const tracker = createCoreClickTracker()
    expect(tracker.click(0)).toBe(false)
    expect(tracker.click(100)).toBe(false)
    expect(tracker.click(200)).toBe(false)
    expect(tracker.click(2900)).toBe(false)
    expect(tracker.click(3000)).toBe(true)
  })

  it('never triggers when clicks are spread beyond the window', () => {
    const tracker = createCoreClickTracker()
    expect(tracker.click(0)).toBe(false)
    expect(tracker.click(1000)).toBe(false)
    expect(tracker.click(2000)).toBe(false)
    expect(tracker.click(4000)).toBe(false)
    expect(tracker.click(5000)).toBe(false)
    expect(tracker.click(6000)).toBe(false)
  })

  it('requires five more clicks after a trigger', () => {
    const tracker = createCoreClickTracker()
    expect(tracker.click(0)).toBe(false)
    expect(tracker.click(1)).toBe(false)
    expect(tracker.click(2)).toBe(false)
    expect(tracker.click(3)).toBe(false)
    expect(tracker.click(4)).toBe(true)

    expect(tracker.click(5)).toBe(false)
    expect(tracker.click(6)).toBe(false)
    expect(tracker.click(7)).toBe(false)
    expect(tracker.click(8)).toBe(false)
    expect(tracker.click(9)).toBe(true)
  })

  it('respects custom windowMs and needed values', () => {
    const tracker = createCoreClickTracker(100, 3)
    expect(tracker.click(0)).toBe(false)
    expect(tracker.click(50)).toBe(false)
    expect(tracker.click(120)).toBe(false)
    expect(tracker.click(160)).toBe(false)
    expect(tracker.click(220)).toBe(true)
  })
})

describe('createKonamiTracker', () => {
  it('triggers on the final a of the full sequence', () => {
    const tracker = createKonamiTracker()
    for (const key of KONAMI.slice(0, -1)) {
      expect(tracker.press(key)).toBe(false)
    }
    expect(tracker.press('a')).toBe(true)
  })

  it('accepts uppercase B and A', () => {
    const tracker = createKonamiTracker()
    for (const key of KONAMI.slice(0, -2)) {
      expect(tracker.press(key)).toBe(false)
    }
    expect(tracker.press('B')).toBe(false)
    expect(tracker.press('A')).toBe(true)
  })

  it('resets progress after a wrong key', () => {
    const tracker = createKonamiTracker()
    expect(tracker.press('ArrowUp')).toBe(false)
    expect(tracker.press('ArrowUp')).toBe(false)
    expect(tracker.press('x')).toBe(false)

    for (const key of KONAMI.slice(0, -1)) {
      expect(tracker.press(key)).toBe(false)
    }
    expect(tracker.press('a')).toBe(true)
  })

  it('restarts progress on repeated first key', () => {
    const tracker = createKonamiTracker()
    expect(tracker.press('ArrowUp')).toBe(false)
    expect(tracker.press('ArrowUp')).toBe(false)
    expect(tracker.press('ArrowUp')).toBe(false)

    const rest = [
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'b',
    ]
    for (const key of rest) {
      expect(tracker.press(key)).toBe(false)
    }
    expect(tracker.press('a')).toBe(true)
  })

  it('resets after a trigger so an extra a returns false', () => {
    const tracker = createKonamiTracker()
    for (const key of KONAMI.slice(0, -1)) {
      tracker.press(key)
    }
    expect(tracker.press('a')).toBe(true)
    expect(tracker.press('a')).toBe(false)
  })

  it('clears progress on reset', () => {
    const tracker = createKonamiTracker()
    for (const key of KONAMI.slice(0, 5)) {
      tracker.press(key)
    }
    tracker.reset()

    for (const key of KONAMI.slice(0, -1)) {
      expect(tracker.press(key)).toBe(false)
    }
    expect(tracker.press('a')).toBe(true)
  })
})
