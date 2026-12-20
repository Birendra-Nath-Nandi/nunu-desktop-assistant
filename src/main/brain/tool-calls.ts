import type { ToolName } from '@shared/tools'
import { getTool, validateToolArgs, type ToolDefinition } from '../actions/registry'
import type { ProviderEvent } from './provider'
import type { ProviderMessage, ProviderToolCall } from './request'

export interface ToolCallDelta {
  index: number
  id?: string
  name?: string
  argumentsDelta?: string
}

export interface ToolCallAccumulator {
  push(delta: ToolCallDelta): void
  result(): ProviderToolCall[]
}

export type ExtractedToolCall =
  | {
      ok: true
      call: { id: string; name: ToolName; args: unknown; definition: ToolDefinition }
    }
  | { ok: false; error: string }

const MULTIPLE_CALLS_ERROR = 'Nunu allows one action per message.'
const UNAVAILABLE_ACTION_ERROR = 'Nunu tried to use an unavailable action.'
const INVALID_ARGUMENTS_ERROR = 'Nunu proposed an action with invalid arguments.'

interface AccumulatedCall {
  id: string
  name: string
  args: string
}

export function createToolCallAccumulator(): ToolCallAccumulator {
  const callsByIndex = new Map<number, AccumulatedCall>()

  return {
    push(delta) {
      let entry = callsByIndex.get(delta.index)
      if (!entry) {
        entry = { id: '', name: '', args: '' }
        callsByIndex.set(delta.index, entry)
      }
      if (entry.id.length === 0 && typeof delta.id === 'string' && delta.id.length > 0) {
        entry.id = delta.id
      }
      if (entry.name.length === 0 && typeof delta.name === 'string' && delta.name.length > 0) {
        entry.name = delta.name
      }
      if (typeof delta.argumentsDelta === 'string') {
        entry.args += delta.argumentsDelta
      }
    },

    result() {
      return [...callsByIndex.entries()]
        .sort(([left], [right]) => left - right)
        .map(([index, entry]) => ({
          id: entry.id || `call_${index}`,
          type: 'function' as const,
          function: { name: entry.name, arguments: entry.args },
        }))
    },
  }
}

export function accumulateToolCalls(events: ProviderEvent[]): ProviderToolCall[] {
  const accumulator = createToolCallAccumulator()
  for (const event of events) {
    if (event.type === 'tool_call_delta') {
      accumulator.push({
        index: event.index,
        id: event.id,
        name: event.name,
        argumentsDelta: event.argumentsDelta,
      })
    }
  }
  return accumulator.result()
}

export function extractSingleToolCall(
  calls: ProviderToolCall[],
  lookup: (name: string) => ToolDefinition | null = getTool,
): ExtractedToolCall {
  if (calls.length > 1) return { ok: false, error: MULTIPLE_CALLS_ERROR }
  if (calls.length === 0) return { ok: false, error: INVALID_ARGUMENTS_ERROR }

  const call = calls[0]
  if (!call) return { ok: false, error: INVALID_ARGUMENTS_ERROR }

  const name = call.function.name
  const definition = lookup(name)
  if (!definition) return { ok: false, error: UNAVAILABLE_ACTION_ERROR }

  let parsedArgs: unknown
  try {
    parsedArgs = JSON.parse(call.function.arguments)
  } catch {
    return { ok: false, error: INVALID_ARGUMENTS_ERROR }
  }

  const validation = validateToolArgs(name, parsedArgs)
  if (!validation.ok) return { ok: false, error: INVALID_ARGUMENTS_ERROR }

  return {
    ok: true,
    call: {
      id: call.id,
      name: name as ToolName,
      args: validation.args,
      definition,
    },
  }
}

export function buildToolFollowUpMessages(input: {
  messages: ProviderMessage[]
  preamble: string
  toolCall: ProviderToolCall
  modelText: string
}): ProviderMessage[] {
  return [
    ...input.messages,
    {
      role: 'assistant',
      content: input.preamble,
      tool_calls: [input.toolCall],
    },
    {
      role: 'tool',
      tool_call_id: input.toolCall.id,
      content: input.modelText,
    },
  ]
}
