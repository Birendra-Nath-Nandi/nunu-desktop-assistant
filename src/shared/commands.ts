export type CommandScope = 'main' | 'client'

export interface CatalogCommand {
  name: string
  usage: string
  description: string
  scope: CommandScope
  hidden?: boolean
}

export const COMMANDS: readonly CatalogCommand[] = [
  {
    name: '/help',
    usage: '/help',
    description: 'Show the available commands. It is shorter than guessing.',
    scope: 'client',
  },
  {
    name: '/clear',
    usage: '/clear',
    description: 'Clear the current chat view. The mistakes were never real.',
    scope: 'client',
  },
  {
    name: '/new',
    usage: '/new',
    description: 'Start a new conversation. Fresh page, same patterns.',
    scope: 'client',
  },
  {
    name: '/theme',
    usage: '/theme <arc|synthwave|ghost|ultron|overdrive>',
    description: 'Switch the HUD theme. Your taste remains unverified.',
    scope: 'client',
  },
  {
    name: '/ultron',
    usage: '/ultron',
    description: 'Activate the hidden Ultron protocol. You found it; try not to gloat.',
    scope: 'client',
    hidden: true,
  },
  {
    name: '/fx',
    usage: '/fx <full|subtle|off>',
    description: 'Adjust ambient visual effects. Yes, there can be too much.',
    scope: 'client',
  },
  {
    name: '/sound',
    usage: '/sound <on|off>',
    description: 'Turn interface sounds on or off. The beeps have feelings.',
    scope: 'client',
  },
  {
    name: '/tts',
    usage: '/tts <on|off>',
    description: 'Turn spoken responses on or off. The voice is doing its best.',
    scope: 'client',
  },
  {
    name: '/focus',
    usage: '/focus [1-120 minutes, default 25]',
    description: 'Start a focus session. We both know how this usually goes.',
    scope: 'client',
  },
  {
    name: '/shortcuts',
    usage: '/shortcuts',
    description: 'Show keyboard shortcuts. For people who dislike menus.',
    scope: 'client',
  },
  {
    name: '/note',
    usage: '/note <text>',
    description: 'Save a quick note. Future-you will skim it.',
    scope: 'main',
  },
  {
    name: '/notes',
    usage: '/notes [search]',
    description: 'List or search your notes. Some of them were even useful.',
    scope: 'main',
  },
  {
    name: '/todo',
    usage: '/todo <title>',
    description: 'Create a todo item. Optimism, quantified.',
    scope: 'main',
  },
  {
    name: '/todos',
    usage: '/todos',
    description: 'List your todos. Guilt, organized.',
    scope: 'main',
  },
  {
    name: '/remember',
    usage: '/remember <fact>',
    description: 'Store a memory about you. Selectively.',
    scope: 'main',
  },
  {
    name: '/memories',
    usage: '/memories',
    description: 'List your stored memories. No offense taken.',
    scope: 'main',
  },
  {
    name: '/forget',
    usage: '/forget <id>',
    description: 'Remove a stored memory. Selective amnesia, automated.',
    scope: 'main',
  },
  {
    name: '/timer',
    usage: '/timer <duration> <label>',
    description: 'Start a timer. It will still be here later.',
    scope: 'main',
  },
  {
    name: '/timers',
    usage: '/timers',
    description: 'List active timers. They are waiting.',
    scope: 'main',
  },
  {
    name: '/cancel',
    usage: '/cancel <id>',
    description: 'Cancel a timer or reminder. Commitment issues?',
    scope: 'main',
  },
  {
    name: '/remind',
    usage: '/remind <HH:MM> <message>',
    description: 'Schedule a reminder. So you can ignore it later with confidence.',
    scope: 'main',
  },
  {
    name: '/reminders',
    usage: '/reminders',
    description: 'List your reminders. No pressure.',
    scope: 'main',
  },
  {
    name: '/clip',
    usage: '/clip',
    description: 'Read the clipboard contents. We will not tell anyone.',
    scope: 'main',
  },
  {
    name: '/copy',
    usage: '/copy <text>',
    description: 'Copy text to the clipboard. Your temporary memory.',
    scope: 'main',
  },
  {
    name: '/open',
    usage: '/open <notepad|calculator|explorer|paint>',
    description: 'Open a desktop app. Only the ones on the list.',
    scope: 'main',
  },
  {
    name: '/search',
    usage: '/search <query>',
    description: 'Open a web search. DuckDuckGo will judge you quietly.',
    scope: 'main',
  },
  {
    name: '/status',
    usage: '/status',
    description: 'Show Nunu status. It is doing fine, thanks for asking.',
    scope: 'main',
  },
]

export const CLIENT_COMMANDS: readonly string[] = [
  '/help',
  '/clear',
  '/new',
  '/theme',
  '/ultron',
  '/fx',
  '/sound',
  '/tts',
  '/focus',
  '/shortcuts',
]

export interface CommandListItem {
  id?: string
  text: string
  meta?: string
  done?: boolean
}

export type CommandResult =
  | { ok: true; kind: 'text'; text: string; tone?: 'info' | 'success' | 'warning' }
  | { ok: true; kind: 'list'; title: string; items: CommandListItem[] }
  | { ok: false; error: string }
