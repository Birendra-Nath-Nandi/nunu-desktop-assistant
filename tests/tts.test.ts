import { describe, expect, it } from 'vitest'
import { buildTtsArgs, clampTtsRate, TTS_SCRIPT } from '../src/main/voice/tts-script'
import {
  createTtsService,
  effectiveTtsRate,
  type TtsChild,
  type TtsSpawnOptions,
} from '../src/main/voice/tts-service'

function createFakeChild() {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>()
  let stdinText: string | null = null
  let childErrorListeners = 0
  let stdinErrorListeners = 0
  let killCalls = 0

  const child: TtsChild = {
    stdin: {
      end: (chunk: string) => {
        stdinText = chunk
      },
      on: (_event: 'error', _listener: () => void) => {
        stdinErrorListeners += 1
      },
    },
    on: (event, listener) => {
      if (event === 'error') childErrorListeners += 1
      const existing = listeners.get(event) ?? []
      existing.push(listener)
      listeners.set(event, existing)
    },
    kill: () => {
      killCalls += 1
      return true
    },
  }

  return {
    child,
    get stdinText(): string | null {
      return stdinText
    },
    get childErrorListeners(): number {
      return childErrorListeners
    },
    get stdinErrorListeners(): number {
      return stdinErrorListeners
    },
    get killCalls(): number {
      return killCalls
    },
    emit(event: 'error' | 'exit' | 'close'): void {
      for (const listener of listeners.get(event) ?? []) {
        listener()
      }
    },
  }
}

type FakeChild = ReturnType<typeof createFakeChild>

interface SpawnCall {
  command: string
  args: string[]
  options: TtsSpawnOptions
  fake: FakeChild
}

function createSpawnRecorder() {
  const calls: SpawnCall[] = []
  const spawnFn = (command: string, args: string[], options: TtsSpawnOptions): TtsChild => {
    const fake = createFakeChild()
    calls.push({ command, args, options, fake })
    return fake.child
  }
  return { calls, spawnFn }
}

