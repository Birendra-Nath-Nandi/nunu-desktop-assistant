import type { NunuDb } from '../db/database'
import type {
  ChatBootstrap,
  ChatEvent,
  ChatMessage,
  ChatSendInput,
  ChatSendResult,
  Conversation,
} from '@shared/chat'
import type { ToolName } from '@shared/tools'
import { isProviderConfigured, type Settings } from '@shared/settings'
import type { SettingsStore } from '../services/settings-store'
import type { SecretStore } from '../services/secret-store'
import { listItems } from '../services/items-repo'
import { buildSystemPrompt } from '../brain/prompts'
import {
  ProviderError,
  streamChat,
  type StreamChatInput,
} from '../brain/provider'
import { isAbortError } from '../util/guards'
import type { ProviderMessage, ProviderToolCall } from '../brain/request'
import { createConversationService } from './conversation-service'
import type { ActionBroker } from '../actions/action-broker'
import type { ToolResult } from '../actions/executors'
import { OPENAI_TOOLS, getTool } from '../actions/registry'
import {
  buildToolFollowUpMessages,
  createToolCallAccumulator,
  extractSingleToolCall,
} from '../brain/tool-calls'

export type ChatServiceDeps = {
  db: NunuDb
  settings: SettingsStore
  secrets: SecretStore
  broker: ActionBroker
  executeTool: (name: ToolName, args: unknown) => Promise<ToolResult>
  streamFn?: typeof streamChat
  now?: () => number
  idFn?: () => string
}

export type ChatService = {
  bootstrap(): ChatBootstrap
  send(input: ChatSendInput): ChatSendResult
  abort(streamId: string): Promise<void>
  stopAll(): Promise<void>
  listConversations(): Conversation[]
  getMessages(conversationId: string): ChatMessage[]
}

const HISTORY_LIMIT = 20
const MAX_MEMORY_FACTS = 20
const GENERIC_ACTION_ERROR = 'Action failed. Please try again.'

function summarizeArgs(args: unknown): string {
  let text: string | undefined
  try {
    text = JSON.stringify(args)
  } catch {
    return '{}'
  }
  if (typeof text !== 'string') return '{}'
  return text.slice(0, 500)
}

