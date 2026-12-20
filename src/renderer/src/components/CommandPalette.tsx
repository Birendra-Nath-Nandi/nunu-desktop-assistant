import { useEffect, useState, type JSX, type KeyboardEvent, type MouseEvent } from 'react'
import { Compass, Search, Terminal, Zap } from 'lucide-react'
import {
  buildPaletteItems,
  filterPaletteItems,
  moveSelection,
  type PaletteItem,
} from '@renderer/lib/palette-items'
import { useChatStore } from '@renderer/stores/chatStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useUiStore } from '@renderer/stores/uiStore'
import '@renderer/styles/palette.css'

const MAX_RESULTS = 12
const CATEGORIES: ReadonlyArray<PaletteItem['category']> = ['Navigate', 'Actions', 'Commands']
const CATEGORY_ICONS: Record<PaletteItem['category'], typeof Compass> = {
  Navigate: Compass,
  Actions: Zap,
  Commands: Terminal,
}

export interface CommandPaletteProps {
  onNewChat(): void
  onFocus(): void
}

export function CommandPalette({ onNewChat, onFocus }: CommandPaletteProps): JSX.Element | null {
  const open = useUiStore((state) => state.paletteOpen)
  const closePalette = useUiStore((state) => state.closePalette)
  const setActiveView = useUiStore((state) => state.setActiveView)
  const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen)
  const unlockedThemes = useSettingsStore((state) => state.settings.unlockedThemes)
  const setDraft = useChatStore((state) => state.setDraft)

  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setSelected(0)
  }, [open])

  const items = buildPaletteItems({ unlockedThemes })
  const results = filterPaletteItems(items, query).slice(0, MAX_RESULTS)
  const activeIndex = results.length === 0 ? 0 : Math.min(selected, results.length - 1)

  const groups = CATEGORIES.map((category) => ({
    category,
    entries: results
      .map((item, index) => ({ item, index }))
      .filter((entry) => entry.item.category === category),
  })).filter((group) => group.entries.length > 0)

  if (!open) return null

  function selectItem(item: PaletteItem): void {
    if (item.view) {
      setActiveView(item.view)
    } else if (item.command) {
      setDraft(item.label)
      setActiveView('chat')
    } else if (item.action === 'new-chat') {
      onNewChat()
    } else if (item.action === 'focus') {
      onFocus()
    } else if (item.action === 'shortcuts') {
      setShortcutsOpen(true)
    }
    closePalette()
  }

  function handleQueryChange(value: string): void {
    setQuery(value)
    setSelected(0)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      closePalette()
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (results.length > 0) setSelected(moveSelection(activeIndex, 1, results.length))
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length > 0) setSelected(moveSelection(activeIndex, -1, results.length))
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      const item = results[activeIndex]
      if (item) selectItem(item)
    }
  }

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>): void {
    if (event.target === event.currentTarget) closePalette()
  }

  return (
    <div className="palette-backdrop" onClick={handleBackdropClick}>
      <section
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={handleKeyDown}
      >
        <div className="palette__search">
          <Search size={18} aria-hidden="true" />
          <input
            className="palette__input"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search commands, views, actions…"
            aria-label="Search commands, views, actions"
            autoFocus
            spellCheck={false}
          />
          <kbd className="palette__kbd">ESC</kbd>
        </div>

        <div className="palette__results">
          {results.length === 0 ? (
            <p className="palette__empty">No matching results.</p>
          ) : (
            groups.map((group) => {
              const Icon = CATEGORY_ICONS[group.category]
              return (
                <div
                  key={group.category}
                  className="palette__group"
                  role="group"
                  aria-label={group.category}
                >
                  <p className="palette__heading">{group.category}</p>
                  {group.entries.map(({ item, index }) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`palette__row${index === activeIndex ? ' palette__row--selected' : ''}`}
                      aria-current={index === activeIndex ? 'true' : undefined}
                      onClick={() => selectItem(item)}
                    >
                      <span className="palette__icon" aria-hidden="true">
                        <Icon size={15} />
                      </span>
                      <span className="palette__text">
                        <span className="palette__label">{item.label}</span>
                        <span className="palette__description">{item.description}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )
            })
          )}
        </div>

        <div className="palette__footer">
          <span>
            <kbd className="palette__kbd">↑</kbd>
            <kbd className="palette__kbd">↓</kbd>
            Navigate
          </span>
          <span>
            <kbd className="palette__kbd">Enter</kbd>
            Select
          </span>
          <span>
            <kbd className="palette__kbd">Esc</kbd>
            Close
          </span>
        </div>
      </section>
    </div>
  )
}
