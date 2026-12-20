import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '../src/shared/settings'
import {
  ProviderError,
  streamChat,
  testProviderConnection,
  type ProviderEvent,
  type StreamChatInput,
} from '../src/main/brain/provider'
import type { ProviderMessage } from '../src/main/brain/request'

function makeSettings(baseUrl = 'https://api.example.com/v1', model = 'test-model'): Settings {
  return {
    ...DEFAULT_SETTINGS,
    provider: { baseUrl, model, temperature: 0.5, maxTokens: 256 },
  }
}

const messages: ProviderMessage[] = [{ role: 'user', content: 'Hi' }]

function streamResponse(chunks: string[], contentType = 'text/event-stream'): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'content-type': contentType } })
}

type FetchCall = { url: string; init: RequestInit | undefined; body: Record<string, unknown> }

function fakeFetch(responseOrError: () => Response | Promise<Response>): {
  calls: FetchCall[]
  fetchFn: typeof fetch
} {
  const calls: FetchCall[] = []
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    calls.push({ url: String(url), init, body })
    return responseOrError()
  }) as typeof fetch
  return { calls, fetchFn }
}

async function collect(gen: AsyncGenerator<ProviderEvent>): Promise<ProviderEvent[]> {
  const events: ProviderEvent[] = []
  for await (const event of gen) events.push(event)
  return events
}

function runStream(fetchFn: typeof fetch, overrides: Partial<StreamChatInput> = {}) {
  return collect(
    streamChat({
      settings: makeSettings(),
      apiKey: 'secret-key',
      messages,
      signal: new AbortController().signal,
      fetchFn,
      ...overrides,
    }),
  )
}

async function errorFrom(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise
  } catch (error) {
    return error
  }
  return null
}

describe('streamChat', () => {
  it('streams SSE events across chunk boundaries and stops on [DONE]', async () => {
    const { calls, fetchFn } = fakeFetch(() =>
      streamResponse([
        'data: {"choices":[{"delta":{"content":"Hel',
        'lo"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" world"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\ndata: {"choices":[{"delta":{"content":"ignored"}}]}\n\n',
      ]),
    )
    const events = await runStream(fetchFn, { tools: [{ type: 'function' }] })

    expect(events).toEqual([
      { type: 'text', text: 'Hello' },
      { type: 'text', text: ' world' },
      { type: 'finish', reason: 'stop' },
    ])
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('https://api.example.com/v1/chat/completions')
    expect(calls[0].init?.method).toBe('POST')
    expect(calls[0].init?.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer secret-key',
    })
    expect(calls[0].body.stream).toBe(true)
    expect(calls[0].body.model).toBe('test-model')
    expect(calls[0].body.tools).toEqual([{ type: 'function' }])
  })

  it('handles CRLF, comments, malformed JSON and tool call deltas', async () => {
    const { fetchFn } = fakeFetch(() =>
      streamResponse([
        ': keep-alive\r\n\r\n',
        'data: not-json\r\n\r\n',
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"get_","arguments":"{\\"a\\""}}]}}]}\r\n\r\n',
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":":1}"}}]},"finish_reason":"tool_calls"}]}\r\n\r\n',
        'data: [DONE]\r\n\r\n',
      ]),
    )
    const events = await runStream(fetchFn, { apiKey: null })
    expect(events).toEqual([
      { type: 'tool_call_delta', index: 0, id: 'call_1', name: 'get_', argumentsDelta: '{"a"' },
      { type: 'tool_call_delta', index: 0, argumentsDelta: ':1}' },
      { type: 'finish', reason: 'tool_calls' },
    ])
  })

  it('parses a non-stream JSON response into equivalent events', async () => {
    const payload = {
      choices: [
        {
          message: {
            content: 'Hello there',
            tool_calls: [
              { id: 'call_9', type: 'function', function: { name: 'create_note', arguments: '{"body":"x"}' } },
            ],
          },
          finish_reason: 'stop',
        },
      ],
    }
    const { fetchFn } = fakeFetch(
      () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        }),
    )
    const events = await runStream(fetchFn)
    expect(events).toEqual([
      { type: 'text', text: 'Hello there' },
      { type: 'tool_call_delta', index: 0, id: 'call_9', name: 'create_note', argumentsDelta: '{"body":"x"}' },
      { type: 'finish', reason: 'stop' },
    ])
  })

  it('throws the exact friendly ProviderError for HTTP statuses without leaking the key', async () => {
    const cases: Array<[number, string]> = [
      [401, 'Provider rejected the API key (HTTP 401).'],
      [403, 'Provider rejected the API key (HTTP 403).'],
      [404, 'Provider endpoint or model was not found (HTTP 404).'],
      [429, 'Provider rate limit reached (HTTP 429). Try again shortly.'],
      [500, 'Provider request failed (HTTP 500).'],
    ]
    for (const [status, message] of cases) {
      const { fetchFn } = fakeFetch(() => new Response('nope', { status }))
      const error = await errorFrom(runStream(fetchFn))
      expect(error).toBeInstanceOf(ProviderError)
      expect((error as Error).message).toBe(message)
      expect((error as Error).message).not.toContain('secret-key')
    }
  })

  it('maps network failures to a friendly ProviderError', async () => {
    const { fetchFn } = fakeFetch(() => {
      throw new TypeError('fetch failed')
    })
    const error = await errorFrom(runStream(fetchFn))
    expect(error).toBeInstanceOf(ProviderError)
    expect((error as Error).message).toBe(
      'Could not reach the provider. Check your connection and base URL.',
    )
    expect((error as Error).message).not.toContain('secret-key')
  })

  it('propagates an AbortError without conversion', async () => {
    const abortError = new Error('aborted')
    abortError.name = 'AbortError'
    const { fetchFn } = fakeFetch(() => {
      throw abortError
    })
    const error = await errorFrom(runStream(fetchFn))
    expect((error as Error).name).toBe('AbortError')
    expect(error).not.toBeInstanceOf(ProviderError)
  })

  it('throws AbortError for an already-aborted signal without calling fetch', async () => {
    const controller = new AbortController()
    controller.abort()
    const { calls, fetchFn } = fakeFetch(() => streamResponse(['data: [DONE]\n\n']))
    const error = await errorFrom(runStream(fetchFn, { signal: controller.signal }))
    expect((error as Error).name).toBe('AbortError')
    expect(calls).toHaveLength(0)
  })

  it('throws AbortError when the signal aborts during streaming', async () => {
    const controller = new AbortController()
    const body = new ReadableStream<Uint8Array>({
      start(streamController) {
        streamController.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"a"}}]}\n\n'))
        controller.signal.addEventListener('abort', () => {
          const aborted = new Error('aborted')
          aborted.name = 'AbortError'
          streamController.error(aborted)
        })
      },
    })
    const fetchFn = (async () => new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })) as typeof fetch
    const gen = streamChat({
      settings: makeSettings(),
      apiKey: 'secret-key',
      messages,
      signal: controller.signal,
      fetchFn,
    })
    const first = await gen.next()
    expect(first.value).toEqual({ type: 'text', text: 'a' })
    controller.abort()
    const error = await errorFrom(gen.next())
    expect((error as Error).name).toBe('AbortError')
  })
})

