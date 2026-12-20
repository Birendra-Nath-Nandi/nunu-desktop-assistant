import { describe, expect, it } from 'vitest'
import {
  configureSfx,
  playSfx,
  SFX_SEQUENCES,
} from '../src/renderer/src/lib/sfx'

describe('SFX_SEQUENCES', () => {
  it('defines all eight effects with exact pinned note values', () => {
    expect(SFX_SEQUENCES).toEqual({
      boot: [
        { freq: 220, startMs: 0, durationMs: 225, wave: 'sine', gain: 0.12 },
        { freq: 440, startMs: 225, durationMs: 225, wave: 'sine', gain: 0.12 },
      ],
      open: [
        { freq: 660, startMs: 0, durationMs: 80, wave: 'sine', gain: 0.08 },
        { freq: 880, startMs: 80, durationMs: 60, wave: 'sine', gain: 0.08 },
      ],
      send: [{ freq: 520, startMs: 0, durationMs: 60, wave: 'triangle', gain: 0.07 }],
      success: [
        { freq: 660, startMs: 0, durationMs: 70, wave: 'sine', gain: 0.09 },
        { freq: 880, startMs: 70, durationMs: 70, wave: 'sine', gain: 0.09 },
        { freq: 1046, startMs: 140, durationMs: 70, wave: 'sine', gain: 0.09 },
      ],
      error: [{ freq: 180, startMs: 0, durationMs: 160, wave: 'square', gain: 0.06 }],
      unlock: [
        { freq: 523, startMs: 0, durationMs: 80, wave: 'sine', gain: 0.1 },
        { freq: 659, startMs: 80, durationMs: 80, wave: 'sine', gain: 0.1 },
        { freq: 784, startMs: 160, durationMs: 80, wave: 'sine', gain: 0.1 },
        { freq: 1046, startMs: 240, durationMs: 80, wave: 'sine', gain: 0.1 },
      ],
      ultron: [
        { freq: 110, startMs: 0, durationMs: 500, wave: 'sawtooth', gain: 0.08, lowpassHz: 600 },
        { freq: 82, startMs: 500, durationMs: 700, wave: 'sawtooth', gain: 0.08, lowpassHz: 600 },
      ],
      focus: [
        { freq: 784, startMs: 0, durationMs: 160, wave: 'sine', gain: 0.1 },
        { freq: 1046, startMs: 160, durationMs: 160, wave: 'sine', gain: 0.1 },
      ],
    })
  })

  it('has the expected note counts for every id', () => {
    expect(SFX_SEQUENCES.boot).toHaveLength(2)
    expect(SFX_SEQUENCES.open).toHaveLength(2)
    expect(SFX_SEQUENCES.send).toHaveLength(1)
    expect(SFX_SEQUENCES.success).toHaveLength(3)
    expect(SFX_SEQUENCES.error).toHaveLength(1)
    expect(SFX_SEQUENCES.unlock).toHaveLength(4)
    expect(SFX_SEQUENCES.ultron).toHaveLength(2)
    expect(SFX_SEQUENCES.focus).toHaveLength(2)
  })

  it('uses ascending frequencies for success and unlock', () => {
    expect(SFX_SEQUENCES.success.map((note) => note.freq)).toEqual([660, 880, 1046])
    const unlock = SFX_SEQUENCES.unlock.map((note) => note.freq)
    expect(unlock).toEqual([523, 659, 784, 1046])
    expect(unlock).toEqual([...unlock].sort((first, second) => first - second))
  })

  it('applies the 600 Hz low-pass filter to both ultron notes', () => {
    expect(SFX_SEQUENCES.ultron.map((note) => note.lowpassHz)).toEqual([600, 600])
  })
})

describe('sfx engine', () => {
  it('accepts out-of-range volumes without throwing', () => {
    expect(() => configureSfx({ enabled: true, volume: -1 })).not.toThrow()
    expect(() => configureSfx({ enabled: true, volume: 2 })).not.toThrow()
    expect(() => configureSfx({ enabled: true, volume: Number.NaN })).not.toThrow()
    expect(() => configureSfx({ enabled: true, volume: Number.POSITIVE_INFINITY })).not.toThrow()
    configureSfx({ enabled: true, volume: 0.5 })
  })

  it('does not throw when AudioContext is unavailable in Node', () => {
    expect(() => playSfx('boot')).not.toThrow()
  })
})
