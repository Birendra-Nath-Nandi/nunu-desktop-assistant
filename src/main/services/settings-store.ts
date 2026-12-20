import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DEFAULT_SETTINGS, SettingsSchema, mergeSettings } from '@shared/settings'
import type { Settings, SettingsUpdate } from '@shared/settings'

function cloneDefaults(): Settings {
  return structuredClone(DEFAULT_SETTINGS)
}

function corruptPathFor(filePath: string): string {
  return join(dirname(filePath), 'settings.corrupt.json')
}

export function createSettingsStore(filePath: string) {
  function persist(settings: Settings): void {
    mkdirSync(dirname(filePath), { recursive: true })
    const tmpPath = `${filePath}.tmp`
    writeFileSync(tmpPath, JSON.stringify(settings, null, 2))
    renameSync(tmpPath, filePath)
  }

  function load(): Settings {
    let raw: string
    try {
      raw = readFileSync(filePath, 'utf8')
    } catch {
      return cloneDefaults()
    }

    try {
      const parsed: unknown = JSON.parse(raw)
      const result = SettingsSchema.safeParse(parsed)
      if (result.success) return result.data
    } catch {
      // Fall through to corrupt-file recovery for invalid JSON.
    }

    try {
      renameSync(filePath, corruptPathFor(filePath))
    } catch {
      // Keep the store usable even if the bad file cannot be moved.
    }
    return cloneDefaults()
  }

  let current = load()

  function get(): Settings {
    return structuredClone(current)
  }

  function update(patch: SettingsUpdate): Settings {
    const next = mergeSettings(current, patch)
    persist(next)
    current = next
    return get()
  }

  function mutate(fn: (draft: Settings) => void): Settings {
    const draft = structuredClone(current)
    fn(draft)
    const next = SettingsSchema.parse(draft)
    persist(next)
    current = next
    return get()
  }

  function reset(): Settings {
    const next = cloneDefaults()
    persist(next)
    current = next
    return get()
  }

  return { get, update, mutate, reset }
}

export type SettingsStore = ReturnType<typeof createSettingsStore>
