import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createItemsCommands } from '../src/main/services/commands/items'
import { createItem } from '../src/main/services/items-repo'
import type { CommandResult } from '../src/shared/commands'

let db: NunuDb
let now: number

beforeEach(() => {
  db = openDatabase(':memory:')
  now = 1000
})

afterEach(() => {
  db.close()
})

function commands() {
  return createItemsCommands(db, () => (now += 10))
}

function text(result: CommandResult): string {
  expect(result.ok).toBe(true)
  if (!result.ok || result.kind !== 'text') throw new Error('Expected text result')
  return result.text
}

function list(result: CommandResult) {
  expect(result.ok).toBe(true)
  if (!result.ok || result.kind !== 'list') throw new Error('Expected list result')
  return result
}

describe('items slash commands', () => {
  it('saves and lists notes with usage errors and empty state', () => {
    const handlers = commands()
    expect(handlers['/note']?.('')).toEqual({
      ok: false,
      error: 'Usage: /note <text> (1–2000 characters)',
    })
    expect(handlers['/note']?.('x'.repeat(2001))).toEqual({
      ok: false,
      error: 'Usage: /note <text> (1–2000 characters)',
    })
    expect(handlers['/notes']?.('')).toEqual({
      ok: true,
      kind: 'text',
      text: 'No notes yet. Create one with /note <text>. Future-you is waiting.',
    })

    const saved = text(handlers['/note']?.('  first note  '))
    expect(saved).toMatch(/^Note saved \(#[0-9a-f]{8}\)\.$/)

    const listed = list(handlers['/notes']?.(''))
    expect(listed.title).toBe('Notes')
    expect(listed.items).toHaveLength(1)
    expect(listed.items[0]).toMatchObject({ text: 'first note' })
    expect(listed.items[0]?.id).toHaveLength(8)
  })

  it('searches notes case-insensitively and orders newest first', () => {
    const handlers = commands()
    text(handlers['/note']?.('Alpha item'))
    now += 10
    text(handlers['/note']?.('beta item'))
    now += 10
    text(handlers['/note']?.('another ALPHA'))

    const listed = list(handlers['/notes']?.('alpha'))
    expect(listed.items.map((item) => item.text)).toEqual(['another ALPHA', 'Alpha item'])
  })

  it('adds and lists todos with open first and newest-first groups', () => {
    const handlers = commands()
    expect(handlers['/todo']?.('')).toEqual({
      ok: false,
      error: 'Usage: /todo <title> (1–200 chars)',
    })
    expect(handlers['/todo']?.('x'.repeat(201))).toEqual({
      ok: false,
      error: 'Usage: /todo <title> (1–200 chars)',
    })
    expect(handlers['/todos']?.('')).toEqual({
      ok: true,
      kind: 'text',
      text: 'No todos yet. Add one with /todo <title>. Optimism looks good on you.',
    })

    const first = text(handlers['/todo']?.('one'))
    now += 10
    const second = text(handlers['/todo']?.('two'))
    now += 10
    text(handlers['/todo']?.('three'))
    expect(first).toMatch(/^Todo added \(#[0-9a-f]{8}\): one$/)
    expect(second).toMatch(/^Todo added \(#[0-9a-f]{8}\): two$/)

    const firstId = /\(#([0-9a-f]{8})\)/.exec(first)?.[1] ?? ''
    const secondId = /\(#([0-9a-f]{8})\)/.exec(second)?.[1] ?? ''
    text(handlers['/todo']?.(`done ${firstId}`))

    const listed = list(handlers['/todos']?.(''))
    expect(listed.title).toBe('Todos')
    expect(listed.items.map((item) => [item.text, item.done])).toEqual([
      ['three', false],
      ['two', false],
      ['one', true],
    ])
    expect(listed.items.map((item) => item.id)).toEqual([
      expect.stringMatching(/^[0-9a-f]{8}$/),
      secondId,
      firstId,
    ])
  })

  it('marks done, reopens, and deletes todos by prefix', () => {
    const handlers = commands()
    const added = text(handlers['/todo']?.('task'))
    const id = /\(#([0-9a-f]{8})\)/.exec(added)?.[1] ?? ''
    const prefix = id.slice(0, 4)

    expect(text(handlers['/todo']?.(`done ${prefix}`))).toBe(`Todo marked done (#${id}).`)
    expect(text(handlers['/todo']?.(`undone ${id}`))).toBe(`Todo reopened (#${id}).`)
    expect(text(handlers['/todo']?.(`delete ${prefix}`))).toBe(`Todo deleted (#${id}).`)
    expect(handlers['/todo']?.(`done ${prefix}`)).toEqual({
      ok: false,
      error: 'Todo not found.',
    })
  })

  it('reports not-found and ambiguous todo prefixes', () => {
    const handlers = commands()
    const first = text(handlers['/todo']?.('one'))
    const firstId = /\(#([0-9a-f]{8})\)/.exec(first)?.[1] ?? ''
    db.prepare('UPDATE items SET id = ? WHERE id LIKE ?').run(
      'abcd-first',
      `${firstId}%`,
    )
    const second = text(handlers['/todo']?.('two'))
    const secondId = /\(#([0-9a-f]{8})\)/.exec(second)?.[1] ?? ''
    db.prepare('UPDATE items SET id = ? WHERE id LIKE ?').run(
      'abcd-second',
      `${secondId}%`,
    )

    expect(handlers['/todo']?.('done abcd')).toEqual({
      ok: false,
      error: 'More than one todo matches that id.',
    })
    expect(handlers['/todo']?.('delete nope')).toEqual({
      ok: false,
      error: 'Todo not found.',
    })

    const note = createItem(db, 'note', 'not a todo', 500)
    expect(handlers['/todo']?.(`done ${note.id.slice(0, 4)}`)).toEqual({
      ok: false,
      error: 'Todo not found.',
    })
  })
})
