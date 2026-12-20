import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  SettingsSchema,
  isProviderConfigured,
  mergeSettings,
  type Settings,
} from '@shared/settings'

describe('settings contracts', () => {
  it('validates the default settings', () => {
    expect(SettingsSchema.parse(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.version).toBe(1)
    expect(DEFAULT_SETTINGS.theme).toBe('arc')
    expect(DEFAULT_SETTINGS.provider).toEqual({
      baseUrl: '',
      model: '',
      temperature: 0.6,
      maxTokens: 1024,
    })
  })

  it('detects provider configuration only when both values are present', () => {
    expect(isProviderConfigured(DEFAULT_SETTINGS)).toBe(false)
    expect(
      isProviderConfigured({
        ...DEFAULT_SETTINGS,
        provider: { ...DEFAULT_SETTINGS.provider, baseUrl: '  http://localhost:11434/v1 ' },
      }),
    ).toBe(false)
    expect(
      isProviderConfigured({
        ...DEFAULT_SETTINGS,
        provider: { ...DEFAULT_SETTINGS.provider, model: ' llama3.2 ' },
      }),
    ).toBe(false)
    expect(
      isProviderConfigured({
        ...DEFAULT_SETTINGS,
        provider: {
          ...DEFAULT_SETTINGS.provider,
          baseUrl: 'http://localhost:11434/v1',
          model: 'llama3.2',
        },
      }),
    ).toBe(true)
  })

  it('deep-merges partial nested updates and preserves siblings', () => {
    const current = structuredClone(DEFAULT_SETTINGS)
    const next = mergeSettings(current, {
      sound: { volume: 0.25 },
      provider: { model: 'llama3.2' },
    })

    expect(next.sound).toEqual({ enabled: true, volume: 0.25 })
    expect(next.provider).toEqual({
      baseUrl: '',
      model: 'llama3.2',
      temperature: 0.6,
      maxTokens: 1024,
    })
    expect(next.appearance).toEqual(current.appearance)
    expect(next.transcription).toEqual(current.transcription)
    expect(next.stats).toEqual(current.stats)
    expect(current.sound.volume).toBe(0.5)
    expect(current.provider.model).toBe('')
  })

  it('rejects out-of-range values and invalid URLs', () => {
    const invalidSettings: Settings[] = [
      { ...DEFAULT_SETTINGS, sound: { enabled: true, volume: 1.1 } },
      { ...DEFAULT_SETTINGS, sound: { enabled: true, volume: -0.1 } },
      { ...DEFAULT_SETTINGS, provider: { ...DEFAULT_SETTINGS.provider, temperature: 2.1 } },
      { ...DEFAULT_SETTINGS, provider: { ...DEFAULT_SETTINGS.provider, maxTokens: 63 } },
      { ...DEFAULT_SETTINGS, provider: { ...DEFAULT_SETTINGS.provider, maxTokens: 8193 } },
      { ...DEFAULT_SETTINGS, voice: { ttsEnabled: true, ttsRate: 3 } },
      {
        ...DEFAULT_SETTINGS,
        provider: { ...DEFAULT_SETTINGS.provider, baseUrl: 'ftp://example.com' },
      },
      {
        ...DEFAULT_SETTINGS,
        transcription: { ...DEFAULT_SETTINGS.transcription, baseUrl: 'not a url' },
      },
      { ...DEFAULT_SETTINGS, stats: { ...DEFAULT_SETTINGS.stats, notesCreated: -1 } },
      { ...DEFAULT_SETTINGS, stats: { ...DEFAULT_SETTINGS.stats, commandsRun: 1.5 } },
    ]

    for (const invalid of invalidSettings) {
      expect(() => SettingsSchema.parse(invalid)).toThrow()
    }
  })

  it('accepts empty URLs and validates http/https URLs', () => {
    expect(
      SettingsSchema.parse({
        ...DEFAULT_SETTINGS,
        provider: { ...DEFAULT_SETTINGS.provider, baseUrl: 'https://api.example.com/v1' },
        transcription: { ...DEFAULT_SETTINGS.transcription, baseUrl: 'http://localhost:8000/v1' },
      }).provider.baseUrl,
    ).toBe('https://api.example.com/v1')
  })

  it('throws for a locked theme and accepts an unlocked theme', () => {
    const current: Settings = structuredClone(DEFAULT_SETTINGS)
    expect(() => mergeSettings(current, { theme: 'ultron' })).toThrow('Theme is locked')

    const unlockedBlob = {
      ...current,
      unlockedThemes: [...current.unlockedThemes, 'ultron'] as Settings['unlockedThemes'],
    }
    const next = mergeSettings(unlockedBlob, { theme: 'ultron' })
    expect(next.theme).toBe('ultron')
    expect(unlockedBlob.theme).toBe('arc')
    expect(current.theme).toBe('arc')
  })

  it('never mutates either input when merging', () => {
    const current: Settings = structuredClone(DEFAULT_SETTINGS)
    const update = {
      onboardingComplete: true,
      appearance: { fx: 'subtle' as const },
      provider: { baseUrl: 'https://api.example.com/v1', maxTokens: 2048 },
    }
    const currentSnapshot = structuredClone(current)
    const updateSnapshot = structuredClone(update)

    const next = mergeSettings(current, update)

    expect(current).toEqual(currentSnapshot)
    expect(update).toEqual(updateSnapshot)
    expect(next).not.toBe(current)
    expect(next.appearance).not.toBe(current.appearance)
    expect(next.provider).not.toBe(current.provider)
  })
})
