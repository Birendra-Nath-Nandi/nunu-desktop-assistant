import type { CommandResult } from '@shared/commands'
import type { NunuDb } from '../../db/database'
import { countItems, createItem, deleteItem, findItemByPrefix, listItems } from '../items-repo'
import { shortId } from './format'

const MEMORY_USAGE = 'Usage: /remember <fact> (1–500 characters)'
const FORGET_USAGE = 'Usage: /forget <id>'
const MEMORY_FULL = 'Memory is full (max 100 facts). Forget something first. Selectively.'
const MAX_MEMORY_ITEMS = 100

export function createMemoryCommands(
  db: NunuDb,
  now: () => number = Date.now,
): Record<string, (args: string) => CommandResult> {
  return {
    '/remember': (args) => {
      const fact = args.trim()
      if (fact.length === 0 || fact.length > 500) {
        return { ok: false, error: MEMORY_USAGE }
      }
      if (countItems(db, 'memory') >= MAX_MEMORY_ITEMS) {
        return { ok: false, error: MEMORY_FULL }
      }

      const item = createItem(db, 'memory', fact, now())
      return { ok: true, kind: 'text', text: `Remembered (#${shortId(item.id)}).` }
    },

    '/memories': () => {
      const memories = listItems(db, 'memory')
      if (memories.length === 0) {
        return { ok: true, kind: 'text', text: 'Nothing stored yet. Use /remember <fact>. Nunu promises not to bring it up.' }
      }

      return {
        ok: true,
        kind: 'list',
        title: 'Memory',
        items: memories.map((memory) => ({ id: shortId(memory.id), text: memory.body })),
      }
    },

    '/forget': (args) => {
      const value = args.trim()
      if (value.length === 0) return { ok: false, error: FORGET_USAGE }

      const found = findItemByPrefix(db, value)
      if (!found.ok) {
        return {
          ok: false,
          error:
            found.reason === 'ambiguous'
              ? 'More than one memory matches that id.'
              : 'Memory not found.',
        }
      }
      if (found.item.kind !== 'memory') {
        return { ok: false, error: 'Memory not found.' }
      }

      const deleted = deleteItem(db, found.item.id)
      return deleted.ok
        ? { ok: true, kind: 'text', text: `Forgotten (#${shortId(deleted.item.id)}).` }
        : { ok: false, error: 'Memory not found.' }
    },
  }
}
