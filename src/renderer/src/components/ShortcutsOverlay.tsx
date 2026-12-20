import { useEffect, type JSX } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './ui/IconButton'
import { useUiStore } from '../stores/uiStore'
import '../styles/shortcuts.css'

interface ShortcutGroup {
  title: string
  rows: ReadonlyArray<{ keys: string; description: string }>
}

const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    title: 'Global',
    rows: [
      { keys: 'Ctrl+Shift+Space', description: 'Show or hide Nunu (anywhere)' },
      { keys: 'Ctrl+K', description: 'Command palette' },
      { keys: 'Ctrl+,', description: 'Open Settings' },
      { keys: 'Ctrl+N', description: 'New chat' },
      { keys: '?', description: 'Shortcuts (when not typing)' },
      { keys: 'Esc', description: 'Close palette or overlay' },
    ],
  },
  {
    title: 'Composer',
    rows: [
      { keys: 'Enter', description: 'Send' },
      { keys: 'Shift+Enter', description: 'New line' },
      { keys: 'Ctrl+Enter', description: 'Send' },
      { keys: 'Esc', description: 'Blur composer' },
    ],
  },
  {
    title: 'Try',
    rows: [
      { keys: '/help', description: 'All commands' },
      { keys: '/focus 25', description: 'Start a focus session' },
      { keys: '/timer 10m stretch', description: 'Set a timer' },
      { keys: '/note <text>', description: 'Save a note' },
    ],
  },
]

export function ShortcutsOverlay(): JSX.Element | null {
  const shortcutsOpen = useUiStore((state) => state.shortcutsOpen)
  const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen)

  useEffect(() => {
    if (!shortcutsOpen) return undefined
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') setShortcutsOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [shortcutsOpen, setShortcutsOpen])

  if (!shortcutsOpen) return null

  return (
    <div className="shortcuts-backdrop" onClick={() => setShortcutsOpen(false)}>
      <section
        className="shortcuts-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="shortcuts-panel__header">
          <div>
            <p className="shortcuts-panel__eyebrow">REFERENCE</p>
            <h2 className="shortcuts-panel__title">Keyboard shortcuts</h2>
          </div>
          <IconButton
            label="Close shortcuts"
            className="shortcuts-panel__close"
            autoFocus
            onClick={() => setShortcutsOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        </header>

        <div className="shortcuts-panel__body">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="shortcuts-panel__group" aria-label={group.title}>
              <h3 className="shortcuts-panel__group-title">{group.title}</h3>
              <dl className="shortcuts-panel__rows">
                {group.rows.map((row) => (
                  <div key={row.keys} className="shortcuts-panel__row">
                    <dt className="shortcuts-panel__key">
                      <kbd>{row.keys}</kbd>
                    </dt>
                    <dd className="shortcuts-panel__description">{row.description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </section>
    </div>
  )
}
