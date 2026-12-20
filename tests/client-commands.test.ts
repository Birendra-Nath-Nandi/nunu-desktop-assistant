import { describe, expect, it, vi } from 'vitest'
import { executeClientCommand, type ClientCommandContext } from '../src/renderer/src/lib/client-commands'
import { parseCommandInput } from '../src/shared/command-input'
import { DEFAULT_SETTINGS, type Settings, type SettingsUpdate } from '../src/shared/settings'

function context(overrides: Partial<ClientCommandContext> = {}): ClientCommandContext & {
  updates: SettingsUpdate[]
  toasts: Array<{ title: string; message?: string; tone?: string }>
  cleared: number
  newChats: number
  focuses: number[]
  shortcuts: number
} {
  let settings: Settings = structuredClone(DEFAULT_SETTINGS)
  const updates: SettingsUpdate[] = []
  const toasts: Array<{ title: string; message?: string; tone?: string }> = []
  const record = { cleared: 0, newChats: 0, focuses: [] as number[], shortcuts: 0 }

  return {
    get updates() {
      return updates
    },
    get toasts() {
      return toasts
    },
    get cleared() {
      return record.cleared
    },
    get newChats() {
      return record.newChats
    },
    get focuses() {
      return record.focuses
    },
    get shortcuts() {
      return record.shortcuts
    },
    getSettings: () => structuredClone(settings),
    updateSettings: async (update) => {
      updates.push(update)
      settings = {
        ...settings,
        onboardingComplete: update.onboardingComplete ?? settings.onboardingComplete,
        theme: update.theme ?? settings.theme,
        appearance: { ...settings.appearance, ...update.appearance },
        sound: { ...settings.sound, ...update.sound },
        voice: { ...settings.voice, ...update.voice },
        provider: { ...settings.provider, ...update.provider },
        transcription: { ...settings.transcription, ...update.transcription },
      }
    },
    clearChat: () => {
      record.cleared += 1
    },
    newChat: () => {
      record.newChats += 1
    },
    startFocus: (minutes) => {
      record.focuses.push(minutes)
    },
    openShortcuts: () => {
      record.shortcuts += 1
    },
    toast: (input) => {
      toasts.push(input)
    },
    ...overrides,
  }
}

function parsed(raw: string) {
  const result = parseCommandInput(raw)
  if (!result) throw new Error(`not a command: ${raw}`)
  return result
}

async function run(raw: string, ctx: ClientCommandContext) {
  return executeClientCommand(parsed(raw), ctx)
}

