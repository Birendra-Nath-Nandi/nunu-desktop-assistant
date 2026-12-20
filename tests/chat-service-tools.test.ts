import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ToolName } from '@shared/tools'
import type { ActionProposal, ChatEvent } from '../src/shared/chat'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createChatService } from '../src/main/chat/chat-service'
import { createActionBroker } from '../src/main/actions/action-broker'
import { OPENAI_TOOLS } from '../src/main/actions/registry'
import type { ToolResult } from '../src/main/actions/executors'
import { createSettingsStore } from '../src/main/services/settings-store'
import type { SecretStore } from '../src/main/services/secret-store'
import { listAuditEntries } from '../src/main/services/audit-repo'
import type { ProviderEvent, StreamChatInput } from '../src/main/brain/provider'

let db: NunuDb
let tempDir: string

beforeEach(() => {
  db = openDatabase(':memory:')
  tempDir = mkdtempSync(join(tmpdir(), 'nunu-chat-tools-'))
})

afterEach(() => {
  db.close()
  rmSync(tempDir, { recursive: true, force: true })
})

type StreamFn = typeof import('../src/main/brain/provider').streamChat
type DoneEvent = Extract<ChatEvent, { type: 'done' }>
type ToolStatusEvent = Extract<ChatEvent, { type: 'tool_status' }>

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

function makeSecrets(): SecretStore {
  return {
    setApiKey: () => ({ saved: true }),
    getApiKey: () => 'test-key',
    hasApiKey: () => true,
    clearApiKey: () => undefined,
  }
}

function scriptedStream(scripts: ProviderEvent[][], captured: StreamChatInput[]): StreamFn {
  let callIndex = 0
  return async function* (input: StreamChatInput): AsyncGenerator<ProviderEvent> {
    captured.push(input)
    const events = scripts[callIndex] ?? []
    callIndex += 1
    for (const event of events) yield event
  }
}

function makeExecutor(
  result?: (name: ToolName, args: unknown) => ToolResult | Promise<ToolResult>,
): {
  calls: Array<{ name: ToolName; args: unknown }>
  executeTool: (name: ToolName, args: unknown) => Promise<ToolResult>
} {
  const calls: Array<{ name: ToolName; args: unknown }> = []
  return {
    calls,
    executeTool: async (name, args) => {
      calls.push({ name, args })
      if (result) return result(name, args)
      return {
        ok: true,
        summary: `Summary for ${name}.`,
        modelText: JSON.stringify({ ok: true, result: `Result for ${name}.` }),
      }
    },
  }
}

