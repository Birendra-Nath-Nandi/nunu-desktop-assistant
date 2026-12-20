import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import {
  addMessage,
  createConversation,
  deleteAllConversations,
  getConversation,
  latestConversation,
  listConversations,
  listMessages,
  touchConversation,
} from '../src/main/services/conversations-repo'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

describe('conversations repository', () => {
  it('creates and retrieves conversations', () => {
    const conversation = createConversation(db, 'First chat', 100)
    expect(conversation).toEqual({
      id: expect.any(String) as unknown as string,
      title: 'First chat',
      createdAt: 100,
      updatedAt: 100,
    })
    expect(getConversation(db, conversation.id)).toEqual(conversation)
    expect(getConversation(db, 'missing')).toBeNull()
  })

  it('lists conversations by most recently updated and finds the latest', () => {
    const first = createConversation(db, 'First', 100)
    const second = createConversation(db, 'Second', 200)
    touchConversation(db, first.id, 300)

    expect(listConversations(db).map((conversation) => conversation.id)).toEqual([
      first.id,
      second.id,
    ])
    expect(latestConversation(db)?.id).toBe(first.id)
  })

  it('returns messages in chronological order and updates conversation timestamps', () => {
    const conversation = createConversation(db, 'Chat', 100)
    const first = addMessage(db, { conversationId: conversation.id, role: 'user', content: 'hi' }, 200)
    const second = addMessage(
      db,
      { conversationId: conversation.id, role: 'assistant', content: 'hello' },
      300,
    )

    expect(listMessages(db, conversation.id)).toEqual([first, second])
    expect(getConversation(db, conversation.id)?.updatedAt).toBe(300)
  })

  it('returns the last N messages still in ascending order', () => {
    const conversation = createConversation(db, 'Chat', 100)
    const messages = [1, 2, 3, 4].map((value) =>
      addMessage(
        db,
        { conversationId: conversation.id, role: 'user', content: `m${value}` },
        100 + value,
      ),
    )

    expect(listMessages(db, conversation.id, 2)).toEqual([messages[2], messages[3]])
    expect(listMessages(db, conversation.id, 10)).toEqual(messages)
    expect(listMessages(db, conversation.id, 0)).toEqual([])
  })

  it('deletes all conversations and their messages', () => {
    const conversation = createConversation(db, 'Chat', 100)
    addMessage(db, { conversationId: conversation.id, role: 'user', content: 'hi' }, 200)

    deleteAllConversations(db)

    expect(listConversations(db)).toEqual([])
    expect(listMessages(db, conversation.id)).toEqual([])
    expect(latestConversation(db)).toBeNull()
  })
})
