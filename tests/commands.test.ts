import { describe, expect, it } from 'vitest'
import { CLIENT_COMMANDS, COMMANDS } from '../src/shared/commands'

describe('command catalog', () => {
  it('defines all 27 commands with unique names', () => {
    expect(COMMANDS).toHaveLength(27)
    const names = COMMANDS.map((command) => command.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names.every((name) => name.startsWith('/'))).toBe(true)
  })

  it('marks only /ultron as hidden', () => {
    expect(COMMANDS.filter((command) => command.hidden).map((command) => command.name)).toEqual([
      '/ultron',
    ])
  })

  it('lists client commands in catalog order', () => {
    expect(CLIENT_COMMANDS).toEqual(
      COMMANDS.filter((command) => command.scope === 'client').map((command) => command.name),
    )
    expect(CLIENT_COMMANDS).toEqual([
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
    ])
  })

  it('provides non-empty usage and description for every command', () => {
    for (const command of COMMANDS) {
      expect(command.usage.trim().length).toBeGreaterThan(0)
      expect(command.description.trim().length).toBeGreaterThan(0)
    }
  })

  it('includes the required 17 main commands and /timers', () => {
    const mainNames = COMMANDS.filter((command) => command.scope === 'main').map(
      (command) => command.name,
    )
    expect(mainNames).toHaveLength(17)
    expect(mainNames).toEqual([
      '/note',
      '/notes',
      '/todo',
      '/todos',
      '/remember',
      '/memories',
      '/forget',
      '/timer',
      '/timers',
      '/cancel',
      '/remind',
      '/reminders',
      '/clip',
      '/copy',
      '/open',
      '/search',
      '/status',
    ])
  })
})
