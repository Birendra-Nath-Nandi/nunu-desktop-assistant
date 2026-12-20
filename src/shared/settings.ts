import { z } from 'zod'
import type { AchievementId } from './achievements'
import { DEFAULT_UNLOCKED_THEMES, type FxLevel, type ThemeId } from './theme'

export const SETTINGS_VERSION = 1

export interface Settings {
  version: 1
  onboardingComplete: boolean
  theme: ThemeId
  unlockedThemes: ThemeId[]
  appearance: {
    fx: FxLevel
    reducedMotion: boolean
  }
  sound: {
    enabled: boolean
    volume: number
  }
  voice: {
    ttsEnabled: boolean
    ttsRate: number
  }
  provider: {
    baseUrl: string
    model: string
    temperature: number
    maxTokens: number
  }
  transcription: {
    enabled: boolean
    baseUrl: string
    model: string
  }
  achievements: AchievementId[]
  stats: {
    notesCreated: number
    commandsRun: number
    chatsSent: number
    focusCompleted: number
  }
}

export interface SettingsUpdate {
  onboardingComplete?: boolean
  theme?: ThemeId
  appearance?: Partial<Settings['appearance']>
  sound?: Partial<Settings['sound']>
  voice?: Partial<Settings['voice']>
  provider?: Partial<Settings['provider']>
  transcription?: Partial<Settings['transcription']>
}

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  onboardingComplete: false,
  theme: 'arc',
  unlockedThemes: [...DEFAULT_UNLOCKED_THEMES],
  appearance: { fx: 'full', reducedMotion: false },
  sound: { enabled: true, volume: 0.5 },
  voice: { ttsEnabled: false, ttsRate: 0 },
  provider: { baseUrl: '', model: '', temperature: 0.6, maxTokens: 1024 },
  transcription: { enabled: false, baseUrl: '', model: '' },
  achievements: [],
  stats: { notesCreated: 0, commandsRun: 0, chatsSent: 0, focusCompleted: 0 },
}

const themeSchema = z.enum(['arc', 'synthwave', 'ghost', 'ultron', 'overdrive'])
const fxSchema = z.enum(['full', 'subtle', 'off'])
const achievementSchema = z.enum([
  'first-light',
  'first-word',
  'first-command',
  'first-note',
  'first-focus',
  'ultron',
  'overdrive',
  'archivist',
])

const urlSchema = z
  .string()
  .trim()
  .refine((value) => {
    if (value === '') return true
    try {
      const url = new URL(value)
      return url.protocol === 'http:' || url.protocol === 'https:'
    } catch {
      return false
    }
  }, 'Must be empty or a valid http(s) URL')

const nonNegativeInt = z.number().int().min(0)

export const SettingsSchema = z.object({
  version: z.literal(SETTINGS_VERSION),
  onboardingComplete: z.boolean(),
  theme: themeSchema,
  unlockedThemes: z.array(themeSchema),
  appearance: z.object({
    fx: fxSchema,
    reducedMotion: z.boolean(),
  }),
  sound: z.object({
    enabled: z.boolean(),
    volume: z.number().min(0).max(1),
  }),
  voice: z.object({
    ttsEnabled: z.boolean(),
    ttsRate: z.number().min(-2).max(2),
  }),
  provider: z.object({
    baseUrl: urlSchema,
    model: z.string(),
    temperature: z.number().min(0).max(2),
    maxTokens: z.number().int().min(64).max(8192),
  }),
  transcription: z.object({
    enabled: z.boolean(),
    baseUrl: urlSchema,
    model: z.string(),
  }),
  achievements: z.array(achievementSchema),
  stats: z.object({
    notesCreated: nonNegativeInt,
    commandsRun: nonNegativeInt,
    chatsSent: nonNegativeInt,
    focusCompleted: nonNegativeInt,
  }),
})

export function isProviderConfigured(settings: Settings): boolean {
  return settings.provider.baseUrl.trim().length > 0 && settings.provider.model.trim().length > 0
}

function mergeSection<T extends object>(current: T, patch: Partial<T> | undefined): T {
  return { ...current, ...(patch ?? {}) }
}

export function mergeSettings(current: Settings, update: SettingsUpdate): Settings {
  if (update.theme !== undefined && !current.unlockedThemes.includes(update.theme)) {
    throw new Error('Theme is locked')
  }

  const merged: Settings = {
    ...current,
    onboardingComplete: update.onboardingComplete ?? current.onboardingComplete,
    theme: update.theme ?? current.theme,
    unlockedThemes: [...current.unlockedThemes],
    appearance: mergeSection(current.appearance, update.appearance),
    sound: mergeSection(current.sound, update.sound),
    voice: mergeSection(current.voice, update.voice),
    provider: mergeSection(current.provider, update.provider),
    transcription: mergeSection(current.transcription, update.transcription),
    achievements: [...current.achievements],
    stats: { ...current.stats },
  }

  return SettingsSchema.parse(merged)
}
