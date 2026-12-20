import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type NunuApi, type Reminder } from '@shared/api'
import type { AchievementId } from '@shared/achievements'
import type { ActionProposal, ChatEvent } from '@shared/chat'

const api: NunuApi = {
  getAppInfo: () => ipcRenderer.invoke(IPC.APP_GET_INFO),
  window: {
    minimize: () => ipcRenderer.invoke(IPC.WINDOW_MINIMIZE),
    toggleMaximize: () => ipcRenderer.invoke(IPC.WINDOW_TOGGLE_MAXIMIZE),
    close: () => ipcRenderer.invoke(IPC.WINDOW_CLOSE),
    isMaximized: () => ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED),
    onMaximizedChange: (cb: (maximized: boolean) => void) => {
      const listener = (_event: IpcRendererEvent, maximized: boolean): void => {
        cb(maximized)
      }
      ipcRenderer.on(IPC.WINDOW_MAXIMIZED_CHANGED, listener)
      return () => {
        ipcRenderer.removeListener(IPC.WINDOW_MAXIMIZED_CHANGED, listener)
      }
    },
    setCompact: (compact) => ipcRenderer.invoke(IPC.WINDOW_SET_COMPACT, compact),
    onCompactChange: (cb: (compact: boolean) => void) => {
      const listener = (_event: IpcRendererEvent, compact: boolean): void => {
        cb(compact)
      }
      ipcRenderer.on(IPC.WINDOW_COMPACT_CHANGED, listener)
      return () => {
        ipcRenderer.removeListener(IPC.WINDOW_COMPACT_CHANGED, listener)
      }
    },
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
    update: (update) => ipcRenderer.invoke(IPC.SETTINGS_UPDATE, update),
    setApiKey: (apiKey) => ipcRenderer.invoke(IPC.SETTINGS_SET_API_KEY, apiKey),
    hasApiKey: () => ipcRenderer.invoke(IPC.SETTINGS_HAS_API_KEY),
    testProvider: () => ipcRenderer.invoke(IPC.SETTINGS_TEST_PROVIDER),
  },
  command: {
    execute: (raw) => ipcRenderer.invoke(IPC.COMMAND_EXECUTE, raw),
  },
  chat: {
    bootstrap: () => ipcRenderer.invoke(IPC.CHAT_BOOTSTRAP),
    send: (input) => ipcRenderer.invoke(IPC.CHAT_SEND, input),
    abort: (streamId) => ipcRenderer.invoke(IPC.CHAT_ABORT, streamId),
    listConversations: () => ipcRenderer.invoke(IPC.CHAT_LIST_CONVERSATIONS),
    getMessages: (conversationId) => ipcRenderer.invoke(IPC.CHAT_GET_MESSAGES, conversationId),
    onEvent: (cb: (event: ChatEvent) => void) => {
      const listener = (_event: IpcRendererEvent, chatEvent: ChatEvent): void => {
        cb(chatEvent)
      }
      ipcRenderer.on(IPC.CHAT_EVENT, listener)
      return () => {
        ipcRenderer.removeListener(IPC.CHAT_EVENT, listener)
      }
    },
  },
  actions: {
    respond: (decision) => ipcRenderer.invoke(IPC.ACTIONS_RESPOND, decision),
    onProposed: (cb: (proposal: ActionProposal) => void) => {
      const listener = (_event: IpcRendererEvent, proposal: ActionProposal): void => {
        cb(proposal)
      }
      ipcRenderer.on(IPC.ACTIONS_PROPOSED, listener)
      return () => {
        ipcRenderer.removeListener(IPC.ACTIONS_PROPOSED, listener)
      }
    },
  },
  notes: {
    list: (query) => ipcRenderer.invoke(IPC.NOTES_LIST, query),
    create: (body) => ipcRenderer.invoke(IPC.NOTES_CREATE, body),
    remove: (id) => ipcRenderer.invoke(IPC.NOTES_REMOVE, id),
  },
  todos: {
    list: () => ipcRenderer.invoke(IPC.TODOS_LIST),
    add: (title) => ipcRenderer.invoke(IPC.TODOS_ADD, title),
    setDone: (id, done) => ipcRenderer.invoke(IPC.TODOS_SET_DONE, id, done),
    remove: (id) => ipcRenderer.invoke(IPC.TODOS_REMOVE, id),
  },
  memories: {
    list: () => ipcRenderer.invoke(IPC.MEMORIES_LIST),
    add: (fact) => ipcRenderer.invoke(IPC.MEMORIES_ADD, fact),
    remove: (id) => ipcRenderer.invoke(IPC.MEMORIES_REMOVE, id),
  },
  reminders: {
    list: () => ipcRenderer.invoke(IPC.REMINDERS_LIST),
    cancel: (id) => ipcRenderer.invoke(IPC.REMINDERS_CANCEL, id),
    onFired: (cb: (reminder: Reminder) => void) => {
      const listener = (_event: IpcRendererEvent, reminder: Reminder): void => {
        cb(reminder)
      }
      ipcRenderer.on(IPC.REMINDERS_FIRED, listener)
      return () => {
        ipcRenderer.removeListener(IPC.REMINDERS_FIRED, listener)
      }
    },
  },
  system: {
    readClipboard: () => ipcRenderer.invoke(IPC.SYSTEM_READ_CLIPBOARD),
    copyText: (text) => ipcRenderer.invoke(IPC.SYSTEM_COPY_TEXT, text),
  },
  achievements: {
    list: () => ipcRenderer.invoke(IPC.ACHIEVEMENTS_LIST),
    unlock: (id) => ipcRenderer.invoke(IPC.ACHIEVEMENTS_UNLOCK, id),
    onUnlocked: (cb: (id: AchievementId) => void) => {
      const listener = (_event: IpcRendererEvent, id: AchievementId): void => {
        cb(id)
      }
      ipcRenderer.on(IPC.ACHIEVEMENTS_UNLOCKED, listener)
      return () => {
        ipcRenderer.removeListener(IPC.ACHIEVEMENTS_UNLOCKED, listener)
      }
    },
  },
  themes: {
    unlock: (theme) => ipcRenderer.invoke(IPC.THEMES_UNLOCK, theme),
  },
  voice: {
    speak: (text) => ipcRenderer.invoke(IPC.VOICE_SPEAK, text),
    stop: () => ipcRenderer.invoke(IPC.VOICE_STOP),
    transcribe: (bytes, mimeType) => ipcRenderer.invoke(IPC.VOICE_TRANSCRIBE, bytes, mimeType),
  },
  data: {
    exportJson: () => ipcRenderer.invoke(IPC.DATA_EXPORT),
    clearAll: () => ipcRenderer.invoke(IPC.DATA_CLEAR_ALL),
  },
}

contextBridge.exposeInMainWorld('nunu', api)
