import { spawn } from 'node:child_process'

export type AllowedApp = 'notepad' | 'calculator' | 'explorer' | 'paint'

export type SpawnFn = (
  command: string,
  args: string[],
  options: { detached: boolean; stdio: 'ignore'; shell: boolean },
) => { unref(): void }

export const ALLOWED_APPS: readonly AllowedApp[] = ['notepad', 'calculator', 'explorer', 'paint']

const WINDOWS_DIR = process.env.WINDIR ?? 'C:\\Windows'

const APP_PATHS: Readonly<Record<AllowedApp, string>> = {
  notepad: `${WINDOWS_DIR}\\System32\\notepad.exe`,
  calculator: `${WINDOWS_DIR}\\System32\\calc.exe`,
  explorer: `${WINDOWS_DIR}\\explorer.exe`,
  paint: `${WINDOWS_DIR}\\System32\\mspaint.exe`,
}

export function resolveAppPath(app: AllowedApp): string {
  return APP_PATHS[app]
}

export function launchApp(
  app: string,
  spawnFn: SpawnFn = spawn,
): { ok: true } | { ok: false; error: string } {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Launching desktop apps is only supported on Windows.' }
  }

  if (!ALLOWED_APPS.includes(app as AllowedApp)) {
    return { ok: false, error: 'Unknown app. Allowed: notepad, calculator, explorer, paint.' }
  }

  try {
    spawnFn(resolveAppPath(app as AllowedApp), [], {
      detached: true,
      stdio: 'ignore',
      shell: false,
    }).unref()
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to launch app.',
    }
  }
}
