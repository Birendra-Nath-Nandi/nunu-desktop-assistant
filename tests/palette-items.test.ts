import { describe, expect, it } from 'vitest'
import {
  buildPaletteItems,
  filterPaletteItems,
  moveSelection,
  type PaletteItem,
} from '../src/renderer/src/lib/palette-items'
import { COMMANDS } from '../src/shared/commands'
import { VIEWS } from '../src/shared/view'

const DEFAULT_THEMES = ['arc', 'synthwave', 'ghost'] as const

function items(overrides: { unlockedThemes?: ('arc' | 'synthwave' | 'ghost' | 'ultron' | 'overdrive')[] } = {}) {
  return buildPaletteItems({ unlockedThemes: [...(overrides.unlockedThemes ?? DEFAULT_THEMES)] })
}

describe('palette item builder', () => {
  it('includes all 7 views, 3 actions, and 26 visible commands by default', () => {
    const result = items()
    expect(result.filter((item) => item.category === 'Navigate')).toHaveLength(VIEWS.length)
    expect(result.filter((item) => item.category === 'Actions')).toHaveLength(3)
    expect(result.filter((item) => item.category === 'Commands')).toHaveLength(26)
    expect(result).toHaveLength(7 + 3 + 26)
  })

  it('hides /ultron until it is unlocked', () => {
    const locked = items()
    expect(locked.some((item) => item.command === '/ultron')).toBe(false)

    const unlocked = items({ unlockedThemes: ['arc', 'synthwave', 'ghost', 'ultron'] })
    expect(unlocked.some((item) => item.command === '/ultron')).toBe(true)
    expect(unlocked.filter((item) => item.category === 'Commands')).toHaveLength(27)
  })

  it('uses stable IDs for views, actions, and commands', () => {
    const result = items({ unlockedThemes: ['arc', 'synthwave', 'ghost', 'ultron'] })
    const ids = result.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('view:chat')
    expect(ids).toContain('view:settings')
    expect(ids).toContain('action:new-chat')
    expect(ids).toContain('action:focus')
    expect(ids).toContain('action:shortcuts')
    expect(ids).toContain('command:/note')
    expect(ids).toContain('command:/ultron')
    expect(result.find((item) => item.id === 'view:chat')).toMatchObject({ view: 'chat' })
    expect(result.find((item) => item.id === 'action:focus')).toMatchObject({ action: 'focus' })
  })

  it('uses usage and description for commands', () => {
    const result = items()
    const note = result.find((item) => item.id === 'command:/note')
    expect(note).toMatchObject({
      label: '/note <text>',
      description: 'Save a quick note. Future-you will skim it.',
      category: 'Commands',
      command: '/note',
    })
    expect(result.some((item) => item.label === 'New chat')).toBe(true)
    expect(result.some((item) => item.label === 'Start focus (25m)')).toBe(true)
    expect(result.some((item) => item.label === 'Keyboard shortcuts')).toBe(true)
  })
})

describe('filterPaletteItems', () => {
  const all = items()

  it('returns all items for an empty or whitespace query', () => {
    expect(filterPaletteItems(all, '')).toEqual(all)
    expect(filterPaletteItems(all, '   ')).toEqual(all)
  })

  it('matches case-insensitive substrings in label and description', () => {
    const byLabel = filterPaletteItems(all, '  /NOTE ')
    expect(byLabel.map((item) => item.id)).toContain('command:/note')
    expect(byLabel.map((item) => item.id)).toContain('command:/notes')
    expect(byLabel.every((item) => item.id.includes('/note') || item.label.toLowerCase().includes('/note') || item.description.toLowerCase().includes('/note'))).toBe(true)

    const byDescription = filterPaletteItems(all, 'FOCUS SESSION')
    expect(byDescription.map((item) => item.id)).toContain('action:focus')
    expect(byDescription.map((item) => item.id)).toContain('command:/focus')
  })

  it('preserves original order and returns matches only', () => {
    const filtered = filterPaletteItems(all, 'shortcut')
    expect(filtered.map((item) => item.id)).toEqual(['action:shortcuts', 'command:/shortcuts'])
  })
})

describe('moveSelection', () => {
  it('moves up and down within bounds', () => {
    expect(moveSelection(0, 1, 5)).toBe(1)
    expect(moveSelection(3, -1, 5)).toBe(2)
  })

  it('wraps at both ends', () => {
    expect(moveSelection(4, 1, 5)).toBe(0)
    expect(moveSelection(0, -1, 5)).toBe(4)
  })

  it('returns 0 for an empty list', () => {
    expect(moveSelection(0, 1, 0)).toBe(0)
    expect(moveSelection(0, -1, 0)).toBe(0)
  })
})

describe('palette item type', () => {
  it('supports optional routing fields', () => {
    const item: PaletteItem = {
      id: 'command:/status',
      label: '/status',
      description: 'Show Nunu status.',
      category: 'Commands',
      command: '/status',
    }
    expect(COMMANDS.some((command) => command.name === item.command)).toBe(true)
  })
})
