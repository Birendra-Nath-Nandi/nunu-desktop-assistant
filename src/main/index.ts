import {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  clipboard,
  safeStorage,
  Notification,
  type Tray,
} from 'electron'
import { join } from 'node:path'
import { IPC } from '@shared/api'
import { createAppInfo } from '@shared/app-meta'
import { attachWindowEvents, registerWindowIpc, setCompactMode } from './ipc/window'
import { registerCoreIpc } from './ipc/core'
import { registerChatIpc, sendChatEvent } from './ipc/chat'
import { registerActionsIpc } from './ipc/actions'
import { registerProductivityIpc } from './ipc/productivity'
import { createAppContext } from './app-context'
import type { AppContextHooks, SystemDeps } from './app-context'
import { createAchievements } from './services/achievements-service'
import { createProductivityService } from './services/productivity-service'
import type { CryptoProvider } from './services/secret-store'
import { launchApp } from './services/app-launcher'
import { collectSystemStatus, formatSystemStatus } from './services/system-info'
import { createItem } from './services/items-repo'
import { createActionBroker } from './actions/action-broker'
import { executeTool, type ToolDeps } from './actions/executors'
import { createChatService } from './chat/chat-service'
import { streamChat } from './brain/provider'
import { createTtsService } from './voice/tts-service'
import { createVoiceController, registerVoiceIpc } from './voice/voice-ipc'
import { registerDataIpc } from './ipc/data'
import { createTray } from './tray'
import { registerGlobalShortcut, unregisterGlobalShortcut } from './shortcut'

if (process.env.Nunu_USER_DATA_DIR) {
  app.setPath('userData', process.env.Nunu_USER_DATA_DIR)
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false

const resourcesDir = app.isPackaged
  ? join(process.resourcesPath, 'resources')
  : join(__dirname, '../../resources')

function showMainWindow(): void {
  const win = mainWindow
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#04070f',
    title: 'NUNU',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })

  attachWindowEvents(mainWindow)

  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(webContents === mainWindow?.webContents && permission === 'media')
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const currentUrl = mainWindow?.webContents.getURL()
    if (url !== currentUrl) {
      event.preventDefault()
    }
  })

  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC.APP_GET_INFO, () =>
    createAppInfo({
      version: app.getVersion(),
      platform: process.platform,
      electron: process.versions.electron,
      node: process.versions.node,
    }),
  )
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
  })

  const hooks: AppContextHooks = {
    emitReminderFired: (reminder) => {
      try {
        new Notification({
          title: reminder.kind === 'timer' ? 'Nunu Timer' : 'Nunu Reminder',
          body: reminder.message.slice(0, 200),
        }).show()
      } catch {
        // Notifications are best-effort.
      }
      const win = mainWindow
      if (win) win.webContents.send(IPC.REMINDERS_FIRED, reminder)
    },
  }

  const crypto: CryptoProvider = {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (plain: string) => safeStorage.encryptString(plain),
    decrypt: (cipher: Buffer) => safeStorage.decryptString(cipher),
  }

  const system: SystemDeps = {
    readClipboard: () => clipboard.readText(),
    writeClipboard: (text: string) => clipboard.writeText(text),
    launchApp: (app: string) => launchApp(app),
    openExternal: async (url: string) => {
      await shell.openExternal(url)
    },
    appVersion: app.getVersion(),
  }

  void app.whenReady().then(() => {
    const context = createAppContext(app.getPath('userData'), hooks, crypto, system)
    const getWindow = (): BrowserWindow | null => mainWindow
    const achievements = createAchievements(context.settings, (id) => {
      const win = getWindow()
      if (win) win.webContents.send(IPC.ACHIEVEMENTS_UNLOCKED, id)
    })
    const productivity = createProductivityService({
      db: context.db,
      reminders: context.scheduler,
    })
    const tts = createTtsService()
    const voiceController = createVoiceController({
      tts,
      getSettings: () => context.settings.get(),
      getApiKey: () => context.secrets.getApiKey(),
    })

    registerIpcHandlers()
    registerWindowIpc(getWindow)
    registerCoreIpc({ context, achievements })
    registerProductivityIpc({ service: productivity, achievements })
    registerVoiceIpc({ controller: voiceController })

    const broker = createActionBroker({
      db: context.db,
      emitProposal: (proposal) => {
        const win = getWindow()
        if (win) win.webContents.send(IPC.ACTIONS_PROPOSED, proposal)
      },
    })
    registerActionsIpc({ broker })

    const toolDeps: ToolDeps = {
      collectStatus: () => collectSystemStatus(app.getVersion()),
      formatStatus: formatSystemStatus,
      launchApp,
      openExternal: (url) => shell.openExternal(url),
      createNote: (body) => {
        const note = productivity.createNote(body)
        achievements.unlock('first-note')
        achievements.bumpStat('notesCreated')
        return {
          id: note.id,
          body: note.body,
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
        }
      },
      createTodo: (title) => {
        const rec = createItem(context.db, 'todo', title)
        return { id: rec.id, title: rec.body }
      },
      createReminder: (kind, message, dueAt) =>
        context.scheduler.schedule(kind, message, dueAt),
      rememberFact: (fact) => {
        const rec = createItem(context.db, 'memory', fact)
        return { id: rec.id }
      },
      writeClipboard: (text) => clipboard.writeText(text),
    }

    const chatService = createChatService(
      {
        db: context.db,
        settings: context.settings,
        secrets: context.secrets,
        broker,
        executeTool: (name, args) => executeTool(name, args, toolDeps),
        streamFn: streamChat,
      },
      (event) => {
        sendChatEvent(() => mainWindow, event)
      },
    )
    registerChatIpc({ service: chatService, getWindow: () => mainWindow, achievements })
    registerDataIpc({
      context,
      getWindow,
      stopVoice: () => tts.stop(),
      stopChat: () => chatService.stopAll(),
      cancelActions: () => broker.cancelAll(),
    })
    createWindow()
    registerGlobalShortcut(mainWindow)
    tray = createTray({
      iconPath: join(resourcesDir, 'tray.png'),
      onOpen: () => showMainWindow(),
      onCompact: () => setCompactMode(getWindow, true),
      onQuit: () => {
        isQuitting = true
        app.quit()
      },
    })

    app.on('will-quit', () => {
      unregisterGlobalShortcut()
    })

    app.on('before-quit', () => {
      isQuitting = true
      tray?.destroy()
      tray = null
      tts.stop()
      context.dispose()
    })

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
