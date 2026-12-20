import { describe, expect, it } from 'vitest'
import { CORE_STATES, DEFAULT_UNLOCKED_THEMES, FX_LEVELS, THEME_IDS, THEMES } from '@shared/theme'
import { VIEWS } from '@shared/view'

describe('shared theme contracts', () => {
  it('defines exactly five themes in order', () => {
    expect(THEMES).toHaveLength(5)
    expect(THEMES.map((theme) => theme.id)).toEqual([
      'arc',
      'synthwave',
      'ghost',
      'ultron',
      'overdrive',
    ])
    expect(THEME_IDS).toEqual(THEMES.map((theme) => theme.id))
  })

  it('uses unique theme IDs and labels', () => {
    const ids = THEMES.map((theme) => theme.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(THEMES.map((theme) => theme.label)).toEqual([
      'Arc',
      'Synthwave',
      'Ghost',
      'Ultron Protocol',
      'Overdrive',
    ])
  })

  it('unlocks exactly the first three themes by default', () => {
    expect(DEFAULT_UNLOCKED_THEMES).toEqual(['arc', 'synthwave', 'ghost'])
    expect(DEFAULT_UNLOCKED_THEMES).toEqual(THEMES.slice(0, 3).map((theme) => theme.id))
    expect(THEMES.filter((theme) => theme.unlock === 'default').map((theme) => theme.id)).toEqual([
      ...DEFAULT_UNLOCKED_THEMES,
    ])
  })

  it('defines the unlock source for each theme', () => {
    expect(THEMES.map((theme) => theme.unlock)).toEqual([
      'default',
      'default',
      'default',
      'ultron',
      'overdrive',
    ])
  })

  it('defines the FX levels and core states', () => {
    expect(FX_LEVELS).toHaveLength(3)
    expect(FX_LEVELS).toEqual(['full', 'subtle', 'off'])
    expect(CORE_STATES).toHaveLength(5)
    expect(CORE_STATES).toEqual(['idle', 'listening', 'thinking', 'speaking', 'alert'])
  })
})

describe('shared view contracts', () => {
  it('defines exactly seven views in order', () => {
    expect(VIEWS).toHaveLength(7)
    expect(VIEWS.map((view) => view.id)).toEqual([
      'chat',
      'notes',
      'todos',
      'reminders',
      'memory',
      'vault',
      'settings',
    ])
  })

  it('uses unique view IDs with matching labels and titles', () => {
    const ids = VIEWS.map((view) => view.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(VIEWS.map((view) => view.label)).toEqual([
      'Chat',
      'Notes',
      'Todos',
      'Reminders',
      'Memory',
      'Vault',
      'Settings',
    ])
    for (const view of VIEWS) {
      expect(view.title).toBe(view.label)
    }
  })
})
