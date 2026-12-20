import type { Settings } from '@shared/settings'
import type { NunuDb } from '../db/database'
import { listAuditEntries, type AuditEntry } from './audit-repo'
import {
  listConversations,
  listMessages,
  type ConversationRecord,
  type MessageRecord,
} from './conversations-repo'
import { listItems, type ItemRecord } from './items-repo'
import { listReminders, type ReminderRecord } from './reminders-repo'

export interface ExportPayload {
  app: 'Nunu'
  exportedAt: number
  settings: Settings
  notes: ItemRecord[]
  todos: ItemRecord[]
  memories: ItemRecord[]
  reminders: ReminderRecord[]
  conversations: ConversationRecord[]
  messages: MessageRecord[]
  auditLog: AuditEntry[]
}

export function buildExportPayload(
  db: NunuDb,
  settings: Settings,
  now: () => number = Date.now,
): ExportPayload {
  const conversations = listConversations(db)
  const messages = conversations.flatMap((conversation) => listMessages(db, conversation.id))

  return {
    app: 'Nunu',
    exportedAt: now(),
    settings,
    notes: listItems(db, 'note'),
    todos: listItems(db, 'todo'),
    memories: listItems(db, 'memory'),
    reminders: listReminders(db),
    conversations,
    messages,
    auditLog: listAuditEntries(db, 1000),
  }
}
