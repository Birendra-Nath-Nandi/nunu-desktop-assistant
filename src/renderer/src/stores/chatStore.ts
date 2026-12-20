import { create } from 'zustand'
import type { Conversation, ToolStatus } from '@shared/chat'
import type { CommandResult } from '@shared/commands'

export type ChatItem =
  | { kind: 'user'; id: string; content: string }
  | {
      kind: 'assistant'
      id: string
      content: string
      streaming: boolean
      error?: boolean
      toolLabel?: string
      toolStatus?: ToolStatus
    }
  | { kind: 'command'; id: string; command: string; result: CommandResult }

export interface ChatState {
  items: ChatItem[]
  draft: string
  isStreaming: boolean
  conversationId: string | null
  conversations: Conversation[]
  setDraft(draft: string): void
  appendUser(content: string): void
  beginAssistant(id: string): void
  appendDelta(id: string, text: string): void
  setToolStatus(id: string, label: string, status: ToolStatus): void
  finishAssistant(id: string, content: string, aborted?: boolean): void
  failAssistant(id: string, message: string): void
  appendCommand(command: string, result: CommandResult): void
  setStreaming(flag: boolean): void
  setConversationId(id: string | null): void
  setConversations(list: Conversation[]): void
  clearItems(): void
  resetChat(): void
}

function updateAssistant(
  items: ChatItem[],
  id: string,
  update: (item: Extract<ChatItem, { kind: 'assistant' }>) => ChatItem,
): ChatItem[] {
  return items.map((item) => (item.kind === 'assistant' && item.id === id ? update(item) : item))
}

export const useChatStore = create<ChatState>()((set) => ({
  items: [],
  draft: '',
  isStreaming: false,
  conversationId: null,
  conversations: [],

  setDraft: (draft) => set({ draft }),

  appendUser: (content) => {
    const trimmed = content.trim()
    if (trimmed.length === 0) return
    set((state) => ({
      items: [...state.items, { kind: 'user', id: crypto.randomUUID(), content: trimmed }],
    }))
  },

  beginAssistant: (id) =>
    set((state) => ({
      items: [...state.items, { kind: 'assistant', id, content: '', streaming: true }],
    })),

  appendDelta: (id, text) =>
    set((state) => ({
      items: updateAssistant(state.items, id, (item) => ({
        ...item,
        content: item.content + text,
      })),
    })),

  setToolStatus: (id, label, status) =>
    set((state) => ({
      items: updateAssistant(state.items, id, (item) => ({
        ...item,
        toolLabel: label,
        toolStatus: status,
      })),
    })),

  finishAssistant: (id, content, aborted = false) =>
    set((state) => {
      if (aborted && content.trim().length === 0) {
        return { items: state.items.filter((item) => !(item.kind === 'assistant' && item.id === id)) }
      }
      return {
        items: updateAssistant(state.items, id, (item) => ({
          ...item,
          content,
          streaming: false,
          error: false,
        })),
      }
    }),

  failAssistant: (id, message) =>
    set((state) => {
      const exists = state.items.some((item) => item.kind === 'assistant' && item.id === id)
      if (exists) {
        return {
          items: updateAssistant(state.items, id, (item) => ({
            ...item,
            content: message,
            streaming: false,
            error: true,
          })),
        }
      }
      return {
        items: [
          ...state.items,
          { kind: 'assistant', id, content: message, streaming: false, error: true },
        ],
      }
    }),

  appendCommand: (command, result) =>
    set((state) => ({
      items: [...state.items, { kind: 'command', id: crypto.randomUUID(), command, result }],
    })),

  setStreaming: (flag) => set({ isStreaming: flag }),

  setConversationId: (id) => set({ conversationId: id }),

  setConversations: (list) => set({ conversations: list }),

  clearItems: () => set({ items: [] }),

  resetChat: () =>
    set({ items: [], draft: '', isStreaming: false, conversationId: null }),
}))
