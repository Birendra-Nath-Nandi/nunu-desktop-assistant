import type { ThemeUnlockResult } from '@shared/chat'
import type { Achievements } from './achievements-service'
import type { SettingsStore } from './settings-store'

export function unlockTheme({
  store,
  achievements,
  theme,
}: {
  store: SettingsStore
  achievements: Achievements
  theme: 'ultron' | 'overdrive'
}): ThemeUnlockResult {
  if (theme !== 'ultron' && theme !== 'overdrive') {
    throw new Error('Unknown theme.')
  }

  store.mutate((draft) => {
    if (!draft.unlockedThemes.includes(theme)) draft.unlockedThemes.push(theme)
    draft.theme = theme
  })

  const res = achievements.unlock(theme)
  return { settings: store.get(), unlockedNow: res.unlockedNow }
}
