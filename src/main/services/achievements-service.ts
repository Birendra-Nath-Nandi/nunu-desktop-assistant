import { ACHIEVEMENT_IDS, type AchievementId } from '@shared/achievements'
import type { Settings } from '@shared/settings'

export interface AchievementStore {
  get(): Settings
  mutate(fn: (draft: Settings) => void): Settings
}

export type Achievements = ReturnType<typeof createAchievements>

type StatKey = 'notesCreated' | 'commandsRun' | 'chatsSent' | 'focusCompleted'

export function createAchievements(
  store: AchievementStore,
  emit: (id: AchievementId) => void,
) {
  function unlock(id: AchievementId): { unlocked: boolean; unlockedNow: boolean } {
    if (!ACHIEVEMENT_IDS.includes(id)) {
      return { unlocked: false, unlockedNow: false }
    }
    if (store.get().achievements.includes(id)) {
      return { unlocked: true, unlockedNow: false }
    }

    store.mutate((draft) => {
      if (!draft.achievements.includes(id)) draft.achievements.push(id)
    })
    emit(id)
    return { unlocked: true, unlockedNow: true }
  }

  function bumpStat(key: StatKey, by = 1): Settings['stats'] {
    const delta = Number.isFinite(by) ? Math.max(0, Math.floor(by)) : 0
    const updated = store.mutate((draft) => {
      draft.stats[key] = draft.stats[key] + delta
    })
    const stats = { ...updated.stats }
    if (key === 'notesCreated' && updated.stats.notesCreated >= 5) {
      unlock('archivist')
    }
    return stats
  }

  function list(): AchievementId[] {
    return [...store.get().achievements]
  }

  return { unlock, bumpStat, list }
}
