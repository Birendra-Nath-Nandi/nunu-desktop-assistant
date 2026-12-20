import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ActionProposal, ChatEvent } from '../src/shared/chat'
import type { ToolName } from '../src/shared/tools'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createChatService } from '../src/main/chat/chat-service'
import { createActionBroker } from '../src/main/actions/action-broker'
import { executeTool, type ToolDeps } from '../src/main/actions/executors'
import type { ProviderEvent, StreamChatInput } from '../src/main/brain/provider'
import { createSettingsStore } from '../src/main/services/settings-store'
import type { SecretStore } from '../src/main/services/secret-store'
import { listAuditEntries } from '../src/main/services/audit-repo'
import { listMessages } from '../src/main/services/conversations-repo'

const FIXED_NOW = 1_700_000_000_000
type StreamFn = typeof import('../src/main/brain/provider').streamChat

let db: NunuDb
let tempDir: string

beforeEach(() => {
  db = openDatabase(':memory:')
  tempDir = mkdtempSync(join(tmpdir(), 'nunu-action-integration-'))
})

afterEach(() => {
  db.close()
  rmSync(tempDir, { recursive: true, force: true })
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

interface DependencyCalls {
  statusCollections: number
  launched: string[]
  openedUrls: string[]
  notes: string[]
  todos: string[]
  reminders: Array<{ kind: 'reminder'; message: string; dueAt: number }>
  facts: string[]
  clipboard: string[]
}

function createToolDeps(calls: DependencyCalls): ToolDeps {
  return {
    collectStatus: () => {
      calls.statusCollections += 1
      return {
        appVersion: '0.1.0',
        platform: 'win32',
        arch: 'x64',
        cpuModel: 'Test CPU',
        cpuCount: 4,
        totalMemMb: 8192,
        freeMemMb: 4096,
        uptimeSec: 120,
      }
    },
    formatStatus: (status) => `Nunu v${status.appVersion}`,
    launchApp: (app) => {
      calls.launched.push(app)
      return { ok: true }
    },
    openExternal: async (url) => {
      calls.openedUrls.push(url)
    },
    createNote: (body) => {
      calls.notes.push(body)
      return { id: 'note-12345678' }
    },
    createTodo: (title) => {
      calls.todos.push(title)
      return { id: 'todo-12345678', title }
    },
    createReminder: (kind, message, dueAt) => {
      calls.reminders.push({ kind, message, dueAt })
      return { id: 'reminder-12345678' }
    },
    rememberFact: (fact) => {
      calls.facts.push(fact)
      return { id: 'memory-12345678' }
    },
    writeClipboard: (text) => {
      calls.clipboard.push(text)
    },
    now: () => FIXED_NOW,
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

async function flush(rounds = 60): Promise<void> {
  for (let index = 0; index < rounds; index += 1) {
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}

function setup(scripts: ProviderEvent[][]) {
  const captured: StreamChatInput[] = []
  const events: ChatEvent[] = []
  const proposals: ActionProposal[] = []
  const timer = createFakeTimer()
  const calls: DependencyCalls = {
    statusCollections: 0,
    launched: [],
    openedUrls: [],
    notes: [],
    todos: [],
    reminders: [],
    facts: [],
    clipboard: [],
  }
  const broker = createActionBroker({
    db,
    emitProposal: (proposal) => {
      proposals.push(proposal)
    },
    now: () => FIXED_NOW,
    setTimeoutFn: timer.setTimeoutFn,
    clearTimeoutFn: timer.clearTimeoutFn,
  })
  const toolDeps = createToolDeps(calls)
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
      executeTool: (name: ToolName, args: unknown) =>
        executeTool(name, args, toolDeps),
      streamFn: scriptedStream(scripts, captured),
      now: () => FIXED_NOW,
    },
    (event) => events.push(event),
  )
  return { service, events, captured, proposals, timer, broker, calls }
}

function toolStatuses(events: ChatEvent[], tool: string): string[] {
  return events
    .filter(
      (event): event is Extract<ChatEvent, { type: 'tool_status' }> =>
        event.type === 'tool_status' && event.tool === tool,
    )
    .map((event) => event.status)
}

function lastDone(events: ChatEvent[]): Extract<ChatEvent, { type: 'done' }> {
  const last = events[events.length - 1]
  if (!last || last.type !== 'done') throw new Error('Expected done event')
  return last
}

function firstProposal(proposals: ActionProposal[]): ActionProposal {
  const first = proposals[0]
  if (!first) throw new Error('Expected a proposal')
  return first
}

function startedConversationId(events: ChatEvent[]): string {
  const started = events.find(
    (event): event is Extract<ChatEvent, { type: 'started' }> => event.type === 'started',
  )
  if (!started) throw new Error('Expected started event')
  return started.conversation.id
}

function toolMessageContent(input: StreamChatInput): string {
  const message = input.messages[input.messages.length - 1]
  if (!message || typeof message.content !== 'string') {
    throw new Error('Expected tool message content')
  }
  return message.content
}

describe('action tool loop integration', () => {
  it('runs an auto read tool without confirmation, persists the reply, and records an auto audit row', async () => {
    const { service, events, captured, proposals, calls, broker } = setup([
      [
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
    ])

    expect(
      service.send({ streamId: 'stream-auto', conversationId: null, text: 'Status?' }),
    ).toEqual({ accepted: true })
    await flush()

    expect(proposals).toEqual([])
    expect(calls.statusCollections).toBe(1)
    expect(events.map((event) => event.type)).toEqual([
      'started',
      'tool_status',
      'tool_status',
      'delta',
      'done',
    ])
    expect(toolStatuses(events, 'get_system_status')).toEqual(['running', 'done'])
    const delta = events.find((event) => event.type === 'delta')
    expect(delta).toMatchObject({ type: 'delta', streamId: 'stream-auto', text: 'All good.' })
    const done = lastDone(events)
    expect(done).toMatchObject({
      streamId: 'stream-auto',
      content: 'All good.',
      aborted: false,
    })
    expect(done.messageId).toBeTruthy()
    expect(captured).toHaveLength(2)
    expect(captured[0]?.tools).toBeDefined()
    expect(captured[1]?.tools).toBeUndefined()

    const conversationId = startedConversationId(events)
    expect(listMessages(db, conversationId).map((m) => [m.role, m.content])).toEqual([
      ['user', 'Status?'],
      ['assistant', 'All good.'],
    ])
    expect(listAuditEntries(db)).toEqual([
      {
        id: expect.any(Number) as unknown as number,
        tool: 'get_system_status',
        argsSummary: '{}',
        decision: 'auto',
        outcome: 'Read system status',
        createdAt: FIXED_NOW,
      },
    ])
    expect(broker.hasPending()).toBe(false)
  })

  it('runs an approved confirm tool, persists the combined answer, and records an approved audit row', async () => {
    const { service, events, captured, proposals, broker, calls } = setup([
      [
        { type: 'text', text: 'Saving it.' },
        {
          type: 'tool_call_delta',
          index: 0,
          id: 'call_note',
          name: 'create_note',
          argumentsDelta: '{"body":"buy milk"}',
        },
        { type: 'finish', reason: 'tool_calls' },
      ],
      [
        { type: 'text', text: 'Noted.' },
        { type: 'finish', reason: 'stop' },
      ],
    ])

    service.send({ streamId: 'stream-approved', conversationId: null, text: 'Note milk' })
    await flush()

    expect(calls.notes).toEqual([])
    const proposal = firstProposal(proposals)
    expect(proposal).toMatchObject({
      streamId: 'stream-approved',
      tool: 'create_note',
      title: 'Create note',
      details: 'buy milk',
      risk: 'confirm',
    })
    expect(broker.respond({ actionId: proposal.actionId, approved: true })).toBe(true)
    await flush()

    expect(calls.notes).toEqual(['buy milk'])
    expect(toolStatuses(events, 'create_note')).toEqual([
      'proposed',
      'approved',
      'running',
      'done',
    ])
    expect(captured).toHaveLength(2)
    expect(lastDone(events).content).toBe('Saving it.\n\nNoted.')
    const conversationId = startedConversationId(events)
    expect(listMessages(db, conversationId).map((m) => [m.role, m.content])).toEqual([
      ['user', 'Note milk'],
      ['assistant', 'Saving it.\n\nNoted.'],
    ])
    expect(listAuditEntries(db)).toEqual([
      expect.objectContaining({
        tool: 'create_note',
        argsSummary: '{"body":"buy milk"}',
        decision: 'approved',
        outcome: 'Created note #note-123.',
        createdAt: FIXED_NOW,
      }),
    ])
  })

  it('denies a confirm tool, sends the denial to the follow-up stream, and records a denied audit row', async () => {
    const { service, events, captured, proposals, broker, calls } = setup([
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
      [
        { type: 'text', text: 'Okay, skipped it.' },
        { type: 'finish', reason: 'stop' },
      ],
    ])

    service.send({ streamId: 'stream-denied', conversationId: null, text: 'Note milk' })
    await flush()

    const proposal = firstProposal(proposals)
    expect(broker.respond({ actionId: proposal.actionId, approved: false })).toBe(true)
    await flush()

    expect(calls.notes).toEqual([])
    expect(toolStatuses(events, 'create_note')).toEqual(['proposed', 'denied'])
    expect(captured).toHaveLength(2)
    expect(toolMessageContent(captured[1] as StreamChatInput)).toContain('"ok":false')
    expect(lastDone(events).content).toBe('Okay, skipped it.')
    const conversationId = startedConversationId(events)
    expect(listMessages(db, conversationId).map((m) => [m.role, m.content])).toEqual([
      ['user', 'Note milk'],
      ['assistant', 'Okay, skipped it.'],
    ])
    expect(listAuditEntries(db)).toEqual([
      expect.objectContaining({
        tool: 'create_note',
        argsSummary: '{"body":"buy milk"}',
        decision: 'denied',
        outcome: 'Denied by user',
        createdAt: FIXED_NOW,
      }),
    ])
  })

  it('times out an unanswered confirm tool, calls no dependency, and records a timeout audit row', async () => {
    const { service, events, captured, proposals, timer, calls } = setup([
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
      [
        { type: 'text', text: 'No reply, moving on.' },
        { type: 'finish', reason: 'stop' },
      ],
    ])

    service.send({ streamId: 'stream-timeout', conversationId: null, text: 'Note milk' })
    await flush()

    expect(proposals).toHaveLength(1)
    expect(timer.scheduled).toHaveLength(1)
    const pendingTimer = timer.scheduled[0]
    if (!pendingTimer) throw new Error('Expected scheduled timeout')
    expect(pendingTimer.ms).toBe(120_000)
    pendingTimer.fn()
    await flush()

    expect(calls.notes).toEqual([])
    expect(toolStatuses(events, 'create_note')).toEqual(['proposed', 'timeout'])
    expect(captured).toHaveLength(2)
    expect(toolMessageContent(captured[1] as StreamChatInput)).toContain('"ok":false')
    expect(lastDone(events).content).toBe('No reply, moving on.')
    const conversationId = startedConversationId(events)
    expect(listMessages(db, conversationId).map((m) => [m.role, m.content])).toEqual([
      ['user', 'Note milk'],
      ['assistant', 'No reply, moving on.'],
    ])
    expect(listAuditEntries(db)).toEqual([
      expect.objectContaining({
        tool: 'create_note',
        decision: 'timeout',
        outcome: 'Timed out waiting for confirmation',
        createdAt: FIXED_NOW,
      }),
    ])
  })

  it('rejects invalid tool arguments before any confirmation or dependency call', async () => {
    const { service, events, captured, proposals, calls } = setup([
      [
        {
          type: 'tool_call_delta',
          index: 0,
          id: 'call_open',
          name: 'open_app',
          argumentsDelta: '{"app":"cmd"}',
        },
        { type: 'finish', reason: 'tool_calls' },
      ],
    ])

    service.send({ streamId: 'stream-guard-args', conversationId: null, text: 'Open cmd' })
    await flush()

    expect(events).toHaveLength(2)
    expect(events[0]?.type).toBe('started')
    expect(events[1]).toEqual({
      type: 'error',
      streamId: 'stream-guard-args',
      conversationId: expect.any(String) as unknown as string,
      message: 'Nunu proposed an action with invalid arguments.',
    })
    expect(proposals).toEqual([])
    expect(calls.launched).toEqual([])
    expect(calls.statusCollections).toBe(0)
    expect(captured).toHaveLength(1)
    expect(listAuditEntries(db)).toEqual([])
    const conversationId = startedConversationId(events)
    expect(listMessages(db, conversationId).map((m) => m.role)).toEqual(['user'])
  })

  it('rejects multiple tool calls before executing any dependency', async () => {
    const { service, events, captured, proposals, calls } = setup([
      [
        {
          type: 'tool_call_delta',
          index: 0,
          id: 'call_status',
          name: 'get_system_status',
          argumentsDelta: '{}',
        },
        {
          type: 'tool_call_delta',
          index: 1,
          id: 'call_open',
          name: 'open_app',
          argumentsDelta: '{"app":"notepad"}',
        },
        { type: 'finish', reason: 'tool_calls' },
      ],
    ])

    service.send({ streamId: 'stream-guard-many', conversationId: null, text: 'Do two' })
    await flush()

    expect(events).toHaveLength(2)
    expect(events[0]?.type).toBe('started')
    expect(events[1]).toEqual({
      type: 'error',
      streamId: 'stream-guard-many',
      conversationId: expect.any(String) as unknown as string,
      message: 'Nunu allows one action per message.',
    })
    expect(proposals).toEqual([])
    expect(calls.launched).toEqual([])
    expect(calls.statusCollections).toBe(0)
    expect(captured).toHaveLength(1)
    expect(listAuditEntries(db)).toEqual([])
    const conversationId = startedConversationId(events)
    expect(listMessages(db, conversationId).map((m) => m.role)).toEqual(['user'])
  })
})
