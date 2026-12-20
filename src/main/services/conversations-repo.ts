import type { NunuDb } from '../db/database'

export interface ConversationRecord {
  id: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface MessageRecord {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

interface ConversationRow {
  id: string
  title: string
  created_at: number
  updated_at: number
}

interface MessageRow {
  id: string
  conversation_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: number
}

const CONVERSATION_COLUMNS = 'id, title, created_at, updated_at'
const MESSAGE_COLUMNS = 'id, conversation_id, role, content, created_at'

function mapConversation(row: ConversationRow): ConversationRecord {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
  }
}

function nowValue(now?: number): number {
  return now ?? Date.now()
}

export function createConversation(
  db: NunuDb,
  title: string,
  now?: number,
): ConversationRecord {
  const timestamp = nowValue(now)
  const id = crypto.randomUUID()

  db.prepare(
    'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)',
  ).run(id, title, timestamp, timestamp)

  return { id, title, createdAt: timestamp, updatedAt: timestamp }
}

export function touchConversation(db: NunuDb, id: string, now?: number): void {
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(nowValue(now), id)
}

export function listConversations(db: NunuDb): ConversationRecord[] {
  const rows = db
    .prepare(`SELECT ${CONVERSATION_COLUMNS} FROM conversations ORDER BY updated_at DESC`)
    .all() as unknown as ConversationRow[]
  return rows.map(mapConversation)
}

export function getConversation(db: NunuDb, id: string): ConversationRecord | null {
  const row = db
    .prepare(`SELECT ${CONVERSATION_COLUMNS} FROM conversations WHERE id = ?`)
    .get(id) as ConversationRow | undefined
  return row ? mapConversation(row) : null
}

export function addMessage(
  db: NunuDb,
  input: { conversationId: string; role: 'user' | 'assistant'; content: string },
  now?: number,
): MessageRecord {
  const timestamp = nowValue(now)
  const id = crypto.randomUUID()

  db.prepare(
    'INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, input.conversationId, input.role, input.content, timestamp)
  touchConversation(db, input.conversationId, timestamp)

  return {
    id,
    conversationId: input.conversationId,
    role: input.role,
    content: input.content,
    createdAt: timestamp,
  }
}

export function listMessages(
  db: NunuDb,
  conversationId: string,
  limit?: number,
): MessageRecord[] {
  if (limit === undefined) {
    const rows = db
      .prepare(
        `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`,
      )
      .all(conversationId) as unknown as MessageRow[]
    return rows.map(mapMessage)
  }

  const normalizedLimit = Math.max(0, Math.floor(limit))
  if (normalizedLimit === 0) return []

  const rows = db
    .prepare(
      `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?`,
    )
    .all(conversationId, normalizedLimit) as unknown as MessageRow[]
  return rows.map(mapMessage).reverse()
}

export function latestConversation(db: NunuDb): ConversationRecord | null {
  const row = db
    .prepare(`SELECT ${CONVERSATION_COLUMNS} FROM conversations ORDER BY updated_at DESC LIMIT 1`)
    .get() as ConversationRow | undefined
  return row ? mapConversation(row) : null
}

export function deleteAllConversations(db: NunuDb): void {
  db.exec('DELETE FROM conversations')
}
