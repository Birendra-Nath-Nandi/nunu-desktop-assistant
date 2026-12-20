import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { writeFileSync } from 'node:fs'
import { IPC } from '@shared/api'
import type { AppContext } from '../app-context'
import { buildExportPayload } from '../services/export-service'

function yyyymmdd(timestamp: number): string {
  const date = new Date(timestamp)
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}${month}${day}`
}

export function registerDataIpc({
  context,
  getWindow,
  stopVoice,
  stopChat,
  cancelActions,
  now = Date.now,
}: {
  context: AppContext
  getWindow: () => BrowserWindow | null
  stopVoice: () => void
  stopChat: () => Promise<void>
  cancelActions: () => void
  now?: () => number
}): void {
  ipcMain.handle(IPC.DATA_EXPORT, async () => {
    const win = getWindow()
    if (!win) return { saved: false }

    const result = await dialog.showSaveDialog(win, {
      title: 'Export Nunu data',
      defaultPath: `nunu-export-${yyyymmdd(now())}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (result.canceled || !result.filePath) return { saved: false }

    const payload = buildExportPayload(context.db, context.settings.get(), now)
    try {
      writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf8')
    } catch {
      throw new Error('Could not write the export file.')
    }
    return { saved: true, path: result.filePath }
  })

  ipcMain.handle(IPC.DATA_CLEAR_ALL, async () => {
    // Abort and await the active stream first so it cannot write after the reset.
    try {
      await stopChat()
    } catch {
      // Chat abort is best-effort.
    }
    try {
      cancelActions()
    } catch {
      // Pending confirmation cleanup is best-effort.
    }
    try {
      stopVoice()
    } catch {
      // Voice stop is best-effort.
    }
    context.resetAll()
    getWindow()?.webContents.reload()
  })
}
