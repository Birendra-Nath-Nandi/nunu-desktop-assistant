import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { NunuDb } from './db/database'
import { openDatabase } from './db/database'
import type { CryptoProvider, SecretStore } from './services/secret-store'
import { createSecretStore } from './services/secret-store'
import type { SettingsStore } from './services/settings-store'
import { createSettingsStore } from './services/settings-store'
import type { ReminderScheduler } from './services/scheduler'
import { createScheduler } from './services/scheduler'
import type { CommandServiceDeps } from './services/command-service'
import { createCommandService } from './services/command-service'
import { clearAuditLog } from './services/audit-repo'
import { deleteAllConversations } from './services/conversations-repo'
import type { CommandResult } from '@shared/commands'
import type { ReminderRecord } from './services/reminders-repo'

export interface AppContext {
  db: NunuDb
  settings: SettingsStore
  secrets: SecretStore
  scheduler: ReminderScheduler
  commandService: { execute(raw: string): Promise<CommandResult> }
  dispose(): void
  resetAll(): void
}

export interface AppContextHooks {
  emitReminderFired(reminder: ReminderRecord): void
}

export interface SystemDeps {
  readClipboard: () => string | Promise<string>
  writeClipboard: (text: string) => void
  launchApp: (app: string) => { ok: true } | { ok: false; error: string }
  openExternal: (url: string) => Promise<void>
  appVersion: string
}

export function createAppContext(
  dataDir: string,
  hooks: AppContextHooks,
  crypto: CryptoProvider,
  system: SystemDeps,
): AppContext {
  mkdirSync(dataDir, { recursive: true })

  const db = openDatabase(join(dataDir, 'nunu.db'))
  const settings = createSettingsStore(join(dataDir, 'settings.json'))
  const secrets = createSecretStore(join(dataDir, 'secrets.json'), crypto)

  const scheduler = createScheduler({
    db,
    onFire: (reminder) => hooks.emitReminderFired(reminder),
  })
  scheduler.start()

  const commandDeps: CommandServiceDeps = {
    db,
    scheduler,
    getSettings: () => settings.get(),
    readClipboard: system.readClipboard,
    writeClipboard: system.writeClipboard,
    launchApp: system.launchApp,
    openExternal: system.openExternal,
    appVersion: system.appVersion,
  }
  const commandService = createCommandService(commandDeps)

  let disposed = false

  function dispose(): void {
    if (disposed) return
    disposed = true
    scheduler.stop()
    db.close()
  }

  function resetAll(): void {
    scheduler.cancelAll()
    deleteAllConversations(db)
    db.exec('DELETE FROM items')
    db.exec('DELETE FROM reminders')
    clearAuditLog(db)
    settings.reset()
    secrets.clearApiKey()
    scheduler.start()
  }

  return {
    db,
    settings,
    secrets,
    scheduler,
    commandService,
    dispose,
    resetAll,
  }
}
