import { COMMANDS } from '@shared/commands'
import type { ThemeId } from '@shared/theme'
import { VIEWS, type ViewId } from '@shared/view'

export interface PaletteItem {
  id: string
  label: string
  description: string
  category: 'Navigate' | 'Actions' | 'Commands'
  view?: ViewId
  action?: 'new-chat' | 'focus' | 'shortcuts'
  command?: string
}

export interface PaletteItemInput {
  unlockedThemes: ThemeId[]
}

function viewItems(): PaletteItem[] {
  return VIEWS.map((view) => ({
    id: `view:${view.id}`,
    label: `Go to ${view.label}`,
    description: `Open the ${view.label} view.`,
    category: 'Navigate',
    view: view.id,
  }))
}

function actionItems(): PaletteItem[] {
  return [
    {
      id: 'action:new-chat',
      label: 'New chat',
      description: 'Start a new conversation. Fresh start, same patterns.',
      category: 'Actions',
      action: 'new-chat',
    },
    {
      id: 'action:focus',
      label: 'Start focus (25m)',
      description: 'Start a 25-minute focus session. Good luck.',
      category: 'Actions',
      action: 'focus',
    },
    {
      id: 'action:shortcuts',
      label: 'Keyboard shortcuts',
      description: 'Show keyboard shortcuts. For people who dislike menus.',
      category: 'Actions',
      action: 'shortcuts',
    },
  ]
}

function commandItems(unlockedThemes: ThemeId[]): PaletteItem[] {
  const ultronUnlocked = unlockedThemes.includes('ultron')
  return COMMANDS.filter((command) => !command.hidden || ultronUnlocked).map((command) => ({
    id: `command:${command.name}`,
    label: command.usage,
    description: command.description,
    category: 'Commands',
    command: command.name,
  }))
}

export function buildPaletteItems(input: PaletteItemInput): PaletteItem[] {
  return [...viewItems(), ...actionItems(), ...commandItems(input.unlockedThemes)]
}

export function filterPaletteItems(items: PaletteItem[], query: string): PaletteItem[] {
  const needle = query.trim().toLowerCase()
  if (needle.length === 0) return items
  return items.filter(
    (item) =>
      item.label.toLowerCase().includes(needle) ||
      item.description.toLowerCase().includes(needle),
  )
}

export function moveSelection(index: number, direction: -1 | 1, length: number): number {
  if (length <= 0) return 0
  const next = index + direction
  if (next < 0) return length - 1
  if (next >= length) return 0
  return next
}
