import { describe, expect, it } from 'vitest'
import { getTool } from '../src/main/actions/registry'
import type { ProviderEvent } from '../src/main/brain/provider'
import type { ProviderMessage, ProviderToolCall } from '../src/main/brain/request'
import {
  accumulateToolCalls,
  buildToolFollowUpMessages,
  createToolCallAccumulator,
  extractSingleToolCall,
} from '../src/main/brain/tool-calls'

function call(name: string, args: string, id = 'call_1'): ProviderToolCall {
  return { id, type: 'function', function: { name, arguments: args } }
}

describe('tool-call accumulation helpers', () => {
  it('accumulates split deltas with id and name from the first delta', () => {
    const accumulator = createToolCallAccumulator()
    accumulator.push({ index: 0, id: 'call_abc', name: 'create_note' })
    accumulator.push({ index: 0, argumentsDelta: '{"bo' })
    accumulator.push({ index: 0, argumentsDelta: 'dy":"hel' })
    accumulator.push({ index: 0, argumentsDelta: 'lo"}' })

    expect(accumulator.result()).toEqual([
      {
        id: 'call_abc',
        type: 'function',
        function: { name: 'create_note', arguments: '{"body":"hello"}' },
      },
    ])
  })

  it('returns fresh result objects without resetting accumulated state', () => {
    const accumulator = createToolCallAccumulator()
    accumulator.push({ index: 1, id: 'call_1', name: 'open_app', argumentsDelta: '{"app":' })
    const first = accumulator.result()
    accumulator.push({ index: 1, argumentsDelta: '"notepad"}' })
    const second = accumulator.result()

    expect(first).toEqual([
      {
        id: 'call_1',
        type: 'function',
        function: { name: 'open_app', arguments: '{"app":' },
      },
    ])
    expect(second).toEqual([
      {
        id: 'call_1',
        type: 'function',
        function: { name: 'open_app', arguments: '{"app":"notepad"}' },
      },
    ])
    expect(second).not.toBe(first)
    expect(second[0]).not.toBe(first[0])
    expect(second[0]?.function).not.toBe(first[0]?.function)
  })

  it('uses fallback ids, keeps the first non-empty id and name, and sorts by index', () => {
    const accumulator = createToolCallAccumulator()
    accumulator.push({ index: 10, id: 'call_ten', name: 'open_url', argumentsDelta: '{}' })
    accumulator.push({ index: 2, argumentsDelta: '{}' })
    accumulator.push({ index: 0, id: '', name: '' })
    accumulator.push({ index: 0, id: 'call_zero', name: 'create_note' })
    accumulator.push({
      index: 0,
      id: 'call_ignored',
      name: 'create_todo',
      argumentsDelta: '{}',
    })

    expect(accumulator.result()).toEqual([
      {
        id: 'call_zero',
        type: 'function',
        function: { name: 'create_note', arguments: '{}' },
      },
      { id: 'call_2', type: 'function', function: { name: '', arguments: '{}' } },
      {
        id: 'call_ten',
        type: 'function',
        function: { name: 'open_url', arguments: '{}' },
      },
    ])
  })

  it('accumulates tool call events and ignores other events', () => {
    const events: ProviderEvent[] = [
      { type: 'text', text: 'Let me check.' },
      {
        type: 'tool_call_delta',
        index: 0,
        id: 'call_1',
        name: 'open_url',
        argumentsDelta: '{"url":"https://',
      },
      { type: 'finish', reason: 'tool_calls' },
      { type: 'tool_call_delta', index: 0, argumentsDelta: 'example.com"}' },
    ]

    expect(accumulateToolCalls(events)).toEqual([
      {
        id: 'call_1',
        type: 'function',
        function: { name: 'open_url', arguments: '{"url":"https://example.com"}' },
      },
    ])
    expect(accumulateToolCalls([])).toEqual([])
  })

  it('extracts a single valid tool call with Zod-parsed arguments', () => {
    const result = extractSingleToolCall([
      call('create_note', '{"body":"  hello  "}', 'call_note'),
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Expected a valid tool call')
    expect(result.call.id).toBe('call_note')
    expect(result.call.name).toBe('create_note')
    expect(result.call.args).toEqual({ body: 'hello' })
    expect(result.call.definition).toBe(getTool('create_note'))
  })

  it('uses the supplied lookup function', () => {
    const seen: string[] = []
    const result = extractSingleToolCall([call('open_app', '{"app":"notepad"}')], (name) => {
      seen.push(name)
      return getTool(name)
    })

    expect(seen).toEqual(['open_app'])
    expect(result.ok).toBe(true)
  })

  it('rejects multiple tool calls', () => {
    expect(
      extractSingleToolCall([
        call('create_note', '{"body":"one"}', 'call_1'),
        call('create_note', '{"body":"two"}', 'call_2'),
      ]),
    ).toEqual({ ok: false, error: 'Nunu allows one action per message.' })
  })

  it('rejects an unknown tool name', () => {
    expect(extractSingleToolCall([call('launch_missiles', '{}')])).toEqual({
      ok: false,
      error: 'Nunu tried to use an unavailable action.',
    })
  })

  it('rejects malformed JSON arguments', () => {
    expect(extractSingleToolCall([call('create_note', '{"body":')])).toEqual({
      ok: false,
      error: 'Nunu proposed an action with invalid arguments.',
    })
  })

  it('rejects arguments that fail Zod validation', () => {
    expect(extractSingleToolCall([call('create_note', '{"body":"   "}')])).toEqual({
      ok: false,
      error: 'Nunu proposed an action with invalid arguments.',
    })
    expect(extractSingleToolCall([call('create_note', '{}')])).toEqual({
      ok: false,
      error: 'Nunu proposed an action with invalid arguments.',
    })
  })

  it('rejects an empty call list', () => {
    expect(extractSingleToolCall([])).toEqual({
      ok: false,
      error: 'Nunu proposed an action with invalid arguments.',
    })
  })

  it('builds follow-up messages in order without mutating the originals', () => {
    const messages: ProviderMessage[] = [
      { role: 'system', content: 'You are Nunu.' },
      { role: 'user', content: 'Make a note.' },
    ]
    const toolCall = call('create_note', '{"body":"hello"}', 'call_note')
    const modelText = JSON.stringify({ ok: true, result: 'Created note #note-123.' })

    const followUp = buildToolFollowUpMessages({
      messages,
      preamble: 'Creating the note.',
      toolCall,
      modelText,
    })

    expect(followUp).toEqual([
      { role: 'system', content: 'You are Nunu.' },
      { role: 'user', content: 'Make a note.' },
      {
        role: 'assistant',
        content: 'Creating the note.',
        tool_calls: [toolCall],
      },
      { role: 'tool', tool_call_id: 'call_note', content: modelText },
    ])
    expect(followUp).not.toBe(messages)
    expect(messages).toHaveLength(2)
  })
})
