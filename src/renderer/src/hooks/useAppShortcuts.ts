import { useEffect } from 'react'
import { useChatStore } from '../stores/chatStore'
import { useUiStore } from '../stores/uiStore'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return true
  return target.isContentEditable
}

export function useAppShortcuts(): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (mod && key === 'k') {
        event.preventDefault()
        useUiStore.getState().togglePalette()
        return
      }

      if (mod && event.key === ',') {
        event.preventDefault()
        useUiStore.getState().setActiveView('settings')
        return
      }

      if (mod && key === 'n') {
        event.preventDefault()
        useChatStore.getState().resetChat()
        useUiStore.getState().setActiveView('chat')
        return
      }

      if (
        !mod &&
        !event.altKey &&
        event.key === '?' &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault()
        useUiStore.getState().setShortcutsOpen(true)
        return
      }

      if (event.key === 'Escape') {
        const ui = useUiStore.getState()
        if (!ui.paletteOpen && !ui.shortcutsOpen) return
        event.preventDefault()
        if (ui.paletteOpen) ui.closePalette()
        if (ui.shortcutsOpen) ui.setShortcutsOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