async function flush(rounds = 40): Promise<void> {
  for (let index = 0; index < rounds; index += 1) {
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}

function setup(options: {
  scripts: ProviderEvent[][]
  execute?: (name: ToolName, args: unknown) => ToolResult | Promise<ToolResult>
}) {
  const captured: StreamChatInput[] = []
  const events: ChatEvent[] = []
  const proposals: ActionProposal[] = []
  const timer = createFakeTimer()
  const broker = createActionBroker({
    db,
    emitProposal: (proposal) => {
      proposals.push(proposal)
    },
    now: () => 1_700_000_000_000,
    setTimeoutFn: timer.setTimeoutFn,
    clearTimeoutFn: timer.clearTimeoutFn,
  })
  const executor = makeExecutor(options.execute)
  const settings = createSettingsStore(join(tempDir, 'settings.json'))
  settings.update({
    provider: { baseUrl: 'https://example.test/v1', model: 'test-model' },
  })
  const service = createChatService(
    {
      db,
      settings,
      secrets: makeSecrets(),
      broker,
      executeTool: executor.executeTool,
      streamFn: scriptedStream(options.scripts, captured),
      now: () => 5000,
    },
    (event) => events.push(event),
  )
  return {
    service,
    events,
    captured,
    proposals,
    timer,
    broker,
    calls: executor.calls,
  }
}

function toolStatuses(events: ChatEvent[], tool: string): string[] {
  return events
    .filter(
      (event): event is ToolStatusEvent => event.type === 'tool_status' && event.tool === tool,
    )
    .map((event) => event.status)
}

function lastDone(events: ChatEvent[]): DoneEvent {
  const last = events[events.length - 1]
  if (!last || last.type !== 'done') throw new Error('Expected done event')
  return last
}

function requireProposal(proposals: ActionProposal[]): ActionProposal {
  const first = proposals[0]
  if (!first) throw new Error('Expected a proposal')
  return first
}

function deltaTexts(events: ChatEvent[]): string[] {
  return events
    .filter((event): event is Extract<ChatEvent, { type: 'delta' }> => event.type === 'delta')
    .map((event) => event.text)
}

describe('chat service tool loop', () => {
  it('runs read-risk tools automatically, persists the combined reply, and records one auto audit row', async () => {
    const { service, events, captured, proposals, calls } = setup({
      scripts: [
        [
          { type: 'text', text: 'Checking now.' },
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_status',
            name: 'get_system_status',
            argumentsDelta: '{}',
          },
          { type: 'finish', reason: 'tool_calls' },
        ],
        [
          { type: 'text', text: 'All good.' },
          { type: 'finish', reason: 'stop' },
        ],
      ],
      execute: () => ({
        ok: true,
        summary: 'Read system status',
        modelText: JSON.stringify({ ok: true, result: 'Nunu v0.1.0' }),
      }),
    })

    expect(
      service.send({ streamId: 's1', conversationId: null, text: 'Status?' }),
    ).toEqual({ accepted: true })
    await flush()

    expect(proposals).toEqual([])
    expect(calls).toEqual([{ name: 'get_system_status', args: {} }])
    expect(captured).toHaveLength(2)
    expect(captured[0].tools).toEqual(OPENAI_TOOLS)
    expect(captured[1].tools).toBeUndefined()
    expect('tools' in captured[1]).toBe(false)
    expect(captured[1].messages.slice(-2)).toEqual([
      {
        role: 'assistant',
        content: 'Checking now.',
        tool_calls: [
          {
            id: 'call_status',
            type: 'function',
            function: { name: 'get_system_status', arguments: '{}' },
          },
        ],
      },
      {
        role: 'tool',
        tool_call_id: 'call_status',
        content: JSON.stringify({ ok: true, result: 'Nunu v0.1.0' }),
      },
    ])
    expect(toolStatuses(events, 'get_system_status')).toEqual(['running', 'done'])
    expect(deltaTexts(events)).toEqual(['Checking now.', '\n\n', 'All good.'])
    const done = lastDone(events)
    expect(done.aborted).toBe(false)
    expect(done.content).toBe('Checking now.\n\nAll good.')
    expect(done.messageId).toBeTruthy()
    expect(service.bootstrap().messages.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Status?'],
      ['assistant', 'Checking now.\n\nAll good.'],
    ])
    expect(listAuditEntries(db)).toEqual([
      {
        id: expect.any(Number) as unknown as number,
        tool: 'get_system_status',
        argsSummary: '{}',
        decision: 'auto',
        outcome: 'Read system status',
        createdAt: 1_700_000_000_000,
      },
    ])
  })

  it('waits for confirmation and runs approved tools with proposed, approved, running, done statuses', async () => {
    const { service, events, captured, proposals, broker, calls } = setup({
      scripts: [
        [
          { type: 'text', text: 'Opening it.' },
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_open',
            name: 'open_app',
            argumentsDelta: '{"app":"notepad"}',
          },
          { type: 'finish', reason: 'tool_calls' },
        ],
        [
          { type: 'text', text: 'Opened.' },
          { type: 'finish', reason: 'stop' },
        ],
      ],
      execute: () => ({
        ok: true,
        summary: 'Opened notepad.',
        modelText: JSON.stringify({ ok: true, result: 'Launched notepad.' }),
      }),
    })

    expect(
      service.send({ streamId: 's1', conversationId: null, text: 'Open Notepad' }),
    ).toEqual({ accepted: true })
    await flush()

    expect(proposals).toHaveLength(1)
    const proposal = requireProposal(proposals)
    expect(proposal).toMatchObject({
      streamId: 's1',
      tool: 'open_app',
      title: 'Open app: notepad',
      details: 'Launch the allowlisted app "notepad" on this PC.',
      risk: 'confirm',
    })
    expect(calls).toEqual([])
    expect(broker.respond({ actionId: proposal.actionId, approved: true })).toBe(true)
    await flush()

    expect(calls).toEqual([{ name: 'open_app', args: { app: 'notepad' } }])
    expect(toolStatuses(events, 'open_app')).toEqual(['proposed', 'approved', 'running', 'done'])
    expect(captured).toHaveLength(2)
    expect(captured[1].tools).toBeUndefined()
    expect(lastDone(events).content).toBe('Opening it.\n\nOpened.')
    const audit = listAuditEntries(db)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      tool: 'open_app',
      argsSummary: '{"app":"notepad"}',
      decision: 'approved',
      outcome: 'Opened notepad.',
    })
  })

  it('denies confirm-risk tools, sends the denial result to the follow-up, and audits the denial', async () => {
    const { service, events, captured, proposals, broker, calls } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_note',
            name: 'create_note',
            argumentsDelta: '{"body":"buy milk"}',
          },
          { type: 'finish', reason: 'tool_calls' },
        ],
        [{ type: 'text', text: 'Okay, not creating it.' }],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Make a note' })
    await flush()
    const proposal = requireProposal(proposals)
    expect(broker.respond({ actionId: proposal.actionId, approved: false })).toBe(true)
    await flush()

    expect(calls).toEqual([])
    expect(toolStatuses(events, 'create_note')).toEqual(['proposed', 'denied'])
    expect(captured).toHaveLength(2)
    const followUpMessages = captured[1].messages
    expect(followUpMessages[followUpMessages.length - 1]).toEqual({
      role: 'tool',
      tool_call_id: 'call_note',
      content: '{"ok":false,"error":"The user denied this action."}',
    })
    const audit = listAuditEntries(db)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      tool: 'create_note',
      decision: 'denied',
      outcome: 'Denied by user',
    })
    expect(lastDone(events).content).toBe('Okay, not creating it.')
  })

  it('times out unanswered confirmations and sends the timeout result to the follow-up', async () => {
    const { service, events, captured, proposals, timer, broker, calls } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_url',
            name: 'open_url',
            argumentsDelta: '{"url":"https://example.com"}',
          },
        ],
        [{ type: 'text', text: 'Timed out.' }],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Open example' })
    await flush()

    expect(proposals).toHaveLength(1)
    expect(timer.scheduled).toHaveLength(1)
    const timerEntry = timer.scheduled[0]
    if (!timerEntry) throw new Error('Expected a scheduled timer')
    expect(timerEntry.ms).toBe(120_000)
    timerEntry.fn()
    await flush()

    expect(calls).toEqual([])
    expect(toolStatuses(events, 'open_url')).toEqual(['proposed', 'timeout'])
    const followUpMessages = captured[1].messages
    expect(followUpMessages[followUpMessages.length - 1]?.content).toBe(
      '{"ok":false,"error":"The user did not respond in time."}',
    )
    const audit = listAuditEntries(db)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      tool: 'open_url',
      decision: 'timeout',
      outcome: 'Timed out waiting for confirmation',
    })
    expect(broker.respond({ actionId: proposals[0]?.actionId ?? '', approved: true })).toBe(false)
    expect(lastDone(events).content).toBe('Timed out.')
  })

  it('rejects multiple tool calls without persisting an assistant message', async () => {
    const { service, events, captured, calls } = setup({
      scripts: [
        [
          { type: 'text', text: 'Preamble.' },
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_1',
            name: 'get_system_status',
            argumentsDelta: '{}',
          },
          {
            type: 'tool_call_delta',
            index: 1,
            id: 'call_2',
            name: 'open_app',
            argumentsDelta: '{"app":"notepad"}',
          },
          { type: 'finish', reason: 'tool_calls' },
        ],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Do two' })
    await flush()

    expect(events[events.length - 1]).toEqual({
      type: 'error',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      message: 'Nunu allows one action per message.',
    })
    expect(captured).toHaveLength(1)
    expect(calls).toEqual([])
    expect(listAuditEntries(db)).toEqual([])
    expect(service.bootstrap().messages.map((m) => m.role)).toEqual(['user'])
  })

  it('reports an unavailable action error for unknown tool names', async () => {
    const { service, events, captured } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_x',
            name: 'delete_everything',
            argumentsDelta: '{}',
          },
        ],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Delete it' })
    await flush()

    expect(events[events.length - 1]).toEqual({
      type: 'error',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      message: 'Nunu tried to use an unavailable action.',
    })
    expect(captured).toHaveLength(1)
    expect(service.bootstrap().messages.map((m) => m.role)).toEqual(['user'])
  })

  it('reports an invalid arguments error for malformed JSON tool arguments', async () => {
    const { service, events, captured } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_x',
            name: 'create_note',
            argumentsDelta: '{"body":',
          },
        ],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Make a note' })
    await flush()

    expect(events[events.length - 1]).toEqual({
      type: 'error',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      message: 'Nunu proposed an action with invalid arguments.',
    })
    expect(captured).toHaveLength(1)
    expect(service.bootstrap().messages.map((m) => m.role)).toEqual(['user'])
  })

  it('aborts a pending confirmation as denied with a cancelled audit and persists the preamble', async () => {
    const { service, events, captured, proposals, calls } = setup({
      scripts: [
        [
          { type: 'text', text: 'Partial' },
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_1',
            name: 'open_app',
            argumentsDelta: '{"app":"notepad"}',
          },
          { type: 'finish', reason: 'tool_calls' },
        ],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Open it' })
    await flush()
    expect(proposals).toHaveLength(1)
    await service.abort('s1')

    const done = lastDone(events)
    expect(done.aborted).toBe(true)
    expect(done.content).toBe('Partial')
    expect(done.messageId).toBeTruthy()
    expect(captured).toHaveLength(1)
    expect(calls).toEqual([])
    expect(toolStatuses(events, 'open_app')).toEqual(['proposed'])
    const audit = listAuditEntries(db)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      tool: 'open_app',
      decision: 'denied',
      outcome: 'Cancelled',
    })
    expect(service.bootstrap().messages.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Open it'],
      ['assistant', 'Partial'],
    ])
    expect(events.some((event) => event.type === 'error')).toBe(false)
  })

  it('aborts a pending confirmation without content and persists no assistant message', async () => {
    const { service, events, proposals } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_1',
            name: 'create_note',
            argumentsDelta: '{"body":"secret"}',
          },
        ],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Make a note' })
    await flush()
    expect(requireProposal(proposals).tool).toBe('create_note')
    await service.abort('s1')

    expect(lastDone(events)).toEqual({
      type: 'done',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      messageId: null,
      content: '',
      aborted: true,
    })
    expect(service.bootstrap().messages.map((m) => m.role)).toEqual(['user'])
    const audit = listAuditEntries(db)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({ decision: 'denied', outcome: 'Cancelled' })
  })

  it('does not add leading blank lines when the preamble is empty', async () => {
    const { service, events, captured } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_status',
            name: 'get_system_status',
            argumentsDelta: '{}',
          },
        ],
        [{ type: 'text', text: 'Follow-up only.' }],
      ],
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Status?' })
    await flush()

    expect(captured).toHaveLength(2)
    const followUpMessages = captured[1].messages
    expect(followUpMessages[followUpMessages.length - 2]).toMatchObject({
      role: 'assistant',
      content: '',
    })
    expect(deltaTexts(events)).toEqual(['Follow-up only.'])
    const done = lastDone(events)
    expect(done.content).toBe('Follow-up only.')
    expect(done.aborted).toBe(false)
  })

  it('turns a thrown executor error into a generic tool failure and continues the follow-up', async () => {
    const { service, events, captured, calls } = setup({
      scripts: [
        [
          {
            type: 'tool_call_delta',
            index: 0,
            id: 'call_status',
            name: 'get_system_status',
            argumentsDelta: '{}',
          },
        ],
        [{ type: 'text', text: 'Tool failed.' }],
      ],
      execute: () => {
        throw new Error('boom with secret text')
      },
    })

    service.send({ streamId: 's1', conversationId: null, text: 'Status?' })
    await flush()

    expect(calls).toHaveLength(1)
    expect(toolStatuses(events, 'get_system_status')).toEqual(['running', 'error'])
    const audit = listAuditEntries(db)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      decision: 'auto',
      outcome: 'Action failed. Please try again.',
    })
    const followUpMessages = captured[1].messages
    expect(followUpMessages[followUpMessages.length - 1]?.content).toBe(
      JSON.stringify({ ok: false, error: 'Action failed. Please try again.' }),
    )
    expect(lastDone(events).content).toBe('Tool failed.')
  })
})
