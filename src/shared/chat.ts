import type { Settings } from './settings'

export type ChatRole = 'user' | 'assistant'

export interface Conversation {
  id: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface ChatMessage {
  id: string
  conversationId: string
  role: ChatRole
  content: string
  createdAt: number
}

export interface ChatSendInput {
  streamId: string
  conversationId: string | null
  text: string
}

export type ToolStatus = 'proposed' | 'approved' | 'denied' | 'timeout' | 'running' | 'done' | 'error'

export interface ActionProposal {
  actionId: string
  streamId: string
  tool: string
  title: string
  details: string
  risk: 'auto' | 'confirm'
}

export interface ActionDecision {
  actionId: string
  approved: boolean
}

export type ChatEvent =
  | { type: 'started'; streamId: string; conversation: Conversation }
  | { type: 'delta'; streamId: string; text: string }
  | { type: 'tool_status'; streamId: string; tool: string; label: string; status: ToolStatus }
  | {
      type: 'done'
      streamId: string
      conversationId: string
      messageId: string | null
      content: string
      aborted: boolean
    }
  | { type: 'error'; streamId: string; conversationId: string | null; message: string }

export type ChatSendResult = { accepted: true } | { accepted: false; error: string }

export interface ChatBootstrap {
  conversation: Conversation | null
  messages: ChatMessage[]
}

export type ProviderTestResult = { ok: true; latencyMs: number } | { ok: false; error: string }

export type TranscribeResult = { ok: true; text: string } | { ok: false; error: string }

export interface ThemeUnlockResult {
  settings: Settings
  unlockedNow: boolean
}
