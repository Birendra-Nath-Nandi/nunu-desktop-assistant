import { isProviderConfigured, type Settings } from '@shared/settings'
import type { ProviderTestResult } from '@shared/chat'
import { isAbortError, isObject } from '../util/guards'
import { parseSseBlock } from './sse'
import { buildChatRequest, type ProviderMessage, type ProviderToolCall } from './request'

export type { ProviderMessage, ProviderToolCall }

export type ProviderEvent =
  | { type: 'text'; text: string }
  | { type: 'tool_call_delta'; index: number; id?: string; name?: string; argumentsDelta?: string }
  | { type: 'finish'; reason: string | null }

export interface StreamChatInput {
  settings: Settings
  apiKey: string | null
  messages: ProviderMessage[]
  tools?: unknown[]
  signal: AbortSignal
  fetchFn?: typeof fetch
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderError'
  }
}

const NETWORK_ERROR = 'Could not reach the provider. Check your connection and base URL.'

function statusMessage(status: number): string {
  if (status === 401 || status === 403) return `Provider rejected the API key (HTTP ${status}).`
  if (status === 404) return 'Provider endpoint or model was not found (HTTP 404).'
  if (status === 429) return 'Provider rate limit reached (HTTP 429). Try again shortly.'
  return `Provider request failed (HTTP ${status}).`
}

function createAbortError(): Error {
  const error = new Error('The operation was aborted.')
  error.name = 'AbortError'
  return error
}

function firstChoice(data: unknown): Record<string, unknown> | null {
  if (!isObject(data) || !Array.isArray(data.choices)) return null
  const choice = data.choices[0]
  return isObject(choice) ? choice : null
}

function toolCallEvents(toolCalls: unknown): ProviderEvent[] {
  if (!Array.isArray(toolCalls)) return []
  const events: ProviderEvent[] = []
  toolCalls.forEach((rawCall, position) => {
    if (!isObject(rawCall)) return
    const index = typeof rawCall.index === 'number' ? rawCall.index : position
    const id = typeof rawCall.id === 'string' ? rawCall.id : undefined
    const fn = isObject(rawCall.function) ? rawCall.function : null
    const name = fn && typeof fn.name === 'string' ? fn.name : undefined
    const argumentsDelta = fn && typeof fn.arguments === 'string' ? fn.arguments : undefined
    if (id === undefined && name === undefined && argumentsDelta === undefined) return
    const event: ProviderEvent = { type: 'tool_call_delta', index }
    if (id !== undefined) event.id = id
    if (name !== undefined) event.name = name
    if (argumentsDelta !== undefined) event.argumentsDelta = argumentsDelta
    events.push(event)
  })
  return events
}

function contentEvents(source: unknown): ProviderEvent[] {
  if (!isObject(source)) return []
  const events: ProviderEvent[] = []
  if (typeof source.content === 'string' && source.content.length > 0) {
    events.push({ type: 'text', text: source.content })
  }
  events.push(...toolCallEvents(source.tool_calls))
  return events
}

function eventsFromStreamPayload(data: unknown): ProviderEvent[] {
  const choice = firstChoice(data)
  if (!choice) return []
  const events = contentEvents(choice.delta)
  if (typeof choice.finish_reason === 'string') {
    events.push({ type: 'finish', reason: choice.finish_reason })
  }
  return events
}

function eventsFromJsonPayload(data: unknown): ProviderEvent[] {
  const choice = firstChoice(data)
  if (!choice) return []
  const events = contentEvents(choice.message)
  const reason = typeof choice.finish_reason === 'string' ? choice.finish_reason : null
  events.push({ type: 'finish', reason })
  return events
}

type BlockResult = { stop: boolean; events: ProviderEvent[] }

function processSseBlock(block: string): BlockResult {
  const payload = parseSseBlock(block)
  if (payload === null) return { stop: false, events: [] }
  if (payload.trim() === '[DONE]') return { stop: true, events: [] }
  let data: unknown
  try {
    data = JSON.parse(payload)
  } catch {
    return { stop: false, events: [] }
  }
  return { stop: false, events: eventsFromStreamPayload(data) }
}

function findBlockBoundary(text: string): { index: number; length: number } | null {
  const match = /\r?\n\r?\n/.exec(text)
  if (!match) return null
  return { index: match.index, length: match[0].length }
}

async function* readSseEvents(response: Response, signal: AbortSignal): AsyncGenerator<ProviderEvent> {
  const body = response.body
  if (!body) return
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      if (signal.aborted) throw createAbortError()
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let boundary = findBlockBoundary(buffer)
      while (boundary !== null) {
        const block = buffer.slice(0, boundary.index)
        buffer = buffer.slice(boundary.index + boundary.length)
        const result = processSseBlock(block)
        if (result.stop) return
        for (const event of result.events) yield event
        boundary = findBlockBoundary(buffer)
      }
    }
    buffer += decoder.decode()
    const result = processSseBlock(buffer)
    if (!result.stop) {
      for (const event of result.events) yield event
    }
  } catch (error) {
    if (isAbortError(error) || signal.aborted) throw createAbortError()
    throw error
  } finally {
    reader.releaseLock()
  }
}

export async function* streamChat(input: StreamChatInput): AsyncGenerator<ProviderEvent> {
  const fetchFn = input.fetchFn ?? fetch
  const request = buildChatRequest({
    settings: input.settings,
    apiKey: input.apiKey,
    messages: input.messages,
    tools: input.tools,
    stream: true,
  })
  if (input.signal.aborted) throw createAbortError()

  let response: Response
  try {
    response = await fetchFn(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify(request.body),
      signal: input.signal,
    })
  } catch (error) {
    if (isAbortError(error) || input.signal.aborted) throw createAbortError()
    throw new ProviderError(NETWORK_ERROR)
  }

  if (!response.ok) {
    throw new ProviderError(statusMessage(response.status))
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase()
  if (contentType.includes('application/json')) {
    let data: unknown
    try {
      data = await response.json()
    } catch (error) {
      if (isAbortError(error) || input.signal.aborted) throw createAbortError()
      return
    }
    for (const event of eventsFromJsonPayload(data)) yield event
    return
  }

  yield* readSseEvents(response, input.signal)
}

export async function testProviderConnection(input: {
  settings: Settings
  apiKey: string | null
  fetchFn?: typeof fetch
}): Promise<ProviderTestResult> {
  if (!isProviderConfigured(input.settings)) {
    return { ok: false, error: 'Configure a base URL and model first.' }
  }
  const fetchFn = input.fetchFn ?? fetch
  let request
  try {
    request = buildChatRequest({
      settings: input.settings,
      apiKey: input.apiKey,
      messages: [{ role: 'user', content: 'Reply with OK.' }],
      stream: false,
      maxTokensOverride: 8,
    })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid provider URL' }
  }

  const startedAt = performance.now()
  try {
    const response = await fetchFn(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify(request.body),
    })
    if (!response.ok) {
      return { ok: false, error: statusMessage(response.status) }
    }
    return { ok: true, latencyMs: Math.round(performance.now() - startedAt) }
  } catch {
    return { ok: false, error: NETWORK_ERROR }
  }
}
