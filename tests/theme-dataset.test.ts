import { describe, expect, it } from 'vitest'
import { themeDataset } from '../src/renderer/src/lib/theme'
import { DEFAULT_SETTINGS } from '@shared/settings'

describe('themeDataset', () => {
  it('returns settings values with reduced motion off by default', () => {
    expect(themeDataset(DEFAULT_SETTINGS, false)).toEqual({
      theme: 'arc',
      fx: 'full',
      reducedMotion: false,
    })
  })

  it('is true when the setting is enabled', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      appearance: { ...DEFAULT_SETTINGS.appearance, reducedMotion: true },
    }
    expect(themeDataset(settings, false).reducedMotion).toBe(true)
  })

  it('is true when the OS preference is reduced motion', () => {
    expect(themeDataset(DEFAULT_SETTINGS, true).reducedMotion).toBe(true)
  })
})
