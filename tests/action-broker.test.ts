import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createActionBroker } from '../src/main/actions/action-broker'
import { getTool, type ToolDefinition } from '../src/main/actions/registry'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { listAuditEntries } from '../src/main/services/audit-repo'
import type { ActionProposal } from '../src/shared/chat'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

interface ScheduledTimer {
  fn: () => void
  ms: number
  handle: number
}

interface FakeTimer {
  scheduled: ScheduledTimer[]
  cleared: unknown[]
  setTimeoutFn: (fn: () => void, ms: number) => unknown
  clearTimeoutFn: (handle: unknown) => void
}

function createFakeTimer(): FakeTimer {
  const scheduled: ScheduledTimer[] = []
  const cleared: unknown[] = []
  let nextHandle = 1

  return {
    scheduled,
    cleared,
    setTimeoutFn: (fn, ms) => {
      const handle = nextHandle
      nextHandle += 1
      scheduled.push({ fn, ms, handle })
      return handle
    },
    clearTimeoutFn: (handle) => {
      cleared.push(handle)
    },
  }
}

function tool(name: string): ToolDefinition {
  const found = getTool(name)
  if (!found) throw new Error(`Missing tool: ${name}`)
  return found
}

function setup(options: { now?: () => number; timeoutMs?: number } = {}) {
  const proposals: ActionProposal[] = []
  const timer = createFakeTimer()
  const broker = createActionBroker({
    db,
    emitProposal: (proposal) => {
      proposals.push(proposal)
    },
    now: options.now ?? (() => 1_700_000_000_000),
    timeoutMs: options.timeoutMs,
    setTimeoutFn: timer.setTimeoutFn,
    clearTimeoutFn: timer.clearTimeoutFn,
  })
  return { broker, proposals, timer }
}

