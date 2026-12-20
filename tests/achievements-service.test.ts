import { describe, expect, it } from 'vitest'
import type { AchievementId } from '@shared/achievements'
import { DEFAULT_SETTINGS, type Settings } from '@shared/settings'
import {
  createAchievements,
  type AchievementStore,
} from '../src/main/services/achievements-service'

function createFakeStore(initial?: Partial<Settings>) {
  let current: Settings = { ...structuredClone(DEFAULT_SETTINGS), ...initial }
  let writes = 0

  const store: AchievementStore = {
    get: () => structuredClone(current),
    mutate: (fn) => {
      const draft = structuredClone(current)
      fn(draft)
      current = draft
      writes += 1
      return structuredClone(current)
    },
  }

  return {
    store,
    saved: () => structuredClone(current),
    writes: () => writes,
  }
}

describe('createAchievements', () => {
  it('unlocks a new achievement, persists it, and emits it once', () => {
    const fake = createFakeStore()
    const emitted: AchievementId[] = []
    const achievements = createAchievements(fake.store, (id) => emitted.push(id))

    expect(achievements.unlock('first-note')).toEqual({ unlocked: true, unlockedNow: true })
    expect(fake.saved().achievements).toEqual(['first-note'])
    expect(fake.writes()).toBe(1)
    expect(emitted).toEqual(['first-note'])
  })

  it('repeats an existing unlock without writing or emitting again', () => {
    const fake = createFakeStore({ achievements: ['first-note'] })
    const emitted: AchievementId[] = []
    const achievements = createAchievements(fake.store, (id) => emitted.push(id))

    expect(achievements.unlock('first-note')).toEqual({ unlocked: true, unlockedNow: false })
    expect(fake.writes()).toBe(0)
    expect(emitted).toEqual([])
  })

  it('returns both false for an invalid achievement id without touching the store', () => {
    const fake = createFakeStore()
    const emitted: AchievementId[] = []
    const achievements = createAchievements(fake.store, (id) => emitted.push(id))

    expect(achievements.unlock('not-an-achievement' as AchievementId)).toEqual({
      unlocked: false,
      unlockedNow: false,
    })
    expect(fake.saved()).toEqual(DEFAULT_SETTINGS)
    expect(fake.writes()).toBe(0)
    expect(emitted).toEqual([])
  })

  it('bumps each stat key, accumulates values, and returns a copy of stats', () => {
    const fake = createFakeStore()
    const achievements = createAchievements(fake.store, () => undefined)

    expect(achievements.bumpStat('commandsRun', 2)).toEqual({
      notesCreated: 0,
      commandsRun: 2,
      chatsSent: 0,
      focusCompleted: 0,
    })
    expect(achievements.bumpStat('commandsRun', 3)).toEqual({
      notesCreated: 0,
      commandsRun: 5,
      chatsSent: 0,
      focusCompleted: 0,
    })
    expect(achievements.bumpStat('chatsSent')).toEqual({
      notesCreated: 0,
      commandsRun: 5,
      chatsSent: 1,
      focusCompleted: 0,
    })
    expect(achievements.bumpStat('focusCompleted')).toEqual({
      notesCreated: 0,
      commandsRun: 5,
      chatsSent: 1,
      focusCompleted: 1,
    })
    const stats = achievements.bumpStat('notesCreated', 2)
    expect(stats).toEqual({
      notesCreated: 2,
      commandsRun: 5,
      chatsSent: 1,
      focusCompleted: 1,
    })
    stats.notesCreated = 99
    expect(fake.saved().stats.notesCreated).toBe(2)
  })

  it('unlocks archivist on the fifth notesCreated bump exactly once', () => {
    const fake = createFakeStore()
    const emitted: AchievementId[] = []
    const achievements = createAchievements(fake.store, (id) => emitted.push(id))

    for (let index = 0; index < 4; index += 1) {
      achievements.bumpStat('notesCreated')
    }
    expect(emitted).toEqual([])
    expect(achievements.list()).toEqual([])

    expect(achievements.bumpStat('notesCreated').notesCreated).toBe(5)
    expect(emitted).toEqual(['archivist'])
    expect(achievements.list()).toEqual(['archivist'])

    expect(achievements.bumpStat('notesCreated').notesCreated).toBe(6)
    expect(emitted).toEqual(['archivist'])
  })

  it('lists current ids without exposing the stored array', () => {
    const fake = createFakeStore({ achievements: ['first-light'] })
    const achievements = createAchievements(fake.store, () => undefined)

    const list = achievements.list()
    expect(list).toEqual(['first-light'])
    list.push('first-word')
    expect(achievements.list()).toEqual(['first-light'])
    expect(fake.saved().achievements).toEqual(['first-light'])
  })
})
