import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import {
  addAuditEntry,
  clearAuditLog,
  listAuditEntries,
} from '../src/main/services/audit-repo'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

describe('audit repository', () => {
  it('inserts entries with decision and timestamps', () => {
    addAuditEntry(
      db,
      {
        tool: 'notes.save',
        argsSummary: 'save a note',
        decision: 'approved',
        outcome: 'saved',
      },
      100,
    )

    expect(listAuditEntries(db)).toEqual([
      {
        id: expect.any(Number) as unknown as number,
        tool: 'notes.save',
        argsSummary: 'save a note',
        decision: 'approved',
        outcome: 'saved',
        createdAt: 100,
      },
    ])
  })

  it('truncates argsSummary and outcome to 500 chars before insert', () => {
    const longArgs = 'a'.repeat(600)
    const longOutcome = 'b'.repeat(600)

    addAuditEntry(
      db,
      {
        tool: 'shell.run',
        argsSummary: longArgs,
        decision: 'denied',
        outcome: longOutcome,
      },
      200,
    )

    const [entry] = listAuditEntries(db)
    expect(entry?.argsSummary).toHaveLength(500)
    expect(entry?.outcome).toHaveLength(500)
    expect(entry?.argsSummary).toBe('a'.repeat(500))
    expect(entry?.outcome).toBe('b'.repeat(500))
  })

  it('lists newest first and respects the limit', () => {
    for (const [index, decision] of ['auto', 'approved', 'denied', 'timeout'].entries()) {
      addAuditEntry(
        db,
        {
          tool: `tool-${index}`,
          argsSummary: `args-${index}`,
          decision: decision as 'auto' | 'approved' | 'denied' | 'timeout',
          outcome: `outcome-${index}`,
        },
        100 + index,
      )
    }

    expect(listAuditEntries(db, 2).map((entry) => entry.tool)).toEqual(['tool-3', 'tool-2'])
    expect(listAuditEntries(db, 0)).toEqual([])
    expect(listAuditEntries(db).map((entry) => entry.tool)).toEqual([
      'tool-3',
      'tool-2',
      'tool-1',
      'tool-0',
    ])
  })

  it('clears the audit log', () => {
    addAuditEntry(
      db,
      { tool: 'x', argsSummary: 'y', decision: 'auto', outcome: 'z' },
      100,
    )
    clearAuditLog(db)
    expect(listAuditEntries(db)).toEqual([])
  })
})
