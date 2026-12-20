export type ViewId = 'chat' | 'notes' | 'todos' | 'reminders' | 'memory' | 'vault' | 'settings'

export const VIEWS: ReadonlyArray<{ id: ViewId; label: string; title: string }> = [
  { id: 'chat', label: 'Chat', title: 'Chat' },
  { id: 'notes', label: 'Notes', title: 'Notes' },
  { id: 'todos', label: 'Todos', title: 'Todos' },
  { id: 'reminders', label: 'Reminders', title: 'Reminders' },
  { id: 'memory', label: 'Memory', title: 'Memory' },
  { id: 'vault', label: 'Vault', title: 'Vault' },
  { id: 'settings', label: 'Settings', title: 'Settings' },
]
