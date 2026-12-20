import { ipcMain, clipboard } from 'electron'
import { IPC } from '@shared/api'
import type { AchievementId } from '@shared/achievements'
import type { AppContext } from '../app-context'
import type { SettingsUpdate } from '@shared/settings'
import type { ProviderTestResult } from '@shared/chat'
import { parseCommandInput } from '@shared/command-input'
import { testProviderConnection } from '../brain/provider'
import type { Achievements } from '../services/achievements-service'
import { unlockTheme } from '../services/theme-unlock'
import { isObject } from '../util/guards'

export interface RegisterCoreIpcDeps {
  context: AppContext
  achievements: Achievements
}

export function registerCoreIpc({ context, achievements }: RegisterCoreIpcDeps): void {
  ipcMain.handle(IPC.SETTINGS_GET, () => context.settings.get())

  ipcMain.handle(IPC.SETTINGS_UPDATE, (_event, update: unknown) => {
    if (!isObject(update)) {
      throw new Error('Invalid settings update.')
    }
    const updated = context.settings.update(update as SettingsUpdate)
    if (update.onboardingComplete === true) {
      achievements.unlock('first-light')
    }
    return updated
  })

  ipcMain.handle(IPC.SETTINGS_SET_API_KEY, (_event, apiKey: unknown) => {
    if (typeof apiKey !== 'string') {
      throw new Error('API key must be a string')
    }
    if (apiKey.length > 4096) {
      throw new Error('API key must be at most 4096 characters')
    }
    return context.secrets.setApiKey(apiKey.trim())
  })

  ipcMain.handle(IPC.SETTINGS_HAS_API_KEY, () => context.secrets.hasApiKey())

  ipcMain.handle(IPC.SETTINGS_TEST_PROVIDER, async (): Promise<ProviderTestResult> => {
    try {
      return await testProviderConnection({
        settings: context.settings.get(),
        apiKey: context.secrets.getApiKey(),
      })
    } catch {
      return { ok: false, error: 'Provider test failed. Please try again.' }
    }
  })

  ipcMain.handle(IPC.COMMAND_EXECUTE, async (_event, raw: unknown) => {
    if (typeof raw !== 'string') {
      throw new Error('Command must be a string')
    }
    if (raw.length > 5000) {
      throw new Error('Command must be at most 5000 characters')
    }
    const result = await context.commandService.execute(raw)
    if (result.ok) {
      achievements.unlock('first-command')
      achievements.bumpStat('commandsRun')
      const parsed = parseCommandInput(raw)
      if (parsed?.name === '/note') {
        achievements.unlock('first-note')
        achievements.bumpStat('notesCreated')
      }
    }
    return result
  })

  ipcMain.handle(IPC.ACHIEVEMENTS_LIST, () => achievements.list())

  ipcMain.handle(IPC.ACHIEVEMENTS_UNLOCK, (_event, id: unknown) => {
    if (typeof id !== 'string') {
      return { unlocked: false, unlockedNow: false }
    }
    const res = achievements.unlock(id as AchievementId)
    if (res.unlockedNow && id === 'first-focus') {
      achievements.bumpStat('focusCompleted')
    }
    return res
  })

  ipcMain.handle(IPC.THEMES_UNLOCK, (_event, theme: unknown) => {
    if (theme !== 'ultron' && theme !== 'overdrive') {
      throw new Error('Unknown theme.')
    }
    return unlockTheme({ store: context.settings, achievements, theme })
  })

  ipcMain.handle(IPC.SYSTEM_READ_CLIPBOARD, async () => clipboard.readText())

  ipcMain.handle(IPC.SYSTEM_COPY_TEXT, async (_event, text: unknown) => {
    if (typeof text !== 'string') {
      throw new Error('Text must be a string')
    }
    if (text.length > 10000) {
      throw new Error('Text must be at most 10000 characters')
    }
    await clipboard.writeText(text)
  })
}
