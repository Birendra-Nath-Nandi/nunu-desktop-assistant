import { ipcMain, screen, type BrowserWindow, type Rectangle } from 'electron'
import { IPC } from '@shared/api'

const compactState: { compact: boolean; savedBounds: Rectangle | null } = {
  compact: false,
  savedBounds: null,
}

export function setCompactMode(
  getWindow: () => BrowserWindow | null,
  compact: boolean,
): void {
  const win = getWindow()
  if (!win) return
  if (compact === compactState.compact) return

  if (compact) {
    const saved = win.getBounds()
    compactState.savedBounds = saved
    compactState.compact = true
    win.setMinimumSize(120, 120)
    win.setResizable(false)
    win.setAlwaysOnTop(true, 'floating')
    win.setSkipTaskbar(true)
    win.setBackgroundColor('#00000000')
    win.setSize(132, 132, true)
    const workArea = screen.getDisplayMatching(saved).workArea
    const maxX = workArea.x + workArea.width - 132
    const maxY = workArea.y + workArea.height - 132
    const x = Math.max(workArea.x, Math.min(saved.x, maxX))
    const y = Math.max(workArea.y, Math.min(saved.y, maxY))
    win.setPosition(x, y)
    // Windows locks a non-resizable window at its current size; setBounds applies the 132x132 size and position.
    win.setBounds({ x, y, width: 132, height: 132 }, true)
  } else {
    compactState.compact = false
    // Re-enable resizing before raising the minimum on Windows, otherwise the old lock is kept.
    win.setResizable(true)
    win.setMinimumSize(1024, 680)
    win.setAlwaysOnTop(false)
    win.setSkipTaskbar(false)
    win.setBackgroundColor('#04070f')
    win.setBounds(compactState.savedBounds ?? { x: 120, y: 80, width: 1240, height: 800 }, true)
    win.show()
    win.focus()
    compactState.savedBounds = null
  }

  win.webContents.send(IPC.WINDOW_COMPACT_CHANGED, compact)
}

export function registerWindowIpc(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle(IPC.WINDOW_MINIMIZE, () => {
    getWindow()?.minimize()
  })

  ipcMain.handle(IPC.WINDOW_TOGGLE_MAXIMIZE, () => {
    const win = getWindow()
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })

  ipcMain.handle(IPC.WINDOW_CLOSE, () => {
    getWindow()?.close()
  })

  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, () => {
    const win = getWindow()
    if (!win) return false
    return win.isMaximized()
  })

  ipcMain.handle(IPC.WINDOW_SET_COMPACT, (_event, compact: unknown) => {
    if (typeof compact !== 'boolean') return
    setCompactMode(getWindow, compact)
  })
}

export function attachWindowEvents(win: BrowserWindow): void {
  win.on('maximize', () => {
    win.webContents.send(IPC.WINDOW_MAXIMIZED_CHANGED, true)
  })

  win.on('unmaximize', () => {
    win.webContents.send(IPC.WINDOW_MAXIMIZED_CHANGED, false)
  })
}
