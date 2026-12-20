import { COMMANDS, type CommandResult } from '@shared/commands'
import type { ParsedCommandInput } from '@shared/command-input'
import type { Settings, SettingsUpdate } from '@shared/settings'
import { THEMES, THEME_IDS, type FxLevel, type ThemeId } from '@shared/theme'

export interface ClientCommandContext {
  getSettings(): Settings
  updateSettings(update: SettingsUpdate): Promise<void>
  clearChat(): void
  newChat(): void
  startFocus(minutes: number): void
  openShortcuts(): void
  toast(input: { title: string; message?: string; tone?: 'info' | 'success' | 'error' }): void
}

const UNKNOWN_COMMAND = 'Unknown command. Type /help for the list. It is shorter than guessing.'
const SETTINGS_FAILED = 'Settings update failed. Try again; Nunu will pretend not to judge.'

function text(value: string): CommandResult {
  return { ok: true, kind: 'text', text: value }
}

function fail(error: string): CommandResult {
  return { ok: false, error }
}

async function update(
  ctx: ClientCommandContext,
  patch: SettingsUpdate,
  success: CommandResult,
): Promise<CommandResult> {
  try {
    await ctx.updateSettings(patch)
    return success
  } catch {
    return fail(SETTINGS_FAILED)
  }
}

function themeLabel(id: ThemeId): string {
  return THEMES.find((theme) => theme.id === id)?.label ?? id
}

function help(ctx: ClientCommandContext): CommandResult {
  const settings = ctx.getSettings()
  const items = COMMANDS.filter(
    (command) => !command.hidden || settings.unlockedThemes.includes('ultron'),
  ).map((command) => ({ text: command.usage, meta: command.description }))
  return { ok: true, kind: 'list', title: 'Commands', items }
}

export async function executeClientCommand(
  parsed: ParsedCommandInput,
  ctx: ClientCommandContext,
): Promise<CommandResult> {
  const settings = ctx.getSettings()
  const args = parsed.args.trim()

  switch (parsed.name) {
    case '/help':
      return help(ctx)

    case '/clear':
      ctx.clearChat()
      return text('Screen cleared. The mistakes were never real.')

    case '/new':
      ctx.newChat()
      return text('New conversation ready. Fresh page, same patterns.')

    case '/theme': {
      const id = args as ThemeId
      if (!THEME_IDS.includes(id)) {
        return fail(`Unknown theme. Options: ${settings.unlockedThemes.join(', ')}.`)
      }
      if (!settings.unlockedThemes.includes(id)) {
        return fail('Theme is locked. Unlock it first.')
      }
      return update(ctx, { theme: id }, text(`Theme set to ${themeLabel(id)}.`))
    }

    case '/ultron': {
      if (!settings.unlockedThemes.includes('ultron')) {
        return fail('Signal not found.')
      }
      const engaging = settings.theme !== 'ultron'
      const result = await update(
        ctx,
        { theme: engaging ? 'ultron' : 'arc' },
        text(engaging ? 'Ultron Protocol engaged.' : 'Ultron Protocol disengaged.'),
      )
      if (!engaging && result.ok) {
        ctx.toast({ title: 'Protocol suspended.', message: 'Try to form an original thought while I am gone.', tone: 'info' })
      }
      return result
    }

    case '/fx': {
      if (args !== 'full' && args !== 'subtle' && args !== 'off') {
        return fail('Usage: /fx <full|subtle|off>')
      }
      return update(
        ctx,
        { appearance: { fx: args as FxLevel } },
        text(`FX set to ${args}.`),
      )
    }

    case '/sound': {
      if (args !== 'on' && args !== 'off') return fail('Usage: /sound <on|off>')
      const enabled = args === 'on'
      return update(ctx, { sound: { enabled } }, text(enabled ? 'Sound on.' : 'Sound off.'))
    }

    case '/tts': {
      if (args !== 'on' && args !== 'off') return fail('Usage: /tts <on|off>')
      const enabled = args === 'on'
      return update(
        ctx,
        { voice: { ttsEnabled: enabled } },
        text(enabled ? 'Voice replies on.' : 'Voice replies off.'),
      )
    }

    case '/focus': {
      const minutes = args.length === 0 ? 25 : Number(args)
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) {
        return fail('Usage: /focus [1-120]')
      }
      ctx.startFocus(minutes)
      return text(`Focus session started for ${minutes} minutes. We both know how this usually goes.`)
    }

    case '/shortcuts':
      ctx.openShortcuts()
      return text('Shortcuts opened. Menus remain an option.')

    default:
      return fail(UNKNOWN_COMMAND)
  }
}