describe('testProviderConnection', () => {
  it('rejects missing provider configuration', async () => {
    const result = await testProviderConnection({
      settings: makeSettings('', ''),
      apiKey: null,
      fetchFn: (async () => new Response('{}')) as typeof fetch,
    })
    expect(result).toEqual({ ok: false, error: 'Configure a base URL and model first.' })
  })

  it('sends a tiny non-stream request and returns latency', async () => {
    const { calls, fetchFn } = fakeFetch(
      () => new Response('{"choices":[]}', { status: 200, headers: { 'content-type': 'application/json' } }),
    )
    const result = await testProviderConnection({
      settings: makeSettings(),
      apiKey: 'secret-key',
      fetchFn,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(typeof result.latencyMs).toBe('number')
      expect(result.latencyMs).toBeGreaterThanOrEqual(0)
    }
    expect(calls).toHaveLength(1)
    expect(calls[0].body.stream).toBe(false)
    expect(calls[0].body.max_tokens).toBe(8)
    expect(calls[0].body.messages).toEqual([{ role: 'user', content: 'Reply with OK.' }])
  })

  it('returns friendly errors for HTTP failures and network errors without the key', async () => {
    const statusFetch = fakeFetch(() => new Response('no', { status: 404 }))
    const statusResult = await testProviderConnection({
      settings: makeSettings(),
      apiKey: 'secret-key',
      fetchFn: statusFetch.fetchFn,
    })
    expect(statusResult).toEqual({
      ok: false,
      error: 'Provider endpoint or model was not found (HTTP 404).',
    })

    const networkFetch = fakeFetch(() => {
      throw new TypeError('fail')
    })
    const networkResult = await testProviderConnection({
      settings: makeSettings(),
      apiKey: 'secret-key',
      fetchFn: networkFetch.fetchFn,
    })
    expect(networkResult).toEqual({
      ok: false,
      error: 'Could not reach the provider. Check your connection and base URL.',
    })
    if (!networkResult.ok) expect(networkResult.error).not.toContain('secret-key')
  })

  it('returns the invalid URL error for a bad base URL', async () => {
    const result = await testProviderConnection({
      settings: makeSettings('ftp://example.com', 'model'),
      apiKey: 'secret-key',
      fetchFn: (async () => new Response('{}')) as typeof fetch,
    })
    expect(result).toEqual({ ok: false, error: 'Invalid provider URL' })
  })
})
