import { beforeEach, describe, expect, it } from 'vitest'
import { useChatStore } from '../src/renderer/src/stores/chatStore'
import type { ChatItem } from '../src/renderer/src/stores/chatStore'
import type { Conversation } from '@shared/chat'

const conversation: Conversation = {
  id: 'conv-1',
  title: 'Hello',
  createdAt: 1,
  updatedAt: 2,
}

function assistant(id: string): Extract<ChatItem, { kind: 'assistant' }> {
  const item = useChatStore.getState().items.find((entry) => entry.id === id)
  if (!item || item.kind !== 'assistant') throw new Error(`assistant ${id} not found`)
  return item
}

beforeEach(() => {
  useChatStore.getState().resetChat()
  useChatStore.getState().setConversations([])
})

describe('useChatStore', () => {
  it('starts empty', () => {
    const state = useChatStore.getState()
    expect(state.items).toEqual([])
    expect(state.draft).toBe('')
    expect(state.isStreaming).toBe(false)
    expect(state.conversationId).toBeNull()
    expect(state.conversations).toEqual([])
  })

  it('sets the draft', () => {
    useChatStore.getState().setDraft('hello')
    expect(useChatStore.getState().draft).toBe('hello')
  })

  it('appends trimmed user messages and ignores empty ones', () => {
    useChatStore.getState().appendUser('  hi there  ')
    useChatStore.getState().appendUser('   ')

    const items = useChatStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ kind: 'user', content: 'hi there' })
    expect(items[0]?.id).toBeTruthy()
  })

  it('begins an assistant item and appends deltas', () => {
    useChatStore.getState().beginAssistant('a1')
    expect(assistant('a1')).toMatchObject({ content: '', streaming: true })

    useChatStore.getState().appendDelta('a1', 'Hello')
    useChatStore.getState().appendDelta('a1', ' world')
    useChatStore.getState().appendDelta('missing', 'ignored')

    expect(assistant('a1').content).toBe('Hello world')
    expect(useChatStore.getState().items).toHaveLength(1)
  })

  it('sets tool status on the matching assistant', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().setToolStatus('a1', 'Opening notes', 'running')

    expect(assistant('a1')).toMatchObject({ toolLabel: 'Opening notes', toolStatus: 'running' })
  })

  it('finishes an assistant with content', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().finishAssistant('a1', 'done')

    expect(assistant('a1')).toMatchObject({ content: 'done', streaming: false, error: false })
  })

  it('removes an aborted assistant when content is empty', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().finishAssistant('a1', '   ', true)

    expect(useChatStore.getState().items).toEqual([])
  })

  it('keeps an aborted assistant when content exists', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().finishAssistant('a1', 'partial', true)

    expect(assistant('a1')).toMatchObject({ content: 'partial', streaming: false })
  })

  it('fails an existing assistant in place', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().failAssistant('a1', 'boom')

    expect(useChatStore.getState().items).toHaveLength(1)
    expect(assistant('a1')).toMatchObject({ content: 'boom', streaming: false, error: true })
  })

  it('fails by appending when the id is missing', () => {
    useChatStore.getState().failAssistant('new-id', 'offline')

    const items = useChatStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      kind: 'assistant',
      id: 'new-id',
      content: 'offline',
      error: true,
    })
  })

  it('appends command results with unique ids', () => {
    const result = { ok: true as const, kind: 'text' as const, text: 'ok' }
    useChatStore.getState().appendCommand('/note hi', result)
    useChatStore.getState().appendCommand('/note hi', result)

    const items = useChatStore.getState().items
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ kind: 'command', command: '/note hi', result })
    expect(items[0]?.id).not.toBe(items[1]?.id)
  })

  it('sets streaming, conversation id, and conversations', () => {
    useChatStore.getState().setStreaming(true)
    useChatStore.getState().setConversationId('conv-1')
    useChatStore.getState().setConversations([conversation])

    const state = useChatStore.getState()
    expect(state.isStreaming).toBe(true)
    expect(state.conversationId).toBe('conv-1')
    expect(state.conversations).toEqual([conversation])
  })

  it('clears items but keeps the conversation id', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().setConversationId('conv-1')
    useChatStore.getState().clearItems()

    expect(useChatStore.getState().items).toEqual([])
    expect(useChatStore.getState().conversationId).toBe('conv-1')
  })

  it('resets chat state but keeps conversations', () => {
    useChatStore.getState().beginAssistant('a1')
    useChatStore.getState().setDraft('draft')
    useChatStore.getState().setStreaming(true)
    useChatStore.getState().setConversationId('conv-1')
    useChatStore.getState().setConversations([conversation])

    useChatStore.getState().resetChat()

    const state = useChatStore.getState()
    expect(state.items).toEqual([])
    expect(state.draft).toBe('')
    expect(state.isStreaming).toBe(false)
    expect(state.conversationId).toBeNull()
    expect(state.conversations).toEqual([conversation])
  })
})
