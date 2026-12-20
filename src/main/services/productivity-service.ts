import type { MemoryFact, Note, Reminder, Todo } from '@shared/api'
import type { NunuDb } from '../db/database'
import {
  countItems,
  createItem,
  deleteItem,
  listItems,
  setItemDone,
  sortTodoItems,
  type ItemRecord,
} from './items-repo'
import type { ReminderRecord } from './reminders-repo'

export interface ReminderStore {
  list(): ReminderRecord[]
  cancel(
    idOrPrefix: string,
  ): { ok: true; reminder: ReminderRecord } | { ok: false; error: string }
}

function mapNote(item: ItemRecord): Note {
  return {
    id: item.id,
    body: item.body,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

function mapTodo(item: ItemRecord): Todo {
  return {
    id: item.id,
    title: item.body,
    done: item.done,
    createdAt: item.createdAt,
    completedAt: item.completedAt,
  }
}

function mapMemory(item: ItemRecord): MemoryFact {
  return {
    id: item.id,
    fact: item.body,
    createdAt: item.createdAt,
  }
}

function failureMessage(
  reason: 'not-found' | 'ambiguous',
  notFound: string,
  ambiguous: string,
): string {
  return reason === 'ambiguous' ? ambiguous : notFound
}

export function createProductivityService(deps: {
  db: NunuDb
  reminders: ReminderStore
  now?: () => number
}) {
  const { db } = deps
  const now = deps.now ?? Date.now

  function listNotes(query?: string): Note[] {
    const trimmed = query?.trim()
    const items = listItems(db, 'note', trimmed ? { query: trimmed } : undefined)
    return items.map(mapNote)
  }

  function createNote(body: string): Note {
    const trimmed = body.trim()
    if (trimmed.length === 0 || trimmed.length > 2000) {
      throw new Error('Note must be 1–2000 characters.')
    }
    return mapNote(createItem(db, 'note', trimmed, now()))
  }

  function removeNote(idOrPrefix: string): void {
    const result = deleteItem(db, idOrPrefix)
    if (!result.ok) {
      throw new Error(
        failureMessage(
          result.reason,
          'Note not found.',
          'More than one note matches that id.',
        ),
      )
    }
  }

  function listTodos(): Todo[] {
    return sortTodoItems(listItems(db, 'todo')).map(mapTodo)
  }

  function addTodo(title: string): Todo {
    const trimmed = title.trim()
    if (trimmed.length === 0 || trimmed.length > 200) {
      throw new Error('Todo title must be 1–200 characters.')
    }
    return mapTodo(createItem(db, 'todo', trimmed, now()))
  }

  function setTodoDone(idOrPrefix: string, done: boolean): Todo {
    const result = setItemDone(db, idOrPrefix, done, now())
    if (!result.ok) {
      throw new Error(
        failureMessage(
          result.reason,
          'Todo not found.',
          'More than one todo matches that id.',
        ),
      )
    }
    return mapTodo(result.item)
  }

  function removeTodo(idOrPrefix: string): void {
    const result = deleteItem(db, idOrPrefix)
    if (!result.ok) {
      throw new Error(
        failureMessage(
          result.reason,
          'Todo not found.',
          'More than one todo matches that id.',
        ),
      )
    }
  }

  function listMemories(): MemoryFact[] {
    return listItems(db, 'memory').map(mapMemory)
  }

  function addMemory(fact: string): MemoryFact {
    const trimmed = fact.trim()
    if (trimmed.length === 0 || trimmed.length > 500) {
      throw new Error('Memory fact must be 1–500 characters.')
    }
    if (countItems(db, 'memory') >= 100) {
      throw new Error('Memory is full (max 100 facts). Forget something first. Selectively.')
    }
    return mapMemory(createItem(db, 'memory', trimmed, now()))
  }

  function removeMemory(idOrPrefix: string): void {
    const result = deleteItem(db, idOrPrefix)
    if (!result.ok) {
      throw new Error(
        failureMessage(
          result.reason,
          'Memory fact not found.',
          'More than one memory fact matches that id.',
        ),
      )
    }
  }

  function listReminders(): Reminder[] {
    return deps.reminders.list()
  }

  function cancelReminder(idOrPrefix: string): void {
    const result = deps.reminders.cancel(idOrPrefix)
    if (!result.ok) throw new Error(result.error)
  }

  return {
    listNotes,
    createNote,
    removeNote,
    listTodos,
    addTodo,
    setTodoDone,
    removeTodo,
    listMemories,
    addMemory,
    removeMemory,
    listReminders,
    cancelReminder,
  }
}

export type ProductivityService = ReturnType<typeof createProductivityService>
