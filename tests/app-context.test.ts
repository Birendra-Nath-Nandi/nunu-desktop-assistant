import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createReminder } from '../src/main/services/reminders-repo'
import { createAppContext, type AppContextHooks, type SystemDeps } from '../src/main/app-context'
import type { CryptoProvider } from '../src/main/services/secret-store'

const tempDirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'nunu-app-context-'))
  tempDirs.push(dir)
  return dir
}

function fakeCrypto(): CryptoProvider {
  return {
    isAvailable: () => true,
    encrypt: (plain: string) => Buffer.from(plain, 'utf8'),
    decrypt: (cipher: Buffer) => cipher.toString('utf8'),
  }
}

function fakeHooks(): AppContextHooks & { reminderFired: unknown[] } {
  const reminderFired: unknown[] = []
  return {
    reminderFired,
    emitReminderFired: (reminder) => reminderFired.push(reminder),
  }
}

function fakeSystem(appVersion = '0.1.0'): SystemDeps {
  return {
    readClipboard: () => 'clip',
    writeClipboard: vi.fn(),
    launchApp: () => ({ ok: true }),
    openExternal: vi.fn(async () => {}),
    appVersion,
  }
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('app context', () => {
  it('creates data files and wires services', () => {
    const dir = tempDir()
    const hooks = fakeHooks()
    const ctx = createAppContext(dir, hooks, fakeCrypto(), fakeSystem())

    expect(existsSync(join(dir, 'nunu.db'))).toBe(true)
    expect(existsSync(join(dir, 'settings.json'))).toBe(false)
    expect(existsSync(join(dir, 'secrets.json'))).toBe(false)

    ctx.settings.update({ onboardingComplete: true })
    expect(existsSync(join(dir, 'settings.json'))).toBe(true)

    ctx.secrets.setApiKey('secret-key')
    expect(existsSync(join(dir, 'secrets.json'))).toBe(true)

    ctx.dispose()
  })

  it('executes commands through the context', async () => {
    const dir = tempDir()
    const ctx = createAppContext(dir, fakeHooks(), fakeCrypto(), fakeSystem())

    const result = await ctx.commandService.execute('/note hello')
    expect(result).toMatchObject({ ok: true, kind: 'text', text: expect.stringContaining('Note saved') })

    const unknown = await ctx.commandService.execute('/nope')
    expect(unknown).toEqual({ ok: false, error: 'Unknown command. Type /help for the list. It is shorter than guessing.' })

    ctx.dispose()
  })

  it('fires the reminder hook when a reminder is due', () => {
    const dir = tempDir()
    const hooks = fakeHooks()
    const ctx = createAppContext(dir, hooks, fakeCrypto(), fakeSystem())

    createReminder(ctx.db, { kind: 'timer', message: 'tea', dueAt: Date.now() - 1 }, Date.now())
    ctx.scheduler.start()

    expect(hooks.reminderFired).toHaveLength(1)
    expect((hooks.reminderFired[0] as { message: string }).message).toBe('tea')

    ctx.dispose()
  })

  it('dispose is idempotent', () => {
    const dir = tempDir()
    const ctx = createAppContext(dir, fakeHooks(), fakeCrypto(), fakeSystem())
    ctx.dispose()
    expect(() => ctx.dispose()).not.toThrow()
  })

  it('resetAll wipes db, settings, and key', () => {
    const dir = tempDir()
    const hooks = fakeHooks()
    const ctx = createAppContext(dir, hooks, fakeCrypto(), fakeSystem())

    ctx.settings.update({ onboardingComplete: true })
    ctx.secrets.setApiKey('secret-key')
    ctx.scheduler.schedule('timer', 'tea', Date.now() + 100000)

    const beforeCount = (ctx.db.prepare('SELECT COUNT(*) AS c FROM reminders').get() as { c: number }).c
    expect(beforeCount).toBe(1)

    ctx.resetAll()

    const afterCount = (ctx.db.prepare('SELECT COUNT(*) AS c FROM reminders').get() as { c: number }).c
    expect(afterCount).toBe(0)
    expect(ctx.settings.get().onboardingComplete).toBe(false)
    expect(ctx.secrets.hasApiKey()).toBe(false)

    // scheduler restarted and empty
    expect(ctx.scheduler.list()).toHaveLength(0)

    ctx.dispose()
  })
})
