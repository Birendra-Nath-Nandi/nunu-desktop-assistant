import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSettingsStore } from '../src/main/services/settings-store'
import { DEFAULT_SETTINGS } from '@shared/settings'

const tempDirs: string[] = []

function tempFile(name = 'settings.json'): string {
  const dir = mkdtempSync(join(tmpdir(), 'nunu-settings-store-'))
  tempDirs.push(dir)
  return join(dir, name)
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('createSettingsStore', () => {
  it('returns defaults and creates parent directories on first write', () => {
    const filePath = tempFile('nested/settings.json')
    const store = createSettingsStore(filePath)

    expect(store.get()).toEqual(DEFAULT_SETTINGS)
    expect(existsSync(filePath)).toBe(false)

    const updated = store.update({ onboardingComplete: true })
    expect(updated.onboardingComplete).toBe(true)
    expect(existsSync(filePath)).toBe(true)
    expect(JSON.parse(readFileSync(filePath, 'utf8'))).toMatchObject({
      onboardingComplete: true,
    })
  })

  it('persists updates for a second store instance', () => {
    const filePath = tempFile()
    const first = createSettingsStore(filePath)
    first.update({
      appearance: { fx: 'subtle' },
      provider: { baseUrl: 'https://api.example.com/v1', model: 'llama3.2' },
    })

    const second = createSettingsStore(filePath)
    expect(second.get().appearance.fx).toBe('subtle')
    expect(second.get().provider).toEqual({
      baseUrl: 'https://api.example.com/v1',
      model: 'llama3.2',
      temperature: 0.6,
      maxTokens: 1024,
    })
  })

  it('mutates a draft and persists the validated result', () => {
    const filePath = tempFile()
    const store = createSettingsStore(filePath)

    const updated = store.mutate((draft) => {
      draft.stats.notesCreated = 3
      draft.unlockedThemes.push('ultron')
    })

    expect(updated.stats.notesCreated).toBe(3)
    expect(updated.unlockedThemes).toContain('ultron')
    expect(createSettingsStore(filePath).get().stats.notesCreated).toBe(3)
  })

  it('leaves the file unchanged when an update is invalid', () => {
    const filePath = tempFile()
    const store = createSettingsStore(filePath)
    store.update({ onboardingComplete: true })
    const before = readFileSync(filePath, 'utf8')

    expect(() => store.update({ sound: { volume: 2 } })).toThrow()
    expect(readFileSync(filePath, 'utf8')).toBe(before)
    expect(store.get().sound.volume).toBe(0.5)
  })

  it('recovers from corrupt JSON and renames the bad file', () => {
    const filePath = tempFile()
    const corruptPath = join(filePath, '..', 'settings.corrupt.json')
    writeFileSync(filePath, '{not json', 'utf8')

    const store = createSettingsStore(filePath)

    expect(store.get()).toEqual(DEFAULT_SETTINGS)
    expect(existsSync(corruptPath)).toBe(true)
    expect(readFileSync(corruptPath, 'utf8')).toBe('{not json')
  })

  it('recovers from a schema-invalid file and resets to defaults', () => {
    const filePath = tempFile()
    writeFileSync(filePath, JSON.stringify({ ...DEFAULT_SETTINGS, version: 99 }), 'utf8')
    const store = createSettingsStore(filePath)
    expect(store.get()).toEqual(DEFAULT_SETTINGS)

    const reset = store.reset()
    expect(reset).toEqual(DEFAULT_SETTINGS)
    expect(createSettingsStore(filePath).get()).toEqual(DEFAULT_SETTINGS)
  })
})
