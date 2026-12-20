import type { CommandResult } from '@shared/commands'
import type { Settings } from '@shared/settings'
import { isProviderConfigured } from '@shared/settings'
import { ALLOWED_APPS, type AllowedApp } from '../app-launcher'
import { buildSearchUrl } from '../search-url'
import { collectSystemStatus, formatSystemStatus } from '../system-info'

export interface MiscCommandDeps {
  readClipboard: () => string | Promise<string>
  writeClipboard: (text: string) => void
  launchApp: (app: string) => { ok: true } | { ok: false; error: string }
  openExternal: (url: string) => Promise<void>
  getSettings: () => Settings
  appVersion: string
  now?: () => number
}

const MAX_CLIPBOARD_LENGTH = 2000
const MAX_COPY_LENGTH = 10_000
const UNKNOWN_APP = 'Unknown app. Allowed: notepad, calculator, explorer, paint.'

export function createMiscCommands(
  deps: MiscCommandDeps,
): Record<string, (args: string) => CommandResult | Promise<CommandResult>> {
  return {
    '/clip': async () => {
      const text = (await deps.readClipboard()).trim().slice(0, MAX_CLIPBOARD_LENGTH)
      if (text.length === 0) {
        return { ok: true, kind: 'text', text: 'Clipboard is empty. Even it had nothing to say.' }
      }
      return { ok: true, kind: 'text', text: `Clipboard:\n${text}` }
    },

    '/copy': (args) => {
      const text = args.trim()
      if (text.length === 0 || text.length > MAX_COPY_LENGTH) {
        return { ok: false, error: 'Usage: /copy <text>' }
      }

      deps.writeClipboard(text)
      return {
        ok: true,
        kind: 'text',
        text: `Copied ${text.length} characters to clipboard.`,
      }
    },

    '/open': (args) => {
      const app = args.trim()
      if (!ALLOWED_APPS.includes(app as AllowedApp)) {
        return { ok: false, error: UNKNOWN_APP }
      }

      const result = deps.launchApp(app)
      if (!result.ok) return { ok: false, error: result.error }
      return { ok: true, kind: 'text', text: `Launched ${app}.` }
    },

    '/search': async (args) => {
      const query = args.trim()
      if (query.length === 0) return { ok: false, error: 'Usage: /search <query>' }

      try {
        await deps.openExternal(buildSearchUrl(query))
        return { ok: true, kind: 'text', text: `Searching the web for "${query}".` }
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Command failed. Please try again.',
        }
      }
    },

    '/status': () => {
      const settings = deps.getSettings()
      const aiLine = isProviderConfigured(settings)
        ? `AI: configured (${settings.provider.model})`
        : 'AI: offline'
      const status = collectSystemStatus(deps.appVersion)
      return {
        ok: true,
        kind: 'text',
        text: `${formatSystemStatus(status)}\n${aiLine}\nTheme: ${settings.theme}\nMood: cautiously judgmental`,
      }
    },
  }
}
