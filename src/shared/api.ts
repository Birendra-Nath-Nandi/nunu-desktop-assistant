import type { AppInfo } from './app-meta'
import type { AchievementId } from './achievements'
import type { CommandResult } from './commands'
import type { Settings, SettingsUpdate } from './settings'
import type {
  ActionDecision,
  ActionProposal,
  ChatBootstrap,
  ChatEvent,
  ChatMessage,
  ChatSendInput,
  ChatSendResult,
  Conversation,
  ThemeUnlockResult,
  TranscribeResult,
} from './chat'

export type { AppInfo }

export const IPC = {
  APP_GET_INFO: 'app:get-info',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'window:toggle-maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_IS_MAXIMIZED: 'window:is-maximized',
  WINDOW_MAXIMIZED_CHANGED: 'window:maximized-changed',
  WINDOW_SET_COMPACT: 'window:set-compact',
  WINDOW_COMPACT_CHANGED: 'window:compact-changed',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  SETTINGS_SET_API_KEY: 'settings:set-api-key',
  SETTINGS_HAS_API_KEY: 'settings:has-api-key',
  SETTINGS_TEST_PROVIDER: 'settings:test-provider',
  COMMAND_EXECUTE: 'command:execute',
  SYSTEM_READ_CLIPBOARD: 'system:read-clipboard',
  SYSTEM_COPY_TEXT: 'system:copy-text',
  CHAT_BOOTSTRAP: 'chat:bootstrap',
  CHAT_SEND: 'chat:send',
  CHAT_ABORT: 'chat:abort',
  CHAT_LIST_CONVERSATIONS: 'chat:list-conversations',
  CHAT_GET_MESSAGES: 'chat:get-messages',
  CHAT_EVENT: 'chat:event',
  ACTIONS_RESPOND: 'actions:respond',
  ACTIONS_PROPOSED: 'actions:proposed',
  ACHIEVEMENTS_LIST: 'achievements:list',
  ACHIEVEMENTS_UNLOCK: 'achievements:unlock',
  ACHIEVEMENTS_UNLOCKED: 'achievements:unlocked',
  NOTES_LIST: 'notes:list',
  NOTES_CREATE: 'notes:create',
  NOTES_REMOVE: 'notes:remove',
  TODOS_LIST: 'todos:list',
  TODOS_ADD: 'todos:add',
  TODOS_SET_DONE: 'todos:setDone',
  TODOS_REMOVE: 'todos:remove',
  MEMORIES_LIST: 'memories:list',
  MEMORIES_ADD: 'memories:add',
  MEMORIES_REMOVE: 'memories:remove',
  REMINDERS_LIST: 'reminders:list',
  REMINDERS_CANCEL: 'reminders:cancel',
  REMINDERS_FIRED: 'reminders:fired',
  VOICE_SPEAK: 'voice:speak',
  VOICE_STOP: 'voice:stop',
  VOICE_TRANSCRIBE: 'voice:transcribe',
  DATA_EXPORT: 'data:export',
  DATA_CLEAR_ALL: 'data:clear-all',
  THEMES_UNLOCK: 'themes:unlock',
} as const

export interface Note {
  id: string
  body: string
  createdAt: number
  updatedAt: number
}

export interface Todo {
  id: string
  title: string
  done: boolean
  createdAt: number
  completedAt: number | null
}

export interface MemoryFact {
  id: string
  fact: string
  createdAt: number
}

export interface Reminder {
  id: string
  kind: 'timer' | 'reminder'
  message: string
  dueAt: number
  status: 'scheduled' | 'fired' | 'cancelled'
  createdAt: number
  firedAt: number | null
}

export interface NunuApi {
  getAppInfo: () => Promise<AppInfo>
  window: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>
    isMaximized(): Promise<boolean>
    onMaximizedChange(cb: (maximized: boolean) => void): () => void
    setCompact(compact: boolean): Promise<void>
    onCompactChange(cb: (compact: boolean) => void): () => void
  }
  settings: {
    get(): Promise<Settings>
    update(update: SettingsUpdate): Promise<Settings>
    setApiKey(apiKey: string): Promise<{ saved: boolean; reason?: string }>
    hasApiKey(): Promise<boolean>
    testProvider(): Promise<{ ok: true; latencyMs: number } | { ok: false; error: string }>
  }
  command: { execute(raw: string): Promise<CommandResult> }
  chat: {
    bootstrap(): Promise<ChatBootstrap>
    send(input: ChatSendInput): Promise<ChatSendResult>
    abort(streamId: string): Promise<void>
    listConversations(): Promise<Conversation[]>
    getMessages(conversationId: string): Promise<ChatMessage[]>
    onEvent(cb: (event: ChatEvent) => void): () => void
  }
  actions: {
    respond(decision: ActionDecision): Promise<void>
    onProposed(cb: (proposal: ActionProposal) => void): () => void
  }
  notes: {
    list(query?: string): Promise<Note[]>
    create(body: string): Promise<Note>
    remove(id: string): Promise<void>
  }
  todos: {
    list(): Promise<Todo[]>
    add(title: string): Promise<Todo>
    setDone(id: string, done: boolean): Promise<Todo>
    remove(id: string): Promise<void>
  }
  memories: {
    list(): Promise<MemoryFact[]>
    add(fact: string): Promise<MemoryFact>
    remove(id: string): Promise<void>
  }
  reminders: {
    list(): Promise<Reminder[]>
    cancel(id: string): Promise<void>
    onFired(cb: (reminder: Reminder) => void): () => void
  }
  system: {
    readClipboard(): Promise<string>
    copyText(text: string): Promise<void>
  }
  achievements: {
    list(): Promise<AchievementId[]>
    unlock(id: AchievementId): Promise<{ unlocked: boolean; unlockedNow: boolean }>
    onUnlocked(cb: (id: AchievementId) => void): () => void
  }
  themes: { unlock(theme: 'ultron' | 'overdrive'): Promise<ThemeUnlockResult> }
  voice: {
    speak(text: string): Promise<void>
    stop(): Promise<void>
    transcribe(bytes: ArrayBuffer, mimeType: string): Promise<TranscribeResult>
  }
  data: {
    exportJson(): Promise<{ saved: boolean; path?: string }>
    clearAll(): Promise<void>
  }
}
