import { describe, expect, it } from 'vitest'
import {
  ALLOWED_APPS,
  launchApp,
  resolveAppPath,
  type AllowedApp,
  type SpawnFn,
} from '../src/main/services/app-launcher'

interface SpawnCall {
  command: string
  args: string[]
  options: { detached: boolean; stdio: 'ignore'; shell: boolean }
}

function fakeSpawn(calls: SpawnCall[], unrefCalls: { count: number }): SpawnFn {
  return (command, args, options) => {
    calls.push({ command, args, options })
    return {
      unref: () => {
        unrefCalls.count += 1
      },
    }
  }
}

const isWindows = process.platform === 'win32'
const windowsDir = process.env.WINDIR ?? 'C:\\Windows'

describe('app launcher', () => {
  it('defines the exact allowlist', () => {
    expect(ALLOWED_APPS).toEqual(['notepad', 'calculator', 'explorer', 'paint'])
  })

  it('resolves the contract executable paths', () => {
    expect(resolveAppPath('notepad')).toBe(`${windowsDir}\\System32\\notepad.exe`)
    expect(resolveAppPath('calculator')).toBe(`${windowsDir}\\System32\\calc.exe`)
    expect(resolveAppPath('explorer')).toBe(`${windowsDir}\\explorer.exe`)
    expect(resolveAppPath('paint')).toBe(`${windowsDir}\\System32\\mspaint.exe`)
  })

  it.skipIf(!isWindows)('spawns each allowed app detached without a shell and unrefs', () => {
    const calls: SpawnCall[] = []
    const unrefCalls = { count: 0 }
    const spawnFn = fakeSpawn(calls, unrefCalls)

    for (const app of ALLOWED_APPS) {
      expect(launchApp(app, spawnFn)).toEqual({ ok: true })
    }

    expect(calls).toEqual(
      ALLOWED_APPS.map((app: AllowedApp) => ({
        command: resolveAppPath(app),
        args: [],
        options: { detached: true, stdio: 'ignore', shell: false },
      })),
    )
    expect(unrefCalls.count).toBe(4)
  })

  it.skipIf(!isWindows)('rejects unknown apps without spawning', () => {
    const calls: SpawnCall[] = []
    const unrefCalls = { count: 0 }

    expect(launchApp('cmd', fakeSpawn(calls, unrefCalls))).toEqual({
      ok: false,
      error: 'Unknown app. Allowed: notepad, calculator, explorer, paint.',
    })
    expect(calls).toEqual([])
  })

  it.skipIf(isWindows)('reports unsupported platforms', () => {
    const calls: SpawnCall[] = []
    const unrefCalls = { count: 0 }

    expect(launchApp('notepad', fakeSpawn(calls, unrefCalls))).toEqual({
      ok: false,
      error: expect.stringContaining('Windows') as unknown as string,
    })
    expect(calls).toEqual([])
  })

  it.skipIf(!isWindows)('reports spawn errors as a failure result', () => {
    const spawnFn: SpawnFn = () => {
      throw new Error('spawn failed')
    }

    expect(launchApp('notepad', spawnFn)).toEqual({ ok: false, error: 'spawn failed' })
  })
})