describe('client slash commands', () => {
  it('lists visible commands in /help and hides /ultron until unlocked', async () => {
    const result = await run('/help', context())
    expect(result).toMatchObject({ ok: true, kind: 'list', title: 'Commands' })
    if (!result.ok || result.kind !== 'list') throw new Error('expected list')
    const text = result.items.map((item) => item.text)
    expect(text).toContain('/help')
    expect(text).toContain('/theme <arc|synthwave|ghost|ultron|overdrive>')
    expect(text.some((item) => item.startsWith('/ultron'))).toBe(false)
    expect(result.items[0]?.meta).toBeTruthy()
  })

  it('shows /ultron in /help after it is unlocked', async () => {
    const ctx = context({
      getSettings: () => ({ ...DEFAULT_SETTINGS, unlockedThemes: [...DEFAULT_SETTINGS.unlockedThemes, 'ultron'] }),
    })
    const result = await run('/help', ctx)
    if (!result.ok || result.kind !== 'list') throw new Error('expected list')
    expect(result.items.some((item) => item.text.startsWith('/ultron'))).toBe(true)
  })

  it('clears and starts a new chat', async () => {
    const ctx = context()
    expect(await run('/clear', ctx)).toEqual({ ok: true, kind: 'text', text: 'Screen cleared. The mistakes were never real.' })
    expect(ctx.cleared).toBe(1)
    expect(await run('/new', ctx)).toEqual({ ok: true, kind: 'text', text: 'New conversation ready. Fresh page, same patterns.' })
    expect(ctx.newChats).toBe(1)
  })

  it('sets an unlocked theme', async () => {
    const ctx = context()
    expect(await run('/theme synthwave', ctx)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Theme set to Synthwave.',
    })
    expect(ctx.updates).toEqual([{ theme: 'synthwave' }])
  })

  it('rejects locked and unknown themes', async () => {
    const ctx = context()
    expect(await run('/theme ultron', ctx)).toEqual({
      ok: false,
      error: 'Theme is locked. Unlock it first.',
    })
    expect(await run('/theme nope', ctx)).toEqual({
      ok: false,
      error: 'Unknown theme. Options: arc, synthwave, ghost.',
    })
    expect(ctx.updates).toEqual([])
  })

  it('toggles /ultron only when unlocked, with an exit toast', async () => {
    const locked = await run('/ultron', context())
    expect(locked).toEqual({ ok: false, error: 'Signal not found.' })

    const ctx = context({
      getSettings: () => ({
        ...DEFAULT_SETTINGS,
        theme: 'arc',
        unlockedThemes: [...DEFAULT_SETTINGS.unlockedThemes, 'ultron'],
      }),
    })
    expect(await run('/ultron', ctx)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Ultron Protocol engaged.',
    })
    expect(ctx.toasts).toEqual([])
  })

  it('disengages /ultron back to arc and shows the exit toast', async () => {
    const ctx = context({
      getSettings: () => ({
        ...DEFAULT_SETTINGS,
        theme: 'ultron',
        unlockedThemes: [...DEFAULT_SETTINGS.unlockedThemes, 'ultron'],
      }),
    })
    expect(await run('/ultron', ctx)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Ultron Protocol disengaged.',
    })
    expect(ctx.updates).toEqual([{ theme: 'arc' }])
    expect(ctx.toasts).toEqual([
      { title: 'Protocol suspended.', message: 'Try to form an original thought while I am gone.', tone: 'info' },
    ])
  })

  it('sets fx, sound, and tts with validation', async () => {
    const ctx = context()
    expect(await run('/fx subtle', ctx)).toMatchObject({ ok: true, text: 'FX set to subtle.' })
    expect(await run('/fx loud', ctx)).toEqual({ ok: false, error: 'Usage: /fx <full|subtle|off>' })

    expect(await run('/sound off', ctx)).toMatchObject({ ok: true, text: 'Sound off.' })
    expect(await run('/sound maybe', ctx)).toEqual({ ok: false, error: 'Usage: /sound <on|off>' })

    expect(await run('/tts on', ctx)).toMatchObject({ ok: true, text: 'Voice replies on.' })
    expect(await run('/tts maybe', ctx)).toEqual({ ok: false, error: 'Usage: /tts <on|off>' })

    expect(ctx.updates).toEqual([
      { appearance: { fx: 'subtle' } },
      { sound: { enabled: false } },
      { voice: { ttsEnabled: true } },
    ])
  })

  it('starts focus with default and bounded minutes', async () => {
    const ctx = context()
    expect(await run('/focus', ctx)).toMatchObject({ ok: true, text: 'Focus session started for 25 minutes. We both know how this usually goes.' })
    expect(await run('/focus 1', ctx)).toMatchObject({ ok: true, text: 'Focus session started for 1 minutes. We both know how this usually goes.' })
    expect(await run('/focus 120', ctx)).toMatchObject({ ok: true, text: 'Focus session started for 120 minutes. We both know how this usually goes.' })
    expect(await run('/focus 0', ctx)).toEqual({ ok: false, error: 'Usage: /focus [1-120]' })
    expect(await run('/focus 121', ctx)).toEqual({ ok: false, error: 'Usage: /focus [1-120]' })
    expect(ctx.focuses).toEqual([25, 1, 120])
  })

  it('opens shortcuts', async () => {
    const ctx = context()
    expect(await run('/shortcuts', ctx)).toEqual({ ok: true, kind: 'text', text: 'Shortcuts opened. Menus remain an option.' })
    expect(ctx.shortcuts).toBe(1)
  })

  it('returns a friendly error for unknown commands', async () => {
    expect(await run('/nope', context())).toEqual({
      ok: false,
      error: 'Unknown command. Type /help for the list. It is shorter than guessing.',
    })
  })

  it('converts settings update failures to a friendly error', async () => {
    const ctx = context({
      updateSettings: async () => {
        throw new Error('disk full')
      },
    })
    expect(await run('/theme arc', ctx)).toEqual({ ok: false, error: 'Settings update failed. Try again; Nunu will pretend not to judge.' })
  })

  it('does not show the exit toast when the update fails', async () => {
    const ctx = context({
      getSettings: () => ({
        ...DEFAULT_SETTINGS,
        theme: 'ultron',
        unlockedThemes: [...DEFAULT_SETTINGS.unlockedThemes, 'ultron'],
      }),
      updateSettings: vi.fn(async () => {
        throw new Error('nope')
      }),
    })
    expect(await run('/ultron', ctx)).toEqual({ ok: false, error: 'Settings update failed. Try again; Nunu will pretend not to judge.' })
    expect(ctx.toasts).toEqual([])
  })
})
