import { describe, expect, it } from 'vitest'
import { createMiscCommands, type MiscCommandDeps } from '../src/main/services/commands/misc'
import { DEFAULT_SETTINGS } from '../src/shared/settings'
import type { Settings } from '../src/shared/settings'
import type { CommandResult } from '../src/shared/commands'

function deps(overrides: Partial<MiscCommandDeps> = {}): MiscCommandDeps {
  return {
    readClipboard: () => '',
    writeClipboard: () => {},
    launchApp: () => ({ ok: true }),
    openExternal: async () => {},
    getSettings: () => DEFAULT_SETTINGS,
    appVersion: '0.1.0',
    ...overrides,
  }
}

async function run(result: CommandResult | Promise<CommandResult>): Promise<CommandResult> {
  return result
}

describe('misc slash commands', () => {
  it('reads and trims clipboard text with a length cap', async () => {
    const handlers = createMiscCommands(deps({ readClipboard: () => '  hello  ' }))
    expect(await run(handlers['/clip']?.('') as CommandResult)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Clipboard:\nhello',
    })

    const long = createMiscCommands(deps({ readClipboard: () => 'x'.repeat(3000) }))
    const result = await run(long['/clip']?.('') as CommandResult)
    expect(result).toEqual({ ok: true, kind: 'text', text: `Clipboard:\n${'x'.repeat(2000)}` })
  })

  it('reports an empty clipboard', async () => {
    const handlers = createMiscCommands(deps({ readClipboard: () => '   ' }))
    expect(await run(handlers['/clip']?.('') as CommandResult)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Clipboard is empty. Even it had nothing to say.',
    })
  })

  it('writes text to the clipboard with length validation', async () => {
    const written: string[] = []
    const handlers = createMiscCommands(deps({ writeClipboard: (text) => written.push(text) }))

    expect(await run(handlers['/copy']?.('hello') as CommandResult)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Copied 5 characters to clipboard.',
    })
    expect(written).toEqual(['hello'])

    expect(await run(handlers['/copy']?.('   ') as CommandResult)).toEqual({
      ok: false,
      error: 'Usage: /copy <text>',
    })
    expect(await run(handlers['/copy']?.('x'.repeat(10_001)) as CommandResult)).toEqual({
      ok: false,
      error: 'Usage: /copy <text>',
    })
    expect(written).toEqual(['hello'])
  })

  it('opens allowlisted apps and reports unknown or launcher errors', async () => {
    const launched: string[] = []
    const handlers = createMiscCommands(
      deps({
        launchApp: (app) => {
          launched.push(app)
          return app === 'paint' ? { ok: false, error: 'paint missing' } : { ok: true }
        },
      }),
    )

    expect(await run(handlers['/open']?.('notepad') as CommandResult)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Launched notepad.',
    })
    expect(await run(handlers['/open']?.('paint') as CommandResult)).toEqual({
      ok: false,
      error: 'paint missing',
    })
    expect(await run(handlers['/open']?.('cmd') as CommandResult)).toEqual({
      ok: false,
      error: 'Unknown app. Allowed: notepad, calculator, explorer, paint.',
    })
    expect(launched).toEqual(['notepad', 'paint'])
  })

  it('opens the encoded search URL and handles empty or failing external opens', async () => {
    const opened: string[] = []
    const handlers = createMiscCommands(
      deps({ openExternal: async (url) => void opened.push(url) }),
    )

    expect(await run(handlers['/search']?.('hello world') as Promise<CommandResult>)).toEqual({
      ok: true,
      kind: 'text',
      text: 'Searching the web for "hello world".',
    })
    expect(opened).toEqual(['https://duckduckgo.com/?q=hello%20world'])

    expect(await run(handlers['/search']?.('  ') as CommandResult)).toEqual({
      ok: false,
      error: 'Usage: /search <query>',
    })

    const failing = createMiscCommands(
      deps({ openExternal: async () => Promise.reject(new Error('no browser')) }),
    )
    expect(await run(failing['/search']?.('x') as Promise<CommandResult>)).toEqual({
      ok: false,
      error: 'no browser',
    })
  })

  it('formats status with AI and theme lines', async () => {
    const offline = createMiscCommands(deps())
    const offlineText = (await run(offline['/status']?.('') as CommandResult)) as {
      ok: true
      kind: 'text'
      text: string
    }
    expect(offlineText.text).toContain('Nunu v0.1.0\nOS: ')
    expect(offlineText.text).toContain('\nAI: offline\nTheme: arc')

    const configured: Settings = {
      ...DEFAULT_SETTINGS,
      theme: 'synthwave',
      provider: { ...DEFAULT_SETTINGS.provider, baseUrl: 'https://api.example.com', model: 'nunu-1' },
    }
    const online = createMiscCommands(deps({ getSettings: () => configured }))
    const onlineText = (await run(online['/status']?.('') as CommandResult)) as {
      ok: true
      kind: 'text'
      text: string
    }
    expect(onlineText.text).toContain('\nAI: configured (nunu-1)\nTheme: synthwave')
  })
})
