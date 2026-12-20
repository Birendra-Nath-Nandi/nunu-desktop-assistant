import type { CommandResult } from '@shared/commands'
import type { NunuDb } from '../../db/database'
import {
  createItem,
  deleteItem,
  findItemByPrefix,
  listItems,
  setItemDone,
  sortTodoItems,
  type ItemRecord,
} from '../items-repo'
import { shortId } from './format'

const NOTE_USAGE = 'Usage: /note <text> (1–2000 characters)'
const TODO_USAGE = 'Usage: /todo <title> (1–200 chars)'

function resolveTodo(
  db: NunuDb,
  arg: string,
): { ok: true; item: ItemRecord } | { ok: false; error: string } {
  const found = findItemByPrefix(db, arg)
  if (found.ok) {
    if (found.item.kind !== 'todo') {
      return { ok: false, error: 'Todo not found.' }
    }
    return found
  }
  return {
    ok: false,
    error: found.reason === 'ambiguous' ? 'More than one todo matches that id.' : 'Todo not found.',
  }
}

export function createItemsCommands(
  db: NunuDb,
  now: () => number = Date.now,
): Record<string, (args: string) => CommandResult> {
  return {
    '/note': (args) => {
      const text = args.trim()
      if (text.length === 0 || text.length > 2000) {
        return { ok: false, error: NOTE_USAGE }
      }

      const item = createItem(db, 'note', text, now())
              return { ok: true, kind: 'text', text: `Note saved (#${shortId(item.id)}).` }
    },

    '/notes': (args) => {
      const query = args.trim()
      const notes = listItems(db, 'note', query.length > 0 ? { query } : undefined)
      if (notes.length === 0) {
        return { ok: true, kind: 'text', text: 'No notes yet. Create one with /note <text>. Future-you is waiting.' }
      }

      return {
        ok: true,
        kind: 'list',
        title: 'Notes',
        items: notes.map((note) => ({ id: shortId(note.id), text: note.body })),
      }
    },

    '/todo': (args) => {
      const value = args.trim()
      if (value.length === 0) return { ok: false, error: TODO_USAGE }

      if (/^done\s+/.test(value)) {
        const resolved = resolveTodo(db, value.slice('done '.length).trim())
        if (!resolved.ok) return { ok: false, error: resolved.error }
        const updated = setItemDone(db, resolved.item.id, true, now())
        return updated.ok
          ? { ok: true, kind: 'text', text: `Todo marked done (#${shortId(updated.item.id)}).` }
          : { ok: false, error: 'Todo not found.' }
      }

      if (/^undone\s+/.test(value)) {
        const resolved = resolveTodo(db, value.slice('undone '.length).trim())
        if (!resolved.ok) return { ok: false, error: resolved.error }
        const updated = setItemDone(db, resolved.item.id, false, now())
        return updated.ok
          ? { ok: true, kind: 'text', text: `Todo reopened (#${shortId(updated.item.id)}).` }
          : { ok: false, error: 'Todo not found.' }
      }

      if (/^delete\s+/.test(value)) {
        const resolved = resolveTodo(db, value.slice('delete '.length).trim())
        if (!resolved.ok) return { ok: false, error: resolved.error }
        const deleted = deleteItem(db, resolved.item.id)
        return deleted.ok
          ? { ok: true, kind: 'text', text: `Todo deleted (#${shortId(deleted.item.id)}).` }
          : { ok: false, error: 'Todo not found.' }
      }

      if (value.length > 200) return { ok: false, error: TODO_USAGE }
      const item = createItem(db, 'todo', value, now())
      return { ok: true, kind: 'text', text: `Todo added (#${shortId(item.id)}): ${item.body}` }
    },

    '/todos': () => {
      const ordered = sortTodoItems(listItems(db, 'todo'))
      if (ordered.length === 0) {
        return { ok: true, kind: 'text', text: 'No todos yet. Add one with /todo <title>. Optimism looks good on you.' }
      }

      return {
        ok: true,
        kind: 'list',
        title: 'Todos',
        items: ordered.map((todo) => ({
          id: shortId(todo.id),
          text: todo.body,
          done: todo.done,
        })),
      }
    },
  }
}
