import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type NunuDb } from '../src/main/db/database'
import { createChatService } from '../src/main/chat/chat-service'
import type { ActionBroker } from '../src/main/actions/action-broker'
import { OPENAI_TOOLS } from '../src/main/actions/registry'
import { ProviderError, type ProviderEvent, type StreamChatInput } from '../src/main/brain/provider'
import { createItem, listItems } from '../src/main/services/items-repo'
import { DEFAULT_SETTINGS, type Settings } from '../src/shared/settings'
import type { SettingsStore } from '../src/main/services/settings-store'
import type { SecretStore } from '../src/main/services/secret-store'
import type { ChatEvent } from '../src/shared/chat'

let db: NunuDb

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

function makeSettings(overrides: Partial<Settings['provider']> = {}): Settings {
  return {
    ...structuredClone(DEFAULT_SETTINGS),
    provider: {
      baseUrl: 'https://api.example.com/v1',
      model: 'test-model',
      temperature: 0.5,
      maxTokens: 128,
      ...overrides,
    },
  }
}

function makeSettingsStore(settings: Settings): SettingsStore {
  const current = settings
  return {
    get: () => structuredClone(current),
    update: () => structuredClone(current),
    mutate: () => structuredClone(current),
    reset: () => structuredClone(current),
  }
}

function makeSecrets(apiKey: string | null = 'secret-key'): SecretStore {
  return {
    setApiKey: () => ({ saved: true }),
    getApiKey: () => apiKey,
    hasApiKey: () => apiKey !== null,
    clearApiKey: () => undefined,
  }
}

function fakeStream(
  events: ProviderEvent[],
  captured?: StreamChatInput[],
): typeof import('../src/main/brain/provider').streamChat {
  return async function* (input: StreamChatInput) {
    captured?.push(input)
    for (const event of events) yield event
  }
}

