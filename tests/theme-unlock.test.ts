import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AchievementId } from '@shared/achievements'
import { createAchievements } from '../src/main/services/achievements-service'
import { createSettingsStore } from '../src/main/services/settings-store'
import { unlockTheme } from '../src/main/services/theme-unlock'

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'nunu-theme-unlock-'))
})

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

function setup() {
  const filePath = join(tempDir, 'settings.json')
  const store = createSettingsStore(filePath)
  const emitted: AchievementId[] = []
  const achievements = createAchievements(store, (id) => emitted.push(id))
  return { filePath, store, emitted, achievements }
}

describe('unlockTheme', () => {
  it('unlocks ultron the first time, sets the theme, emits once, and persists', () => {
    const { filePath, store, emitted, achievements } = setup()

    const result = unlockTheme({ store, achievements, theme: 'ultron' })

    expect(result.unlockedNow).toBe(true)
    expect(result.settings.theme).toBe('ultron')
    expect(result.settings.unlockedThemes).toContain('ultron')
    expect(result.settings.achievements).toContain('ultron')
    expect(emitted).toEqual(['ultron'])

    const reloaded = createSettingsStore(filePath).get()
    expect(reloaded.theme).toBe('ultron')
    expect(reloaded.unlockedThemes).toContain('ultron')
    expect(reloaded.achievements).toContain('ultron')
  })

  it('returns unlockedNow false on repeat without emitting again, but still sets the theme', () => {
    const { store, emitted, achievements } = setup()

    unlockTheme({ store, achievements, theme: 'ultron' })
    store.update({ theme: 'arc' })

    const result = unlockTheme({ store, achievements, theme: 'ultron' })

    expect(result.unlockedNow).toBe(false)
    expect(result.settings.theme).toBe('ultron')
    expect(result.settings.unlockedThemes.filter((id) => id === 'ultron')).toHaveLength(1)
    expect(emitted).toEqual(['ultron'])
  })

  it('behaves the same for overdrive', () => {
    const { store, emitted, achievements } = setup()

    const first = unlockTheme({ store, achievements, theme: 'overdrive' })
    expect(first.unlockedNow).toBe(true)
    expect(first.settings.theme).toBe('overdrive')
    expect(first.settings.unlockedThemes).toContain('overdrive')
    expect(emitted).toEqual(['overdrive'])

    store.update({ theme: 'arc' })
    const second = unlockTheme({ store, achievements, theme: 'overdrive' })
    expect(second.unlockedNow).toBe(false)
    expect(second.settings.theme).toBe('overdrive')
    expect(second.settings.unlockedThemes.filter((id) => id === 'overdrive')).toHaveLength(1)
    expect(emitted).toEqual(['overdrive'])
  })

  it('rejects invalid themes without changing settings or emitting', () => {
    const { store, emitted, achievements } = setup()
    const before = store.get()

    expect(() =>
      unlockTheme({
        store,
        achievements,
        theme: 'arc' as 'ultron' | 'overdrive',
      }),
    ).toThrow('Unknown theme.')

    expect(store.get()).toEqual(before)
    expect(emitted).toEqual([])
  })

  it('does not share or mutate previously returned arrays unexpectedly', () => {
    const { store, achievements } = setup()
    const initial = store.get()

    const result = unlockTheme({ store, achievements, theme: 'ultron' })

    expect(initial.unlockedThemes).not.toContain('ultron')
    result.settings.unlockedThemes.push('overdrive')
    expect(store.get().unlockedThemes).not.toContain('overdrive')
    expect(store.get().unlockedThemes).toContain('ultron')
  })
})