export function createChatService(
  deps: ChatServiceDeps,
  emit: (event: ChatEvent) => void,
): ChatService {
  const db = deps.db
  const conversations = createConversationService({
    db,
    now: deps.now,
    idFn: deps.idFn,
  })
  const streamFn = deps.streamFn ?? streamChat

  let active: { streamId: string; controller: AbortController; task: Promise<void> } | null = null

  function buildProviderMessages(settings: Settings, conversationId: string): ProviderMessage[] {
    const memoryFacts = listItems(db, 'memory')
      .slice(0, MAX_MEMORY_FACTS)
      .map((item) => item.body)
    const systemPrompt = buildSystemPrompt({
      persona: settings.theme === 'ultron' ? 'ultron' : 'default',
      memoryFacts,
    })
    const history = conversations.latestMessages(conversationId, HISTORY_LIMIT)
    return [
      { role: 'system', content: systemPrompt },
      ...history.map((message): ProviderMessage => ({
        role: message.role,
        content: message.content,
      })),
    ]
  }

  async function executeToolSafely(name: ToolName, args: unknown): Promise<ToolResult> {
    try {
      return await deps.executeTool(name, args)
    } catch {
      return {
        ok: false,
        error: GENERIC_ACTION_ERROR,
        modelText: JSON.stringify({ ok: false, error: GENERIC_ACTION_ERROR }),
      }
    }
  }

  async function runStream(
    streamId: string,
    conversation: Conversation,
    controller: AbortController,
  ): Promise<void> {
    let preamble = ''
    let follow = ''

    function finalContent(): string {
      return [preamble, follow]
        .filter((part) => part.trim().length > 0)
        .join('\n\n')
    }

    function finishDone(content: string, aborted: boolean): void {
      if (content.trim().length === 0) {
        emit({
          type: 'done',
          streamId,
          conversationId: conversation.id,
          messageId: null,
          content: '',
          aborted,
        })
        return
      }
      const saved = conversations.appendMessage(conversation.id, 'assistant', content)
      emit({
        type: 'done',
        streamId,
        conversationId: conversation.id,
        messageId: saved.id,
        content: saved.content,
        aborted,
      })
    }

    function finishAborted(): void {
      deps.broker.cancelStream(streamId)
      finishDone(finalContent(), true)
    }

    try {
      const settings = deps.settings.get()
      const apiKey = deps.secrets.getApiKey()
      const messages = buildProviderMessages(settings, conversation.id)
      const accumulator = createToolCallAccumulator()
      const firstInput: StreamChatInput = {
        settings,
        apiKey,
        messages,
        tools: OPENAI_TOOLS,
        signal: controller.signal,
      }

      for await (const event of streamFn(firstInput)) {
        if (controller.signal.aborted) {
          finishAborted()
          return
        }
        if (event.type === 'text') {
          preamble += event.text
          emit({ type: 'delta', streamId, text: event.text })
        } else if (event.type === 'tool_call_delta') {
          accumulator.push({
            index: event.index,
            id: event.id,
            name: event.name,
            argumentsDelta: event.argumentsDelta,
          })
        }
      }

      if (controller.signal.aborted) {
        finishAborted()
        return
      }

      const calls = accumulator.result()
      if (calls.length === 0) {
        finishDone(preamble, false)
        return
      }

      const extracted = extractSingleToolCall(calls, getTool)
      if (!extracted.ok) {
        emit({
          type: 'error',
          streamId,
          conversationId: conversation.id,
          message: extracted.error,
        })
        return
      }

      const { call } = extracted
      const label = call.definition.preview(call.args).title
      const argsSummary = summarizeArgs(call.args)
      let modelText: string

      if (call.definition.risk === 'read') {
        emit({
          type: 'tool_status',
          streamId,
          tool: call.name,
          label,
          status: 'running',
        })
        const result = await executeToolSafely(call.name, call.args)
        emit({
          type: 'tool_status',
          streamId,
          tool: call.name,
          label,
          status: result.ok ? 'done' : 'error',
        })
        deps.broker.recordAudit({
          tool: call.name,
          argsSummary,
          decision: 'auto',
          outcome: result.ok ? result.summary : result.error,
        })
        modelText = result.modelText
      } else {
        emit({
          type: 'tool_status',
          streamId,
          tool: call.name,
          label,
          status: 'proposed',
        })
        const { decision } = await deps.broker.request({
          streamId,
          tool: call.definition,
          args: call.args,
        })

        if (controller.signal.aborted) {
          deps.broker.recordAudit({
            tool: call.name,
            argsSummary,
            decision: 'denied',
            outcome: 'Cancelled',
          })
          finishAborted()
          return
        }

        if (decision === 'denied' || decision === 'timeout') {
          emit({
            type: 'tool_status',
            streamId,
            tool: call.name,
            label,
            status: decision,
          })
          deps.broker.recordAudit({
            tool: call.name,
            argsSummary,
            decision,
            outcome:
              decision === 'timeout' ? 'Timed out waiting for confirmation' : 'Denied by user',
          })
          modelText =
            decision === 'timeout'
              ? JSON.stringify({ ok: false, error: 'The user did not respond in time.' })
              : JSON.stringify({ ok: false, error: 'The user denied this action.' })
        } else {
          emit({
            type: 'tool_status',
            streamId,
            tool: call.name,
            label,
            status: 'approved',
          })
          emit({
            type: 'tool_status',
            streamId,
            tool: call.name,
            label,
            status: 'running',
          })
          const result = await executeToolSafely(call.name, call.args)
          emit({
            type: 'tool_status',
            streamId,
            tool: call.name,
            label,
            status: result.ok ? 'done' : 'error',
          })
          deps.broker.recordAudit({
            tool: call.name,
            argsSummary,
            decision: 'approved',
            outcome: result.ok ? result.summary : result.error,
          })
          modelText = result.modelText
        }
      }

      if (controller.signal.aborted) {
        finishAborted()
        return
      }

      if (preamble.trim().length > 0) {
        emit({ type: 'delta', streamId, text: '\n\n' })
      }

      const toolCall: ProviderToolCall = {
        id: call.id,
        type: 'function',
        function: {
          name: call.name,
          arguments: JSON.stringify(call.args) ?? '{}',
        },
      }
      const followUpInput: StreamChatInput = {
        settings,
        apiKey,
        messages: buildToolFollowUpMessages({
          messages,
          preamble,
          toolCall,
          modelText,
        }),
        signal: controller.signal,
      }

      for await (const event of streamFn(followUpInput)) {
        if (controller.signal.aborted) {
          finishAborted()
          return
        }
        if (event.type === 'text') {
          follow += event.text
          emit({ type: 'delta', streamId, text: event.text })
        }
      }

      if (controller.signal.aborted) {
        finishAborted()
        return
      }
      finishDone(finalContent(), false)
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) {
        finishAborted()
        return
      }
      const message =
        error instanceof ProviderError
          ? error.message
          : 'Something went wrong. Please try again.'
      emit({
        type: 'error',
        streamId,
        conversationId: conversation.id,
        message,
      })
    }
  }

  return {
    bootstrap(): ChatBootstrap {
      return conversations.bootstrap()
    },

    listConversations(): Conversation[] {
      return conversations.listConversations()
    },

    getMessages(conversationId: string): ChatMessage[] {
      return conversations.getMessages(conversationId)
    },

    send(input: ChatSendInput): ChatSendResult {
      const text = input.text.trim()
      if (text.length === 0) {
        return { accepted: false, error: 'Message cannot be empty.' }
      }
      if (active !== null) {
        return { accepted: false, error: 'Nunu is still responding.' }
      }
      const settings = deps.settings.get()
      if (!isProviderConfigured(settings)) {
        return { accepted: false, error: 'AI brain is offline. Configure a provider in Settings.' }
      }

      let conversation: Conversation
      try {
        conversation = conversations.ensureConversation(input.conversationId, text)
      } catch {
        return { accepted: false, error: 'Conversation not found.' }
      }

      const controller = new AbortController()
      let resolveTask: (() => void) | null = null
      const task = new Promise<void>((resolve) => {
        resolveTask = resolve
      })
      const slot = { streamId: input.streamId, controller, task }
      active = slot

      conversations.appendMessage(conversation.id, 'user', text)
      emit({ type: 'started', streamId: input.streamId, conversation })

      void runStream(input.streamId, conversation, controller).finally(() => {
        // Release this exact slot before waking abort()/stopAll() waiters so a
        // stale task can never clear a newer stream.
        if (active === slot) {
          active = null
        }
        const resolve = resolveTask
        resolveTask = null
        resolve?.()
      })

      return { accepted: true }
    },

    async abort(streamId: string): Promise<void> {
      const current = active
      if (current === null || current.streamId !== streamId) return
      current.controller.abort()
      deps.broker.cancelStream(streamId)
      try {
        await current.task
      } catch {
        // Active task failures are already reported through events.
      }
    },

    async stopAll(): Promise<void> {
      const current = active
      if (current === null) return
      current.controller.abort()
      deps.broker.cancelStream(current.streamId)
      try {
        await current.task
      } catch {
        // Active task failures are already reported through events.
      }
    },
  }
}
