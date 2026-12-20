import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createConversationService } from '../src/main/chat/conversation-service'
import { createConversation, addMessage } from '../src/main/services/conversations-repo'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

function makeService(start = 1000): ReturnType<typeof createConversationService> {
  let tick = start
  return createConversationService({ db, now: () => (tick += 1) })
}

describe('conversation service', () => {
  it('returns an empty bootstrap when there are no conversations', () => {
    const service = makeService()
    expect(service.bootstrap()).toEqual({ conversation: null, messages: [] })
    expect(service.listConversations()).toEqual([])
  })

  it('creates a conversation with a title from the first text', () => {
    const service = makeService()
    const conversation = service.ensureConversation(null, '  Hello   there\nworld  ')
    expect(conversation.title).toBe('Hello there world')
    expect(conversation.createdAt).toBe(1001)
    expect(conversation.updatedAt).toBe(1001)
    expect(service.listConversations()).toEqual([conversation])
  })

  it('truncates long titles and uses New chat for empty text', () => {
    const service = makeService()
    const long = service.ensureConversation(null, 'x'.repeat(60))
    expect(long.title).toBe(`${'x'.repeat(48)}...`)
    const empty = service.ensureConversation(null, '   ')
    expect(empty.title).toBe('New chat')
  })

  it('returns an existing conversation by id and throws for a missing id', () => {
    const service = makeService()
    const created = service.ensureConversation(null, 'First')
    expect(service.ensureConversation(created.id, 'ignored')).toEqual(created)
    expect(() => service.ensureConversation('missing-id', 'text')).toThrow('Conversation not found.')
  })

  it('bootstrap returns the latest conversation with its messages', () => {
    const service = makeService()
    const older = service.ensureConversation(null, 'Older')
    const newer = service.ensureConversation(null, 'Newer')
    service.appendMessage(older.id, 'user', 'old message')
    service.appendMessage(newer.id, 'user', 'hi')
    service.appendMessage(newer.id, 'assistant', 'hello')

    const boot = service.bootstrap()
    expect(boot.conversation?.id).toBe(newer.id)
    expect(boot.messages.map((message) => message.content)).toEqual(['hi', 'hello'])
    expect(boot.messages.map((message) => message.role)).toEqual(['user', 'assistant'])
  })

  it('appends messages and updates the conversation timestamp', () => {
    const service = makeService()
    const conversation = service.ensureConversation(null, 'Chat')
    const message = service.appendMessage(conversation.id, 'user', 'hi')
    expect(message).toEqual({
      id: expect.any(String) as unknown as string,
      conversationId: conversation.id,
      role: 'user',
      content: 'hi',
      createdAt: 1002,
    })
    const refreshed = service.listConversations()[0]
    expect(refreshed.updatedAt).toBe(1002)
  })

  it('throws when appending to or reading messages from a missing conversation', () => {
    const service = makeService()
    expect(() => service.appendMessage('missing', 'user', 'hi')).toThrow('Conversation not found.')
    expect(() => service.getMessages('missing')).toThrow('Conversation not found.')
    expect(() => service.latestMessages('missing', 5)).toThrow('Conversation not found.')
  })

  it('getMessages returns all messages in order and latestMessages applies a limit', () => {
    const service = makeService()
    const conversation = service.ensureConversation(null, 'Chat')
    for (const text of ['m1', 'm2', 'm3', 'm4']) {
      service.appendMessage(conversation.id, 'user', text)
    }
    expect(service.getMessages(conversation.id).map((m) => m.content)).toEqual(['m1', 'm2', 'm3', 'm4'])
    expect(service.latestMessages(conversation.id, 2).map((m) => m.content)).toEqual(['m3', 'm4'])
    expect(service.latestMessages(conversation.id, 0)).toEqual([])
  })

  it('reads data created by the repository directly', () => {
    const seeded = createConversation(db, 'Seeded', 500)
    addMessage(db, { conversationId: seeded.id, role: 'user', content: 'hello' }, 600)
    const service = makeService()
    expect(service.listConversations().map((c) => c.title)).toEqual(['Seeded'])
    expect(service.getMessages(seeded.id).map((m) => m.content)).toEqual(['hello'])
  })
})
