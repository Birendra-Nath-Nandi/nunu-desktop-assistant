import { useEffect, useRef } from 'react'
import { parseCommandInput, type ParsedCommandInput } from '@shared/command-input'
import { COMMANDS, type CommandResult } from '@shared/commands'
import type { ChatEvent, ChatMessage, ChatSendResult, Conversation } from '@shared/chat'
import { isProviderConfigured } from '@shared/settings'
import { executeClientCommand, type ClientCommandContext } from '../lib/client-commands'
import { playSfx } from '../lib/sfx'
import { useActionStore } from '../stores/actionStore'
import { useChatStore } from '../stores/chatStore'
import { useFocusStore } from '../stores/focusStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useToastStore } from '../stores/toastStore'
import { useUiStore } from '../stores/uiStore'

export interface ChatController {
  send(raw: string): Promise<void>
  stop(): void
  respondToAction(approved: boolean): Promise<void>
  refreshConversations(): Promise<void>
  openConversation(id: string): Promise<void>
  newChat(): Promise<void>
  isStreaming: boolean
}

export const UNKNOWN_COMMAND = 'Unknown command. Type /help for the list. It is shorter than guessing.'
export const OFFLINE_NOTICE = 'AI brain is offline. Configure a provider in Settings.'
const COMMAND_FAILED = 'Command failed. Try again.'
const SEND_FAILED = 'Could not send the message. Please try again.'
const CHAT_ERROR_TITLE = 'Chat error'
const HISTORY_FAILED = 'Could not load conversations. Please try again.'
const OPEN_FAILED = 'Could not open conversation. Please try again.'

function createClientCommandContext(): ClientCommandContext {
  return {
    getSettings: () => useSettingsStore.getState().settings,
    updateSettings: async (update) => {
      await useSettingsStore.getState().update(update)
    },
    clearChat: () => useChatStore.getState().clearItems(),
    newChat: () => useChatStore.getState().resetChat(),
    startFocus: (minutes) => useFocusStore.getState().start(minutes),
    openShortcuts: () => useUiStore.getState().setShortcutsOpen(true),
    toast: (input) => {
      useToastStore.getState().push(input)
    },
  }
}

async function runCommand(parsed: ParsedCommandInput, raw: string): Promise<void> {
  const catalog = COMMANDS.find((command) => command.name === parsed.name)
  if (!catalog) {
    useChatStore.getState().appendCommand(parsed.name, { ok: false, error: UNKNOWN_COMMAND })
    playSfx('error')
    return
  }

  let result: CommandResult
  try {
    if (catalog.scope === 'client') {
      result = await executeClientCommand(parsed, createClientCommandContext())
    } else {
      result = await window.nunu.command.execute(raw)
    }
  } catch {
    result = { ok: false, error: COMMAND_FAILED }
  }

  useChatStore.getState().appendCommand(parsed.name, result)
  playSfx(result.ok ? 'success' : 'error')
}

function applyMessages(messages: ChatMessage[]): void {
  const store = useChatStore.getState()
  for (const message of messages) {
    if (message.role === 'user') {
      store.appendUser(message.content)
    } else {
      store.beginAssistant(message.id)
      store.finishAssistant(message.id, message.content)
    }
  }
}

function applyBootstrap(conversation: Conversation | null, messages: ChatMessage[]): void {
  const store = useChatStore.getState()
  store.setConversationId(conversation ? conversation.id : null)
  if (store.items.length > 0) return
  applyMessages(messages)
}

function pushErrorToast(message: string): void {
  useToastStore.getState().push({ title: CHAT_ERROR_TITLE, message, tone: 'error' })
}

async function refreshConversationList(): Promise<void> {
  try {
    const conversations = await window.nunu.chat.listConversations()
    useChatStore.getState().setConversations(conversations)
  } catch {
    pushErrorToast(HISTORY_FAILED)
  }
}

function handleChatEvent(event: ChatEvent, streamIdRef: { current: string | null }): void {
  const store = useChatStore.getState()

  switch (event.type) {
    case 'started': {
      store.setConversationId(event.conversation.id)
      const others = store.conversations.filter(
        (conversation) => conversation.id !== event.conversation.id,
      )
      store.setConversations([event.conversation, ...others])
      break
    }
    case 'delta':
      store.appendDelta(event.streamId, event.text)
      break
    case 'tool_status':
      store.setToolStatus(event.streamId, event.label, event.status)
      if (event.status !== 'proposed') useActionStore.getState().clearProposal()
      break
    case 'done':
      store.finishAssistant(event.streamId, event.content, event.aborted)
      store.setConversationId(event.conversationId)
      store.setStreaming(false)
      if (streamIdRef.current === event.streamId) streamIdRef.current = null
      void refreshConversationList()
      if (
        !event.aborted &&
        event.content.trim().length > 0 &&
        useSettingsStore.getState().settings.voice.ttsEnabled
      ) {
        void window.nunu.voice.speak(event.content).catch(() => {})
      }
      break
    case 'error':
      store.failAssistant(event.streamId, event.message)
      store.setStreaming(false)
      if (streamIdRef.current === event.streamId) streamIdRef.current = null
      pushErrorToast(event.message)
      playSfx('error')
      break
  }
}

