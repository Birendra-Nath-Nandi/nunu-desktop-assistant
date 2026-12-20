import type { NunuDb } from '../db/database'
import type { ChatBootstrap, ChatMessage, ChatRole, Conversation } from '@shared/chat'
import { titleFromText } from '../brain/prompts'
import {
  addMessage,
  createConversation,
  getConversation,
  latestConversation,
  listConversations,
  listMessages,
} from '../services/conversations-repo'

export type ConversationServiceDeps = {
  db: NunuDb
  now?: () => number
  idFn?: () => string
}

export type ConversationService = {
  bootstrap(): ChatBootstrap
  listConversations(): Conversation[]
  getMessages(id: string): ChatMessage[]
  ensureConversation(id: string | null, firstText: string): Conversation
  appendMessage(conversationId: string, role: ChatRole, content: string): ChatMessage
  latestMessages(conversationId: string, limit: number): ChatMessage[]
}

export function createConversationService(deps: ConversationServiceDeps): ConversationService {
  const db = deps.db
  const now = deps.now ?? Date.now
  // The conversations repository owns row IDs via crypto.randomUUID().
  void deps.idFn

  function requireConversation(id: string): Conversation {
    const conversation = getConversation(db, id)
    if (!conversation) {
      throw new Error('Conversation not found.')
    }
    return conversation
  }

  return {
    bootstrap(): ChatBootstrap {
      const conversation = latestConversation(db)
      if (!conversation) {
        return { conversation: null, messages: [] }
      }
      return { conversation, messages: listMessages(db, conversation.id) }
    },

    listConversations(): Conversation[] {
      return listConversations(db)
    },

    getMessages(id: string): ChatMessage[] {
      requireConversation(id)
      return listMessages(db, id)
    },

    ensureConversation(id: string | null, firstText: string): Conversation {
      if (id === null) {
        return createConversation(db, titleFromText(firstText), now())
      }
      return requireConversation(id)
    },

    appendMessage(conversationId: string, role: ChatRole, content: string): ChatMessage {
      requireConversation(conversationId)
      return addMessage(db, { conversationId, role, content }, now())
    },

    latestMessages(conversationId: string, limit: number): ChatMessage[] {
      requireConversation(conversationId)
      return listMessages(db, conversationId, limit)
    },
  }
}
