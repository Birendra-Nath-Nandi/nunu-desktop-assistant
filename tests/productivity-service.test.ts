import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createItem } from '../src/main/services/items-repo'
import type { ReminderRecord } from '../src/main/services/reminders-repo'
import {
  createProductivityService,
  type ReminderStore,
} from '../src/main/services/productivity-service'

let db: NunuDb
let currentNow: number

function createFakeReminders(initial: ReminderRecord[] = []) {
  let reminders = initial.map((reminder) => ({ ...reminder }))
  const cancelled: string[] = []

  const store: ReminderStore = {
    list: () => reminders.map((reminder) => ({ ...reminder })),
    cancel: (idOrPrefix) => {
      cancelled.push(idOrPrefix)
      const found = reminders.find(
        (reminder) =>
          reminder.status === 'scheduled' &&
          (reminder.id === idOrPrefix || reminder.id.startsWith(idOrPrefix)),
      )
      if (!found) return { ok: false, error: 'Nothing scheduled matches that id.' }
      const updated: ReminderRecord = { ...found, status: 'cancelled' }
      reminders = reminders.map((reminder) => (reminder.id === found.id ? updated : reminder))
      return { ok: true, reminder: updated }
    },
  }

  return { store, cancelled }
}

function setup(initialReminders?: ReminderRecord[]) {
  const reminders = createFakeReminders(initialReminders)
  const service = createProductivityService({
    db,
    reminders: reminders.store,
    now: () => currentNow,
  })
  return { service, ...reminders }
}

beforeEach(() => {
  db = openDatabase(':memory:')
  currentNow = 1000
})

afterEach(() => {
  db.close()
})

describe('productivity notes', () => {
  it('creates, lists, searches, and removes notes', () => {
    const { service } = setup()

    currentNow = 100
    const first = service.createNote('  First note  ')
    expect(first).toEqual({
      id: first.id,
      body: 'First note',
      createdAt: 100,
      updatedAt: 100,
    })

    currentNow = 200
    const second = service.createNote('Second note about 100% focus')
    expect(second.createdAt).toBe(200)

    expect(service.listNotes().map((note) => note.id)).toEqual([second.id, first.id])
    expect(service.listNotes('  first  ').map((note) => note.body)).toEqual(['First note'])
    expect(service.listNotes('100%').map((note) => note.id)).toEqual([second.id])
    expect(service.listNotes('   ')).toHaveLength(2)

    service.removeNote(first.id.slice(0, 8))
    expect(service.listNotes().map((note) => note.id)).toEqual([second.id])
    expect(() => service.removeNote(first.id)).toThrow('Note not found.')
  })

  it('rejects blank and over-long note bodies', () => {
    const { service } = setup()

    expect(() => service.createNote('')).toThrow('Note must be 1–2000 characters.')
    expect(() => service.createNote('   ')).toThrow('Note must be 1–2000 characters.')
    expect(() => service.createNote('x'.repeat(2001))).toThrow('Note must be 1–2000 characters.')
    expect(service.createNote('x'.repeat(2000)).body).toHaveLength(2000)
  })

  it('reports ambiguous note ids', () => {
    const { service } = setup()
    const first = service.createNote('one')
    const second = service.createNote('two')
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-note-1', first.id)
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-note-2', second.id)

    expect(() => service.removeNote('abcd')).toThrow('More than one note matches that id.')
  })
})

describe('productivity todos', () => {
  it('lists open todos before done ones, newest first in each group', () => {
    const { service } = setup()

    currentNow = 100
    const openOld = service.addTodo('old open')
    currentNow = 300
    const openNew = service.addTodo('  new open  ')
    expect(openNew.title).toBe('new open')
    currentNow = 200
    const doneOld = service.addTodo('old done')
    currentNow = 400
    const doneNew = service.addTodo('new done')

    currentNow = 450
    service.setTodoDone(doneOld.id, true)
    currentNow = 550
    service.setTodoDone(doneNew.id, true)

    const todos = service.listTodos()
    expect(todos.map((todo) => todo.id)).toEqual([
      openNew.id,
      openOld.id,
      doneNew.id,
      doneOld.id,
    ])
    expect(todos.map((todo) => todo.title)).toEqual(['new open', 'old open', 'new done', 'old done'])
    expect(todos[2]).toMatchObject({ done: true, createdAt: 400, completedAt: 550 })
    expect(todos[3]).toMatchObject({ done: true, createdAt: 200, completedAt: 450 })
    expect(todos[0]).toMatchObject({ done: false, completedAt: null })
  })

  it('breaks createdAt ties by id descending', () => {
    const { service } = setup()
    currentNow = 100
    const first = service.addTodo('first')
    const second = service.addTodo('second')

    const ids = service.listTodos().map((todo) => todo.id)
    expect(ids).toEqual([first.id, second.id].sort().reverse())
  })

  it('toggles done state, sets and clears completedAt, and removes todos', () => {
    const { service } = setup()

    currentNow = 100
    const todo = service.addTodo('toggle me')

    currentNow = 250
    expect(service.setTodoDone(todo.id.slice(0, 8), true)).toEqual({
      id: todo.id,
      title: 'toggle me',
      done: true,
      createdAt: 100,
      completedAt: 250,
    })

    currentNow = 300
    expect(service.setTodoDone(todo.id, false)).toMatchObject({
      id: todo.id,
      done: false,
      completedAt: null,
    })

    expect(service.listTodos()).toHaveLength(1)
    service.removeTodo(todo.id.slice(0, 8))
    expect(service.listTodos()).toEqual([])
    expect(() => service.removeTodo(todo.id)).toThrow('Todo not found.')
    expect(() => service.setTodoDone(todo.id, true)).toThrow('Todo not found.')
  })

  it('validates todo titles', () => {
    const { service } = setup()

    expect(() => service.addTodo('')).toThrow('Todo title must be 1–200 characters.')
    expect(() => service.addTodo('   ')).toThrow('Todo title must be 1–200 characters.')
    expect(() => service.addTodo('x'.repeat(201))).toThrow('Todo title must be 1–200 characters.')
    expect(service.addTodo('x'.repeat(200)).title).toHaveLength(200)
  })

  it('reports ambiguous todo ids', () => {
    const { service } = setup()
    const first = service.addTodo('one')
    const second = service.addTodo('two')
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-todo-1', first.id)
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-todo-2', second.id)

    expect(() => service.setTodoDone('abcd', true)).toThrow('More than one todo matches that id.')
    expect(() => service.removeTodo('abcd')).toThrow('More than one todo matches that id.')
  })
})

