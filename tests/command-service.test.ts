import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createCommandService, type CommandServiceDeps } from '../src/main/services/command-service'
import { createScheduler } from '../src/main/services/scheduler'
import { DEFAULT_SETTINGS } from '../src/shared/settings'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

function deps(overrides: Partial<CommandServiceDeps> = {}): CommandServiceDeps {
  return {
    db,
    scheduler: createScheduler({
      db,
      setTimeoutFn: () => 'handle',
      clearTimeoutFn: () => {},
      onFire: () => {},
    }),
    getSettings: () => DEFAULT_SETTINGS,
    readClipboard: () => 'clip text',
    writeClipboard: () => {},
    launchApp: () => ({ ok: true }),
    openExternal: async () => {},
    appVersion: '0.1.0',
    ...overrides,
  }
}

describe('command service', () => {
  it('dispatches a successful command from each module', async () => {
    const service = createCommandService(deps())

    expect(await service.execute('/note hello')).toMatchObject({
      ok: true,
      kind: 'text',
      text: expect.stringContaining('Note saved'),
    })
    expect(await service.execute('/remember a fact')).toMatchObject({
      ok: true,
      kind: 'text',
      text: expect.stringContaining('Remembered'),
    })
    expect(await service.execute('/timer 5m tea')).toMatchObject({
      ok: true,
      kind: 'text',
      text: expect.stringContaining('Timer set for 5m'),
    })
    expect(await service.execute('/clip')).toMatchObject({
      ok: true,
      kind: 'text',
      text: 'Clipboard:\nclip text',
    })
  })

  it('rejects unknown, plain, and client-scope input', async () => {
    const service = createCommandService(deps())
    const error = 'Unknown command. Type /help for the list. It is shorter than guessing.'

    expect(await service.execute('hello')).toEqual({ ok: false, error })
    expect(await service.execute('/nope')).toEqual({ ok: false, error })
    expect(await service.execute('/help')).toEqual({ ok: false, error })
    expect(await service.execute('/theme arc')).toEqual({ ok: false, error })
  })

  it('passes empty args through to handlers', async () => {
    const service = createCommandService(deps())
    expect(await service.execute('/note')).toEqual({
      ok: false,
      error: 'Usage: /note <text> (1–2000 characters)',
    })
  })

  it('converts an injected throwing dependency to the generic error', async () => {
    const service = createCommandService(
      deps({
        readClipboard: () => {
          throw new Error('secret clipboard contents')
        },
      }),
    )

    expect(await service.execute('/clip')).toEqual({
      ok: false,
      error: 'Command failed. Please try again. Nunu is choosing not to dwell on it.',
    })
  })
})
