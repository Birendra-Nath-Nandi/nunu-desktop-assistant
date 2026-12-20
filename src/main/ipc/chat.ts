import { ipcMain, type BrowserWindow } from 'electron'
import { IPC } from '@shared/api'
import type {
  ChatBootstrap,
  ChatEvent,
  ChatMessage,
  ChatSendInput,
  ChatSendResult,
  Conversation,
} from '@shared/chat'
import type { Achievements } from '../services/achievements-service'
import { isObject } from '../util/guards'

export interface ChatIpcService {
  bootstrap(): ChatBootstrap
  send(input: ChatSendInput): ChatSendResult
  abort(streamId: string): Promise<void>
  listConversations(): Conversation[]
  getMessages(conversationId: string): ChatMessage[]
}

export interface RegisterChatIpcDeps {
  service: ChatIpcService
  getWindow: () => BrowserWindow | null
  achievements: Achievements
}

const FRIENDLY_ERROR = 'Something went wrong. Please try again.'

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= maxLength
}

function parseSendInput(value: unknown): ChatSendInput | null {
  if (!isObject(value)) return null
  const { streamId, conversationId, text } = value
  if (!isBoundedString(streamId, 100)) return null
  if (conversationId !== null && !isBoundedString(conversationId, 100)) return null
  if (typeof text !== 'string' || text.length < 1 || text.length > 8000) return null
  return { streamId, conversationId, text }
}

export function sendChatEvent(
  getWindow: () => BrowserWindow | null,
  event: ChatEvent,
): void {
  const win = getWindow()
  if (!win) return
  win.webContents.send(IPC.CHAT_EVENT, event)
}

export function registerChatIpc(deps: RegisterChatIpcDeps): void {
  const { service, achievements } = deps
  ipcMain.handle(IPC.CHAT_BOOTSTRAP, (): ChatBootstrap => {
    try {
      return service.bootstrap()
    } catch {
      return { conversation: null, messages: [] }
    }
  })

  ipcMain.handle(IPC.CHAT_SEND, (_event, input: unknown): ChatSendResult => {
    const parsed = parseSendInput(input)
    if (parsed === null) {
      return { accepted: false, error: 'Invalid request.' }
    }
    try {
      const result = service.send(parsed)
      if (result.accepted === true) {
        achievements.unlock('first-word')
        achievements.bumpStat('chatsSent')
      }
      return result
    } catch {
      return { accepted: false, error: FRIENDLY_ERROR }
    }
  })

  ipcMain.handle(IPC.CHAT_ABORT, async (_event, streamId: unknown): Promise<void> => {
    if (!isBoundedString(streamId, 100)) return
    try {
      await service.abort(streamId)
    } catch {
      return
    }
  })

  ipcMain.handle(IPC.CHAT_LIST_CONVERSATIONS, (): Conversation[] => {
    try {
      return service.listConversations()
    } catch {
      return []
    }
  })

  ipcMain.handle(IPC.CHAT_GET_MESSAGES, (_event, conversationId: unknown): ChatMessage[] => {
    if (typeof conversationId !== 'string' || conversationId.length === 0) return []
    try {
      return service.getMessages(conversationId)
    } catch {
      return []
    }
  })
}
