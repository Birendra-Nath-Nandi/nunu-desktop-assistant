import { globalShortcut, type BrowserWindow } from 'electron'

export const GLOBAL_TOGGLE_SHORTCUT = 'CommandOrControl+Shift+Space'

const SHORTCUT_WARNING = 'Global shortcut registration failed; another app may be using it.'

export function toggleWindowVisibility(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed()) return
  if (win.isVisible() && win.isFocused()) {
    win.hide()
    return
  }
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

export function registerGlobalShortcut(win: BrowserWindow | null): boolean {
  try {
    const registered = globalShortcut.register(GLOBAL_TOGGLE_SHORTCUT, () => {
      toggleWindowVisibility(win)
    })
    if (!registered) {
      console.warn(SHORTCUT_WARNING)
      return false
    }
    return true
  } catch {
    console.warn(SHORTCUT_WARNING)
    return false
  }
}

export function unregisterGlobalShortcut(): void {
  try {
    globalShortcut.unregisterAll()
  } catch {
    // Ignore unregister failures during shutdown.
  }
}
