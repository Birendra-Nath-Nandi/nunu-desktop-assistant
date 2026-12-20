import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createMemoryCommands } from '../src/main/services/commands/memory'
import { countItems, createItem } from '../src/main/services/items-repo'
import type { CommandResult } from '../src/shared/commands'

let db: NunuDb
let tick: number

beforeEach(() => {
  db = openDatabase(':memory:')
  tick = 1000
})

afterEach(() => {
  db.close()
})

function commands() {
  return createMemoryCommands(db, () => (tick += 10))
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

describe('memory slash commands', () => {
  it('remembers, lists newest first, and forgets by prefix', () => {
    const handlers = commands()
    const first = text(handlers['/remember']?.('  loves tea  '))
    expect(first).toMatch(/^Remembered \(#[0-9a-f]{8}\)\.$/)
    tick += 10
    const second = text(handlers['/remember']?.('uses arc theme'))
    expect(second).toMatch(/^Remembered \(#[0-9a-f]{8}\)\.$/)

    const listed = list(handlers['/memories']?.(''))
    expect(listed.title).toBe('Memory')
    expect(listed.items.map((item) => item.text)).toEqual(['uses arc theme', 'loves tea'])
    expect(listed.items.every((item) => item.id?.length === 8)).toBe(true)

    const firstId = /\(#([0-9a-f]{8})\)/.exec(first)?.[1] ?? ''
    expect(text(handlers['/forget']?.(firstId.slice(0, 4)))).toBe(`Forgotten (#${firstId}).`)
    expect(countItems(db, 'memory')).toBe(1)
  })

  it('rejects empty and too-long facts and empty listing', () => {
    const handlers = commands()
    expect(handlers['/memories']?.('')).toEqual({
      ok: true,
      kind: 'text',
      text: 'Nothing stored yet. Use /remember <fact>. Nunu promises not to bring it up.',
    })
    expect(handlers['/remember']?.('')).toEqual({
      ok: false,
      error: 'Usage: /remember <fact> (1–500 characters)',
    })
    expect(handlers['/remember']?.('x'.repeat(501))).toEqual({
      ok: false,
      error: 'Usage: /remember <fact> (1–500 characters)',
    })
    expect(handlers['/remember']?.('x'.repeat(500))).toMatchObject({ ok: true })
  })

  it('rejects the 101st memory with the exact full message', () => {
    const handlers = commands()
    for (let index = 0; index < 100; index += 1) {
      expect(handlers['/remember']?.(`fact ${index}`)).toMatchObject({ ok: true })
    }
    expect(handlers['/remember']?.('one too many')).toEqual({
      ok: false,
      error: 'Memory is full (max 100 facts). Forget something first. Selectively.',
    })
  })

  it('reports missing, ambiguous, and non-memory forget targets', () => {
    const handlers = commands()
    const first = text(handlers['/remember']?.('one'))
    const firstId = /\(#([0-9a-f]{8})\)/.exec(first)?.[1] ?? ''
    const second = text(handlers['/remember']?.('two'))
    const secondId = /\(#([0-9a-f]{8})\)/.exec(second)?.[1] ?? ''
    db.prepare('UPDATE items SET id = ? WHERE id LIKE ?').run('abcd-first', `${firstId}%`)
    db.prepare('UPDATE items SET id = ? WHERE id LIKE ?').run('abcd-second', `${secondId}%`)

    expect(handlers['/forget']?.('')).toEqual({
      ok: false,
      error: 'Usage: /forget <id>',
    })
    expect(handlers['/forget']?.('abcd')).toEqual({
      ok: false,
      error: 'More than one memory matches that id.',
    })
    expect(handlers['/forget']?.('missing-id')).toEqual({
      ok: false,
      error: 'Memory not found.',
    })

    const note = createItem(db, 'note', 'not memory', 500)
    expect(handlers['/forget']?.(note.id.slice(0, 4))).toEqual({
      ok: false,
      error: 'Memory not found.',
    })
  })
})
