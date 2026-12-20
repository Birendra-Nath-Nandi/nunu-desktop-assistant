import { spawn } from 'node:child_process'
import type { Settings } from '@shared/settings'
import { buildTtsArgs, clampTtsRate } from './tts-script'

export interface TtsChild {
  stdin: {
    end(chunk: string): void
    on(event: 'error', listener: () => void): void
  } | null
  on(event: 'error' | 'exit' | 'close', listener: (...args: unknown[]) => void): void
  kill(): boolean
}

export interface TtsSpawnOptions {
  stdio: ['pipe', 'ignore', 'ignore']
  windowsHide: true
  shell: false
  env: NodeJS.ProcessEnv
}

export function effectiveTtsRate(settings: Pick<Settings, 'voice' | 'theme'>): number {
  return clampTtsRate(settings.voice.ttsRate + (settings.theme === 'ultron' ? -1 : 0))
}

function defaultSpawnFn(command: string, args: string[], options: TtsSpawnOptions): TtsChild {
  return spawn(command, args, options) as unknown as TtsChild
}

export function createTtsService(
  deps: {
    spawnFn?: (command: string, args: string[], options: TtsSpawnOptions) => TtsChild
    platform?: NodeJS.Platform
  } = {},
): { speak(text: string, rate: number): void; stop(): void } {
  const spawnFn = deps.spawnFn ?? defaultSpawnFn
  const platform = deps.platform ?? process.platform
  let child: TtsChild | null = null

  function stop(): void {
    const current = child
    child = null
    if (!current) return
    try {
      current.kill()
    } catch {
      // Ignore kill failures.
    }
  }

  function speak(text: string, rate: number): void {
    if (platform !== 'win32') return
    const trimmed = text.trim()
    if (trimmed.length === 0) return
    const truncated = trimmed.slice(0, 2000)

    stop()

    try {
      const options: TtsSpawnOptions = {
        stdio: ['pipe', 'ignore', 'ignore'],
        windowsHide: true,
        shell: false,
        env: { ...process.env, Nunu_TTS_RATE: String(clampTtsRate(rate)) },
      }
      const spawned = spawnFn('powershell.exe', buildTtsArgs(), options)
      child = spawned

      spawned.on('error', () => {})
      if (spawned.stdin) {
        spawned.stdin.on('error', () => {})
      }

      const clearIfCurrent = (): void => {
        if (child === spawned) child = null
      }
      spawned.on('exit', clearIfCurrent)
      spawned.on('close', clearIfCurrent)

      spawned.stdin?.end(truncated)
    } catch {
      child = null
    }
  }

  return { speak, stop }
}