describe('productivity memories', () => {
  it('adds, lists, and removes memory facts with validation', () => {
    const { service } = setup()

    currentNow = 100
    const first = service.addMemory('  Likes tea  ')
    expect(first).toEqual({ id: first.id, fact: 'Likes tea', createdAt: 100 })

    currentNow = 200
    const second = service.addMemory('Prefers dark mode')

    expect(service.listMemories().map((fact) => fact.id)).toEqual([second.id, first.id])
    service.removeMemory(first.id.slice(0, 8))
    expect(service.listMemories().map((fact) => fact.id)).toEqual([second.id])

    expect(() => service.removeMemory(first.id)).toThrow('Memory fact not found.')
    expect(() => service.addMemory('')).toThrow('Memory fact must be 1–500 characters.')
    expect(() => service.addMemory('   ')).toThrow('Memory fact must be 1–500 characters.')
    expect(() => service.addMemory('x'.repeat(501))).toThrow(
      'Memory fact must be 1–500 characters.',
    )
    expect(service.addMemory('x'.repeat(500)).fact).toHaveLength(500)
  })

  it('reports ambiguous memory ids', () => {
    const { service } = setup()
    const first = service.addMemory('one')
    const second = service.addMemory('two')
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-mem-1', first.id)
    db.prepare('UPDATE items SET id = ? WHERE id = ?').run('abcd-mem-2', second.id)

    expect(() => service.removeMemory('abcd')).toThrow(
      'More than one memory fact matches that id.',
    )
  })

  it('enforces the 100 memory fact limit', () => {
    const { service } = setup()
    let firstId = ''
    for (let index = 0; index < 100; index += 1) {
      const created = createItem(db, 'memory', `fact ${index}`, index)
      if (index === 0) firstId = created.id
    }

    expect(() => service.addMemory('one too many')).toThrow(
      'Memory is full (max 100 facts). Forget something first. Selectively.',
    )
    service.removeMemory(firstId)
    expect(service.addMemory('room again').fact).toBe('room again')
  })
})

describe('productivity reminders', () => {
  const records: ReminderRecord[] = [
    {
      id: 'rem-1',
      kind: 'timer',
      message: 'tea',
      dueAt: 5000,
      status: 'scheduled',
      createdAt: 1000,
      firedAt: null,
    },
    {
      id: 'rem-2',
      kind: 'reminder',
      message: 'call mom',
      dueAt: 9000,
      status: 'fired',
      createdAt: 1500,
      firedAt: 9000,
    },
  ]

  it('maps reminder records to API payloads', () => {
    const { service } = setup(records)
    expect(service.listReminders()).toEqual([
      {
        id: 'rem-1',
        kind: 'timer',
        message: 'tea',
        dueAt: 5000,
        status: 'scheduled',
        createdAt: 1000,
        firedAt: null,
      },
      {
        id: 'rem-2',
        kind: 'reminder',
        message: 'call mom',
        dueAt: 9000,
        status: 'fired',
        createdAt: 1500,
        firedAt: 9000,
      },
    ])
  })

  it('cancels through the reminder store and propagates cancel errors', () => {
    const { service, cancelled } = setup(records)
    service.cancelReminder('rem-1')
    expect(cancelled).toEqual(['rem-1'])

    expect(() => service.cancelReminder('missing')).toThrow(
      'Nothing scheduled matches that id.',
    )

    const failingStore: ReminderStore = {
      list: () => [],
      cancel: () => ({
        ok: false,
        error: 'More than one scheduled item matches that id.',
      }),
    }
    const failingService = createProductivityService({ db, reminders: failingStore })
    expect(() => failingService.cancelReminder('dup')).toThrow(
      'More than one scheduled item matches that id.',
    )
  })
})