async function flush(rounds = 40): Promise<void> {
  for (let index = 0; index < rounds; index += 1) {
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}

function setup(options: {
  settings?: Settings
  streamFn?: typeof import('../src/main/brain/provider').streamChat
  apiKey?: string | null
} = {}) {
  const events: ChatEvent[] = []
  const settings = options.settings ?? makeSettings()
  const broker: ActionBroker = {
    request: async () => ({ actionId: 'a', decision: 'denied' }),
    respond: () => false,
    cancelStream: () => undefined,
    cancelAll: () => undefined,
    recordAudit: () => undefined,
    hasPending: () => false,
  }
  const service = createChatService(
    {
      db,
      settings: makeSettingsStore(settings),
      secrets: makeSecrets(options.apiKey === undefined ? 'secret-key' : options.apiKey),
      broker,
      executeTool: async () => ({
        ok: false,
        error: 'Action failed. Please try again.',
        modelText: JSON.stringify({ ok: false, error: 'Action failed. Please try again.' }),
      }),
      streamFn: options.streamFn ?? fakeStream([]),
      now: () => 5000,
    },
    (event) => events.push(event),
  )
  return { service, events }
}

describe('chat service', () => {
  it('streams a reply, persists both messages, and emits ordered events', async () => {
    const captured: StreamChatInput[] = []
    const { service, events } = setup({
      streamFn: fakeStream(
        [
          { type: 'text', text: 'Hel' },
          { type: 'text', text: 'lo' },
          { type: 'finish', reason: 'stop' },
        ],
        captured,
      ),
    })

    const result = service.send({ streamId: 's1', conversationId: null, text: 'Hi there' })
    expect(result).toEqual({ accepted: true })
    await flush()

    const started = events[0]
    expect(started.type).toBe('started')
    if (started.type === 'started') {
      expect(started.streamId).toBe('s1')
      expect(started.conversation.title).toBe('Hi there')
    }
    expect(events.slice(1, 3)).toEqual([
      { type: 'delta', streamId: 's1', text: 'Hel' },
      { type: 'delta', streamId: 's1', text: 'lo' },
    ])
    const done = events[3]
    expect(done.type).toBe('done')
    if (done.type === 'done') {
      expect(done.conversationId).toBeTruthy()
      expect(done.messageId).toBeTruthy()
      expect(done.content).toBe('Hello')
      expect(done.aborted).toBe(false)
    }

    const boot = service.bootstrap()
    expect(boot.conversation?.title).toBe('Hi there')
    expect(boot.messages.map((message) => [message.role, message.content])).toEqual([
      ['user', 'Hi there'],
      ['assistant', 'Hello'],
    ])

    expect(captured).toHaveLength(1)
    expect(captured[0].tools).toEqual(OPENAI_TOOLS)
    expect(captured[0].apiKey).toBe('secret-key')
    expect(captured[0].signal.aborted).toBe(false)
    expect(captured[0].messages[0].role).toBe('system')
    expect(captured[0].messages[0].content).toContain('Nunu')
    expect(captured[0].messages.slice(1)).toEqual([
      { role: 'user', content: 'Hi there' },
    ])
  })

  it('continues an existing conversation and rejects an unknown conversation id', async () => {
    const { service, events } = setup({
      streamFn: fakeStream([{ type: 'text', text: 'ok' }]),
    })
    service.send({ streamId: 's1', conversationId: null, text: 'First' })
    await flush()
    const conversationId = service.listConversations()[0].id

    const accepted = service.send({ streamId: 's2', conversationId, text: 'Second' })
    expect(accepted).toEqual({ accepted: true })
    await flush()

    const started = events.filter((event) => event.type === 'started')
    expect(started).toHaveLength(2)
    if (started[1].type === 'started') {
      expect(started[1].conversation.id).toBe(conversationId)
    }
    expect(service.getMessages(conversationId).map((m) => m.content)).toEqual([
      'First',
      'ok',
      'Second',
      'ok',
    ])

    const missing = service.send({ streamId: 's3', conversationId: 'nope', text: 'Hi' })
    expect(missing).toEqual({ accepted: false, error: 'Conversation not found.' })
  })

  it('builds history with last 20 messages, memory facts, and the ultron persona', async () => {
    const captured: StreamChatInput[] = []
    const settings = makeSettings()
    settings.theme = 'ultron'
    const { service } = setup({
      settings,
      streamFn: fakeStream([{ type: 'text', text: 'ok' }], captured),
    })
    createItem(db, 'memory', 'User likes tea', 100)
    service.send({ streamId: 'seed', conversationId: null, text: 'seed' })
    await flush()
    const conversationId = service.listConversations()[0].id

    for (let index = 1; index <= 22; index += 1) {
      service.send({ streamId: `s${index}`, conversationId, text: `message ${index}` })
      await flush()
    }

    const last = captured[captured.length - 1]
    const system = last.messages[0]
    expect(system.role).toBe('system')
    expect(system.content).toContain('ULTRON')
    expect(system.content).toContain('User likes tea')
    expect(last.messages).toHaveLength(21)
    expect(last.messages[last.messages.length - 1]).toEqual({
      role: 'user',
      content: 'message 22',
    })
    expect(last.messages[1].role).not.toBe('system')
  })

  it('rejects empty input, missing provider config, and concurrent sends', async () => {
    const offline = setup({ settings: makeSettings({ baseUrl: '', model: '' }) })
    expect(offline.service.send({ streamId: 's0', conversationId: null, text: 'hi' })).toEqual({
      accepted: false,
      error: 'AI brain is offline. Configure a provider in Settings.',
    })

    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const slowStream = (async function* () {
      yield { type: 'text', text: 'start' } as ProviderEvent
      await gate
      yield { type: 'finish', reason: 'stop' } as ProviderEvent
    }) as typeof import('../src/main/brain/provider').streamChat

    const { service } = setup({ streamFn: slowStream })
    expect(service.send({ streamId: 's1', conversationId: null, text: '   ' })).toEqual({
      accepted: false,
      error: 'Message cannot be empty.',
    })
    expect(service.send({ streamId: 's2', conversationId: null, text: 'first' })).toEqual({
      accepted: true,
    })
    expect(service.send({ streamId: 's3', conversationId: null, text: 'second' })).toEqual({
      accepted: false,
      error: 'Nunu is still responding.',
    })
    release()
    await flush()
  })

  it('emits a ProviderError message and does not persist an assistant reply', async () => {
    const { service, events } = setup({
      streamFn: async function* () {
        throw new ProviderError('Provider request failed (HTTP 500).')
      },
    })
    service.send({ streamId: 's1', conversationId: null, text: 'Hi' })
    await flush()

    expect(events[events.length - 1]).toEqual({
      type: 'error',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      message: 'Provider request failed (HTTP 500).',
    })
    const boot = service.bootstrap()
    expect(boot.messages.map((m) => m.role)).toEqual(['user'])
  })

  it('uses a generic message for unexpected errors and stays usable', async () => {
    const { service, events } = setup({
      streamFn: async function* () {
        throw new Error('boom')
      },
    })
    service.send({ streamId: 's1', conversationId: null, text: 'Hi' })
    await flush()
    const last = events[events.length - 1]
    expect(last.type).toBe('error')
    if (last.type === 'error') {
      expect(last.message).toBe('Something went wrong. Please try again.')
    }
    expect(service.send({ streamId: 's2', conversationId: null, text: 'Again' })).toEqual({
      accepted: true,
    })
    await flush()
  })

  it('emits done with a null messageId when the reply is empty', async () => {
    const { service, events } = setup({
      streamFn: fakeStream([{ type: 'finish', reason: 'stop' }]),
    })
    service.send({ streamId: 's1', conversationId: null, text: 'Hi' })
    await flush()
    expect(events[events.length - 1]).toEqual({
      type: 'done',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      messageId: null,
      content: '',
      aborted: false,
    })
    expect(service.bootstrap().messages.map((m) => m.role)).toEqual(['user'])
  })

  it('aborts a stream with partial content and persists the partial reply', async () => {
    const streamFn = (async function* (input: StreamChatInput) {
      yield { type: 'text', text: 'Partial' } as ProviderEvent
      await new Promise<void>((_, reject) => {
        input.signal.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    }) as typeof import('../src/main/brain/provider').streamChat

    const { service, events } = setup({ streamFn })
    service.send({ streamId: 's1', conversationId: null, text: 'Hi' })
    await flush()
    await service.abort('s1')

    const done = events[events.length - 1]
    expect(done.type).toBe('done')
    if (done.type === 'done') {
      expect(done.aborted).toBe(true)
      expect(done.content).toBe('Partial')
      expect(done.messageId).toBeTruthy()
    }
    expect(service.bootstrap().messages.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Hi'],
      ['assistant', 'Partial'],
    ])
  })

  it('stopAll awaits the active stream and persists its partial reply before returning', async () => {
    const streamFn = (async function* (input: StreamChatInput) {
      yield { type: 'text', text: 'Partial' } as ProviderEvent
      await new Promise<void>((_, reject) => {
        input.signal.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    }) as typeof import('../src/main/brain/provider').streamChat

    const { service } = setup({ streamFn })
    service.send({ streamId: 's1', conversationId: null, text: 'Hi' })
    await flush()
    await service.stopAll()

    expect(service.bootstrap().messages.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Hi'],
      ['assistant', 'Partial'],
    ])
    expect(service.send({ streamId: 's1', conversationId: null, text: 'Next' })).toEqual({
      accepted: true,
    })
    await flush()
  })

  it('aborts a stream without content and does not persist a reply', async () => {
    const streamFn = (async function* (input: StreamChatInput) {
      await new Promise<void>((_, reject) => {
        input.signal.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    }) as typeof import('../src/main/brain/provider').streamChat

    const { service, events } = setup({ streamFn })
    service.send({ streamId: 's1', conversationId: null, text: 'Hi' })
    await flush()
    await service.abort('s1')

    expect(events[events.length - 1]).toEqual({
      type: 'done',
      streamId: 's1',
      conversationId: expect.any(String) as unknown as string,
      messageId: null,
      content: '',
      aborted: true,
    })
    expect(service.bootstrap().messages.map((m) => m.role)).toEqual(['user'])
    expect(listItems(db, 'memory')).toEqual([])
  })
})