export function useChatController(): ChatController {
  const streamIdRef = useRef<string | null>(null)
  const isStreaming = useChatStore((state) => state.isStreaming)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const chat = window.nunu.chat
    const unsubscribe = chat.onEvent((event) => handleChatEvent(event, streamIdRef))
    const unsubscribeActions = window.nunu.actions.onProposed((proposal) => {
      useActionStore.getState().setProposal(proposal)
    })
    let cancelled = false

    void (async () => {
      try {
        const bootstrap = await chat.bootstrap()
        if (cancelled) return
        applyBootstrap(bootstrap.conversation, bootstrap.messages)
      } catch {
        // Keep the chat as-is when bootstrap fails.
      }

      try {
        const conversations = await chat.listConversations()
        if (cancelled) return
        useChatStore.getState().setConversations(conversations)
      } catch {
        // Keep the existing conversation list when loading fails.
      }
    })()

    return () => {
      cancelled = true
      unsubscribe()
      unsubscribeActions()
    }
  }, [])

  async function send(raw: string): Promise<void> {
    const input = raw.trim()
    if (input.length === 0 || useChatStore.getState().isStreaming) return

    const parsed = parseCommandInput(input)
    if (parsed) {
      await runCommand(parsed, input)
      return
    }

    if (!isProviderConfigured(useSettingsStore.getState().settings)) {
      useChatStore.getState().appendUser(input)
      useChatStore.getState().failAssistant(crypto.randomUUID(), OFFLINE_NOTICE)
      return
    }

    void window.nunu.voice.stop().catch(() => {})
    playSfx('send')

    const streamId = crypto.randomUUID()
    const store = useChatStore.getState()
    store.appendUser(input)
    store.beginAssistant(streamId)
    store.setStreaming(true)
    streamIdRef.current = streamId

    let result: ChatSendResult
    try {
      result = await window.nunu.chat.send({
        streamId,
        conversationId: useChatStore.getState().conversationId,
        text: input,
      })
    } catch {
      result = { accepted: false, error: SEND_FAILED }
    }

    if (!result.accepted) {
      const current = useChatStore.getState()
      current.failAssistant(streamId, result.error)
      current.setStreaming(false)
      if (streamIdRef.current === streamId) streamIdRef.current = null
      pushErrorToast(result.error)
    }
  }

  function stop(): void {
    const activeId = streamIdRef.current
    if (activeId !== null) {
      void window.nunu.chat.abort(activeId).catch(() => {
        // Abort errors are ignored; the done event finalizes the message.
      })
    }
    void window.nunu.voice.stop().catch(() => {})
  }

  async function respondToAction(approved: boolean): Promise<void> {
    const proposal = useActionStore.getState().proposal
    if (proposal === null) return
    try {
      await window.nunu.actions.respond({ actionId: proposal.actionId, approved })
    } catch {
      pushErrorToast('Could not send your decision.')
      return
    }
    useActionStore.getState().clearProposal(proposal.actionId)
  }

  async function refreshConversations(): Promise<void> {
    await refreshConversationList()
  }

  async function openConversation(id: string): Promise<void> {
    if (useChatStore.getState().isStreaming) return
    void window.nunu.voice.stop().catch(() => {})

    let messages: ChatMessage[]
    try {
      messages = await window.nunu.chat.getMessages(id)
    } catch {
      pushErrorToast(OPEN_FAILED)
      return
    }

    const store = useChatStore.getState()
    store.clearItems()
    store.setConversationId(id)
    store.setDraft('')
    applyMessages(messages)
    await refreshConversations()
  }

  async function newChat(): Promise<void> {
    if (useChatStore.getState().isStreaming) return
    void window.nunu.voice.stop().catch(() => {})
    useChatStore.getState().resetChat()
    await refreshConversations()
  }

  return {
    send,
    stop,
    respondToAction,
    refreshConversations,
    openConversation,
    newChat,
    isStreaming,
  }
}
