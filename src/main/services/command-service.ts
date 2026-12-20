import { COMMANDS, type CommandResult } from '@shared/commands'
import { parseCommandInput } from '@shared/command-input'
import type { Settings } from '@shared/settings'
import type { NunuDb } from '../db/database'
import type { ReminderScheduler } from './scheduler'
import { createItemsCommands } from './commands/items'
import { createMemoryCommands } from './commands/memory'
import { createMiscCommands } from './commands/misc'
import { createReminderCommands } from './commands/reminders'

export interface CommandServiceDeps {
  db: NunuDb
  scheduler: ReminderScheduler
  getSettings: () => Settings
  readClipboard: () => string | Promise<string>
  writeClipboard: (text: string) => void
  launchApp: (app: string) => { ok: true } | { ok: false; error: string }
  openExternal: (url: string) => Promise<void>
  appVersion: string
  now?: () => number
}

const UNKNOWN_COMMAND = 'Unknown command. Type /help for the list. It is shorter than guessing.'
const GENERIC_ERROR = 'Command failed. Please try again. Nunu is choosing not to dwell on it.'

type Handler = (args: string) => CommandResult | Promise<CommandResult>

export function createCommandService(deps: CommandServiceDeps): {
  execute(raw: string): Promise<CommandResult>
} {
  const now = deps.now ?? Date.now
  const handlers: Record<string, Handler> = {
    ...createItemsCommands(deps.db, now),
    ...createMemoryCommands(deps.db, now),
    ...createReminderCommands({ scheduler: deps.scheduler, now }),
    ...createMiscCommands({
      readClipboard: deps.readClipboard,
      writeClipboard: deps.writeClipboard,
      launchApp: deps.launchApp,
      openExternal: deps.openExternal,
      getSettings: deps.getSettings,
      appVersion: deps.appVersion,
      now,
    }),
  }

  const mainCommands = new Set(
    COMMANDS.filter((command) => command.scope === 'main').map((command) => command.name),
  )

  async function execute(raw: string): Promise<CommandResult> {
    const parsed = parseCommandInput(raw.trim())
    if (!parsed || !mainCommands.has(parsed.name)) {
      return { ok: false, error: UNKNOWN_COMMAND }
    }

    const handler = handlers[parsed.name]
    if (!handler) return { ok: false, error: UNKNOWN_COMMAND }

    try {
      return await handler(parsed.args)
    } catch {
      return { ok: false, error: GENERIC_ERROR }
    }
  }

  return { execute }
}