describe('action broker', () => {
  it('emits a proposal with the tool preview, risk, and default timeout', async () => {
    const { broker, proposals, timer } = setup()
    const pending = broker.request({
      streamId: 'stream-1',
      tool: tool('create_note'),
      args: { body: 'buy milk' },
    })

    expect(broker.hasPending()).toBe(true)
    expect(proposals).toHaveLength(1)
    const proposal = proposals[0]
    expect(proposal).toEqual({
      actionId: expect.any(String) as unknown as string,
      streamId: 'stream-1',
      tool: 'create_note',
      title: 'Create note',
      details: 'buy milk',
      risk: 'confirm',
    })
    expect(timer.scheduled).toHaveLength(1)
    expect(timer.scheduled[0]?.ms).toBe(120_000)

    const actionId = proposal?.actionId ?? ''
    expect(broker.respond({ actionId, approved: true })).toBe(true)
    await expect(pending).resolves.toEqual({ actionId, decision: 'approved' })

    const readPending = broker.request({
      streamId: 'stream-2',
      tool: tool('get_system_status'),
      args: {},
    })
    expect(proposals[1]?.risk).toBe('auto')
    const readActionId = proposals[1]?.actionId ?? ''
    expect(broker.respond({ actionId: readActionId, approved: false })).toBe(true)
    await expect(readPending).resolves.toEqual({ actionId: readActionId, decision: 'denied' })
  })

  it('resolves approved and denied decisions and clears the timer', async () => {
    const { broker, proposals, timer } = setup()
    const approved = broker.request({
      streamId: 'stream-1',
      tool: tool('open_app'),
      args: { app: 'notepad' },
    })
    const approvedId = proposals[0]?.actionId ?? ''
    expect(broker.respond({ actionId: approvedId, approved: true })).toBe(true)
    await expect(approved).resolves.toEqual({ actionId: approvedId, decision: 'approved' })
    expect(broker.hasPending()).toBe(false)
    expect(timer.cleared).toEqual([timer.scheduled[0]?.handle])

    const denied = broker.request({
      streamId: 'stream-1',
      tool: tool('open_app'),
      args: { app: 'paint' },
    })
    const deniedId = proposals[1]?.actionId ?? ''
    expect(broker.respond({ actionId: deniedId, approved: false })).toBe(true)
    await expect(denied).resolves.toEqual({ actionId: deniedId, decision: 'denied' })
    expect(broker.hasPending()).toBe(false)
    expect(timer.cleared).toEqual([timer.scheduled[0]?.handle, timer.scheduled[1]?.handle])
  })

  it('ignores mismatched and duplicate responses', async () => {
    const { broker, proposals } = setup()
    expect(broker.respond({ actionId: 'missing', approved: true })).toBe(false)

    const pending = broker.request({
      streamId: 'stream-1',
      tool: tool('create_todo'),
      args: { title: 'ship it' },
    })
    const actionId = proposals[0]?.actionId ?? ''

    expect(broker.respond({ actionId: 'other', approved: true })).toBe(false)
    expect(broker.hasPending()).toBe(true)
    expect(broker.respond({ actionId, approved: false })).toBe(true)
    await expect(pending).resolves.toEqual({ actionId, decision: 'denied' })
    expect(broker.respond({ actionId, approved: true })).toBe(false)
    expect(broker.respond({ actionId, approved: false })).toBe(false)
  })

  it('resolves timeout when the timer fires and ignores later responses', async () => {
    const { broker, proposals, timer } = setup({ timeoutMs: 500 })
    const pending = broker.request({
      streamId: 'stream-1',
      tool: tool('web_search'),
      args: { query: 'nunu' },
    })
    const actionId = proposals[0]?.actionId ?? ''
    const scheduled = timer.scheduled[0]

    expect(scheduled?.ms).toBe(500)
    scheduled?.fn()
    await expect(pending).resolves.toEqual({ actionId, decision: 'timeout' })
    expect(broker.hasPending()).toBe(false)
    expect(timer.cleared).toEqual([scheduled?.handle])
    expect(broker.respond({ actionId, approved: true })).toBe(false)
  })

  it('cancels only a pending proposal from the matching stream', async () => {
    const { broker, proposals } = setup()
    const pending = broker.request({
      streamId: 'stream-a',
      tool: tool('remember_fact'),
      args: { fact: 'likes tea' },
    })
    const actionId = proposals[0]?.actionId ?? ''

    broker.cancelStream('stream-b')
    expect(broker.hasPending()).toBe(true)

    broker.cancelStream('stream-a')
    await expect(pending).resolves.toEqual({ actionId, decision: 'denied' })
    expect(broker.hasPending()).toBe(false)
    broker.cancelStream('stream-a')
  })

  it('denies a second concurrent request without replacing the first', async () => {
    const { broker, proposals, timer } = setup()
    const first = broker.request({
      streamId: 'stream-1',
      tool: tool('write_clipboard'),
      args: { text: 'one' },
    })
    const firstId = proposals[0]?.actionId ?? ''

    const second = await broker.request({
      streamId: 'stream-2',
      tool: tool('write_clipboard'),
      args: { text: 'two' },
    })

    expect(second.decision).toBe('denied')
    expect(typeof second.actionId).toBe('string')
    expect(second.actionId).not.toBe(firstId)
    expect(proposals).toHaveLength(1)
    expect(timer.scheduled).toHaveLength(1)
    expect(broker.hasPending()).toBe(true)
    expect(broker.respond({ actionId: second.actionId, approved: true })).toBe(false)
    expect(broker.respond({ actionId: firstId, approved: true })).toBe(true)
    await expect(first).resolves.toEqual({ actionId: firstId, decision: 'approved' })
  })

  it('records audit entries through the audit repository with the injected clock', () => {
    const { broker } = setup({ now: () => 1_700_000_000_123 })
    broker.recordAudit({
      tool: 'open_url',
      argsSummary: '{"url":"https://example.com"}',
      decision: 'approved',
      outcome: 'Opened URL.',
    })

    expect(listAuditEntries(db)).toEqual([
      {
        id: expect.any(Number) as unknown as number,
        tool: 'open_url',
        argsSummary: '{"url":"https://example.com"}',
        decision: 'approved',
        outcome: 'Opened URL.',
        createdAt: 1_700_000_000_123,
      },
    ])
  })
})
