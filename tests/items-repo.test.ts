import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import {
  countItems,
  createItem,
  deleteItem,
  findItemByPrefix,
  getItem,
  listItems,
  setItemDone,
} from '../src/main/services/items-repo'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

describe('items repository', () => {
  it('creates, reads, and trims items', () => {
    const created = createItem(db, 'note', '  hello world  ', 100)
    expect(created.body).toBe('hello world')
    expect(created.done).toBe(false)
    expect(created.completedAt).toBeNull()
    expect(getItem(db, created.id)).toEqual(created)
    expect(() => createItem(db, 'note', '   ')).toThrow('Body cannot be empty')
  })

  it('orders items newest first and escapes search queries', () => {
    const first = createItem(db, 'note', 'Alpha 100% done', 100)
    const second = createItem(db, 'note', 'beta_under', 200)
    const third = createItem(db, 'note', 'gamma', 300)
    createItem(db, 'todo', 'Alpha task', 400)

    expect(listItems(db, 'note').map((item) => item.id)).toEqual([third.id, second.id, first.id])
    expect(listItems(db, 'note', { query: 'alpha' }).map((item) => item.id)).toEqual([first.id])
    expect(listItems(db, 'note', { query: '100%' }).map((item) => item.id)).toEqual([first.id])
    expect(listItems(db, 'note', { query: '_' }).map((item) => item.id)).toEqual([second.id])
    expect(listItems(db, 'note', { query: 'beta_under' }).map((item) => item.id)).toEqual([
      second.id,
    ])
    expect(listItems(db, 'todo', { query: 'Alpha' }).map((item) => item.body)).toEqual([
      'Alpha task',
    ])
  })

  it('matches exact IDs first, then prefixes with a minimum length', () => {
    const item = createItem(db, 'memory', 'fact', 100)
    expect(findItemByPrefix(db, item.id)).toEqual({ ok: true, item })
    expect(findItemByPrefix(db, item.id.slice(0, 4))).toEqual({ ok: true, item })
    expect(findItemByPrefix(db, item.id.slice(0, 3))).toEqual({ ok: false, reason: 'not-found' })
    expect(findItemByPrefix(db, 'missing-id')).toEqual({ ok: false, reason: 'not-found' })
  })

  it('detects ambiguous prefixes', () => {
    const first = createItem(db, 'todo', 'one', 100)
    const second = createItem(db, 'todo', 'two', 200)
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-first', first.id)
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-second', second.id)

    expect(findItemByPrefix(db, 'abcd')).toEqual({ ok: false, reason: 'ambiguous' })
  })

  it('updates done/completed timestamps and toggles back to open', () => {
    const item = createItem(db, 'todo', 'task', 100)

    const done = setItemDone(db, item.id.slice(0, 4), true, 250)
    expect(done).toMatchObject({
      ok: true,
      item: { id: item.id, done: true, createdAt: 100, updatedAt: 250, completedAt: 250 },
    })

    const reopened = setItemDone(db, item.id, false, 300)
    expect(reopened).toMatchObject({
      ok: true,
      item: { id: item.id, done: false, createdAt: 100, updatedAt: 300, completedAt: null },
    })

    expect(setItemDone(db, 'ab', true)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('hard-deletes items and counts by kind', () => {
    const item = createItem(db, 'todo', 'task', 100)
    createItem(db, 'note', 'note', 200)

    expect(countItems(db, 'todo')).toBe(1)
    expect(countItems(db, 'note')).toBe(1)
    expect(countItems(db, 'memory')).toBe(0)

    expect(deleteItem(db, item.id.slice(0, 4))).toEqual({ ok: true, item })
    expect(getItem(db, item.id)).toBeNull()
    expect(deleteItem(db, item.id)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('does not allow SQL injection through search or prefixes', () => {
    const item = createItem(db, 'note', "it's safe", 100)
    expect(listItems(db, 'note', { query: "' OR 1=1 --" })).toEqual([])
    expect(findItemByPrefix(db, "abcd' OR 1=1 --")).toEqual({ ok: false, reason: 'not-found' })
    expect(getItem(db, item.id)?.body).toBe("it's safe")
  })
})