describe('tts script', () => {
  it('loads System.Speech, reads stdin, parses the rate env var, and speaks', () => {
    expect(TTS_SCRIPT).toContain('System.Speech')
    expect(TTS_SCRIPT).toContain('ReadToEnd')
    expect(TTS_SCRIPT).toContain('$env:Nunu_TTS_RATE')
    expect(TTS_SCRIPT).toContain('Speak(')
  })

  it('builds the fixed PowerShell arguments with the constant script last', () => {
    const args = buildTtsArgs()
    expect(args).toEqual([
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      TTS_SCRIPT,
    ])
    expect(args).toHaveLength(6)
    expect(args.at(-1)).toBe(TTS_SCRIPT)
  })

  it('clamps and rounds TTS rates', () => {
    expect(clampTtsRate(-5)).toBe(-2)
    expect(clampTtsRate(-2)).toBe(-2)
    expect(clampTtsRate(0)).toBe(0)
    expect(clampTtsRate(1.6)).toBe(2)
    expect(clampTtsRate(2)).toBe(2)
    expect(clampTtsRate(9)).toBe(2)
    expect(clampTtsRate(Number.NaN)).toBe(0)
    expect(clampTtsRate(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('effectiveTtsRate', () => {
  it('lowers the rate by one in ultron and clamps to -2..2', () => {
    expect(effectiveTtsRate({ voice: { ttsEnabled: true, ttsRate: 1 }, theme: 'arc' })).toBe(1)
    expect(effectiveTtsRate({ voice: { ttsEnabled: true, ttsRate: 0 }, theme: 'ultron' })).toBe(-1)
    expect(effectiveTtsRate({ voice: { ttsEnabled: true, ttsRate: -2 }, theme: 'ultron' })).toBe(-2)
    expect(effectiveTtsRate({ voice: { ttsEnabled: true, ttsRate: 2 }, theme: 'ultron' })).toBe(1)
    expect(effectiveTtsRate({ voice: { ttsEnabled: true, ttsRate: 5 }, theme: 'ghost' })).toBe(2)
  })
})

describe('createTtsService', () => {
  it('spawns powershell with fixed args, stdin text, and clamped rate env', () => {
    const recorder = createSpawnRecorder()
    const service = createTtsService({ spawnFn: recorder.spawnFn, platform: 'win32' })

    service.speak('  Hello sir  ', 1.6)

    expect(recorder.calls).toHaveLength(1)
    const call = recorder.calls[0]
    expect(call?.command).toBe('powershell.exe')
    expect(call?.args).toEqual(buildTtsArgs())
    expect(call?.options.stdio).toEqual(['pipe', 'ignore', 'ignore'])
    expect(call?.options.windowsHide).toBe(true)
    expect(call?.options.shell).toBe(false)
    expect(call?.options.env['Nunu_TTS_RATE']).toBe('2')
    expect(call?.fake.stdinText).toBe('Hello sir')
    expect(call?.fake.childErrorListeners).toBe(1)
    expect(call?.fake.stdinErrorListeners).toBe(1)
  })

  it('kills the previous child on a new speak and kills on stop', () => {
    const recorder = createSpawnRecorder()
    const service = createTtsService({ spawnFn: recorder.spawnFn, platform: 'win32' })

    service.speak('first', 0)
    const first = recorder.calls[0]?.fake
    service.speak('second', 0)
    const second = recorder.calls[1]?.fake

    expect(recorder.calls).toHaveLength(2)
    expect(first?.killCalls).toBe(1)
    expect(second?.killCalls).toBe(0)

    service.stop()
    expect(second?.killCalls).toBe(1)

    service.stop()
    expect(second?.killCalls).toBe(1)
  })

  it('clears the stored child on exit or close when still current', () => {
    const recorder = createSpawnRecorder()
    const service = createTtsService({ spawnFn: recorder.spawnFn, platform: 'win32' })

    service.speak('first', 0)
    const first = recorder.calls[0]?.fake
    first?.emit('exit')
    service.stop()
    expect(first?.killCalls).toBe(0)

    service.speak('second', 0)
    const second = recorder.calls[1]?.fake
    second?.emit('close')
    service.stop()
    expect(second?.killCalls).toBe(0)
  })

  it('truncates text longer than 2000 characters and keeps it out of args', () => {
    const recorder = createSpawnRecorder()
    const service = createTtsService({ spawnFn: recorder.spawnFn, platform: 'win32' })
    const longText = 'a'.repeat(2500)

    service.speak(longText, 0)

    expect(recorder.calls[0]?.fake.stdinText).toBe('a'.repeat(2000))
    expect(recorder.calls[0]?.args).toEqual(buildTtsArgs())
  })

  it('does not spawn on non-Windows platforms or for empty text', () => {
    const recorder = createSpawnRecorder()

    const linux = createTtsService({ spawnFn: recorder.spawnFn, platform: 'linux' })
    linux.speak('hello', 0)
    expect(recorder.calls).toHaveLength(0)

    const windows = createTtsService({ spawnFn: recorder.spawnFn, platform: 'win32' })
    windows.speak('   ', 0)
    expect(recorder.calls).toHaveLength(0)
  })

  it('swallows spawn and write failures and forgets the child', () => {
    const throwingSpawn = (): TtsChild => {
      throw new Error('spawn failed')
    }
    const service = createTtsService({ spawnFn: throwingSpawn, platform: 'win32' })
    expect(() => service.speak('secret text', 0)).not.toThrow()
    expect(() => service.stop()).not.toThrow()

    let killCalls = 0
    const failingWriteChild: TtsChild = {
      stdin: {
        end: () => {
          throw new Error('write failed')
        },
        on: () => {},
      },
      on: () => {},
      kill: () => {
        killCalls += 1
        return true
      },
    }
    const writeFailService = createTtsService({
      spawnFn: () => failingWriteChild,
      platform: 'win32',
    })
    expect(() => writeFailService.speak('secret text', 0)).not.toThrow()
    writeFailService.stop()
    expect(killCalls).toBe(0)
  })
})
