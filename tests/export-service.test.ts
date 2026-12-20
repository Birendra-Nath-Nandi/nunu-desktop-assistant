import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '@shared/settings'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { addAuditEntry } from '../src/main/services/audit-repo'
import {
  addMessage,
  createConversation,
  type ConversationRecord,
} from '../src/main/services/conversations-repo'
import { buildExportPayload } from '../src/main/services/export-service'
import { createItem } from '../src/main/services/items-repo'
import {
  cancelReminder,
  createReminder,
  markReminderFired,
  type ReminderRecord,
} from '../src/main/services/reminders-repo'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

describe('buildExportPayload', () => {
  it('collects all user data with flattened messages and injected export time', () => {
    const note = createItem(db, 'note', 'Buy milk', 100)
    const todo = createItem(db, 'todo', 'Ship Nunu', 200)
    const memory = createItem(db, 'memory', 'Likes tea', 300)

    const scheduled = createReminder(
      db,
      { kind: 'timer', message: 'Scheduled', dueAt: 5000 },
      400,
    )
    const firedSource = createReminder(
      db,
      { kind: 'reminder', message: 'Fired', dueAt: 6000 },
      410,
    )
    const cancelledSource = createReminder(
      db,
      { kind: 'timer', message: 'Cancelled', dueAt: 7000 },
      420,
    )
    const fired = markReminderFired(db, firedSource.id, 450)
    const cancelledResult = cancelReminder(db, cancelledSource.id)
    const cancelled = cancelledResult.ok ? cancelledResult.reminder : null

    const firstConversation = createConversation(db, 'First chat', 600)
    const secondConversation = createConversation(db, 'Second chat', 700)
    addMessage(
      db,
      { conversationId: firstConversation.id, role: 'user', content: 'First hello' },
      610,
    )
    addMessage(
      db,
      { conversationId: firstConversation.id, role: 'assistant', content: 'First reply' },
      620,
    )
    addMessage(
      db,
      { conversationId: secondConversation.id, role: 'user', content: 'Second hello' },
      710,
    )

    addAuditEntry(
      db,
      {
        tool: 'create_note',
        argsSummary: 'Buy milk',
        decision: 'approved',
        outcome: 'Created note',
      },
      800,
    )

    const settings: Settings = {
      ...structuredClone(DEFAULT_SETTINGS),
      onboardingComplete: true,
      voice: { ttsEnabled: true, ttsRate: 1 },
    }

    const payload = buildExportPayload(db, settings, () => 123456)

    expect(payload.app).toBe('Nunu')
    expect(payload.exportedAt).toBe(123456)
    expect(payload.settings).toEqual(settings)
    expect(payload.notes).toEqual([note])
    expect(payload.todos).toEqual([todo])
    expect(payload.memories).toEqual([memory])
    expect(payload.reminders).toEqual([scheduled, fired, cancelled])
    expect(payload.reminders.map((reminder: ReminderRecord) => reminder.status)).toEqual([
      'scheduled',
      'fired',
      'cancelled',
    ])
    expect(payload.conversations.map((conversation: ConversationRecord) => conversation.id)).toEqual([
      secondConversation.id,
      firstConversation.id,
    ])
    expect(payload.messages).toHaveLength(3)
    expect(payload.messages.map((message) => message.content)).toEqual([
      'Second hello',
      'First hello',
      'First reply',
    ])
    expect(payload.messages.map((message) => message.conversationId)).toEqual([
      secondConversation.id,
      firstConversation.id,
      firstConversation.id,
    ])
    expect(payload.auditLog).toHaveLength(1)
    expect(payload.auditLog[0]).toMatchObject({
      tool: 'create_note',
      decision: 'approved',
      createdAt: 800,
    })

    const json = JSON.stringify(payload)
    expect(json).not.toContain('apiKey')
    expect(json).not.toContain('secrets')
    expect(json).not.toContain('test-key')
  })

  it('returns empty collections for an empty database', () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    const payload = buildExportPayload(db, settings, () => 42)

    expect(payload.exportedAt).toBe(42)
    expect(payload.notes).toEqual([])
    expect(payload.todos).toEqual([])
    expect(payload.memories).toEqual([])
    expect(payload.reminders).toEqual([])
    expect(payload.conversations).toEqual([])
    expect(payload.messages).toEqual([])
    expect(payload.auditLog).toEqual([])
  })
})
