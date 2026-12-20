import type { NunuDb } from '../db/database'

export interface AuditEntry {
  id: number
  tool: string
  argsSummary: string
  decision: 'auto' | 'approved' | 'denied' | 'timeout'
  outcome: string
  createdAt: number
}

interface AuditEntryRow {
  id: number
  tool: string
  args_summary: string
  decision: 'auto' | 'approved' | 'denied' | 'timeout'
  outcome: string
  created_at: number
}

const AUDIT_COLUMNS = 'id, tool, args_summary, decision, outcome, created_at'
const MAX_SUMMARY_LENGTH = 500

function mapAuditEntry(row: AuditEntryRow): AuditEntry {
  return {
    id: row.id,
    tool: row.tool,
    argsSummary: row.args_summary,
    decision: row.decision,
    outcome: row.outcome,
    createdAt: row.created_at,
  }
}

function nowValue(now?: number): number {
  return now ?? Date.now()
}

function truncate(value: string): string {
  return value.slice(0, MAX_SUMMARY_LENGTH)
}

export function addAuditEntry(
  db: NunuDb,
  input: {
    tool: string
    argsSummary: string
    decision: 'auto' | 'approved' | 'denied' | 'timeout'
    outcome: string
  },
  now?: number,
): void {
  db.prepare(
    'INSERT INTO audit_log (tool, args_summary, decision, outcome, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(
    input.tool,
    truncate(input.argsSummary),
    input.decision,
    truncate(input.outcome),
    nowValue(now),
  )
}

export function listAuditEntries(db: NunuDb, limit = 50): AuditEntry[] {
  const normalizedLimit = Math.max(0, Math.floor(limit))
  if (normalizedLimit === 0) return []

  const rows = db
    .prepare(
      `SELECT ${AUDIT_COLUMNS} FROM audit_log ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .all(normalizedLimit) as unknown as AuditEntryRow[]
  return rows.map(mapAuditEntry)
}

export function clearAuditLog(db: NunuDb): void {
  db.exec('DELETE FROM audit_log')
}
