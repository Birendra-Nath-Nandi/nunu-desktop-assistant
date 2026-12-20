import type { Settings } from '@shared/settings'

export type ProviderToolCall = {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export type ProviderMessage = {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: ProviderToolCall[]
  tool_call_id?: string
}

export type ChatRequestBody = {
  model: string
  messages: ProviderMessage[]
  temperature: number
  max_tokens: number
  stream: boolean
  tools?: unknown[]
  tool_choice?: 'auto'
}

export type ChatRequest = {
  url: string
  headers: Record<string, string>
  body: ChatRequestBody
}

export type BuildChatRequestInput = {
  settings: Settings
  apiKey: string | null
  messages: ProviderMessage[]
  tools?: unknown[]
  stream: boolean
  maxTokensOverride?: number
}

export function normalizeBaseUrl(baseUrl: string): string {
  let trimmed = baseUrl.trim()
  while (trimmed.endsWith('/')) trimmed = trimmed.slice(0, -1)
  return trimmed
}

function assertHttpUrl(normalizedUrl: string): void {
  let parsed: URL
  try {
    parsed = new URL(normalizedUrl)
  } catch {
    throw new Error('Invalid provider URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Invalid provider URL')
  }
}

export function buildChatRequest(input: BuildChatRequestInput): ChatRequest {
  const base = normalizeBaseUrl(input.settings.provider.baseUrl)
  assertHttpUrl(base)

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const key = (input.apiKey ?? '').trim()
  if (key.length > 0) {
    headers.Authorization = `Bearer ${key}`
  }

  const body: ChatRequestBody = {
    model: input.settings.provider.model,
    messages: input.messages,
    temperature: input.settings.provider.temperature,
    max_tokens: input.maxTokensOverride ?? input.settings.provider.maxTokens,
    stream: input.stream,
  }

  if (input.tools !== undefined && input.tools.length > 0) {
    body.tools = input.tools
    body.tool_choice = 'auto'
  }

  return { url: `${base}/chat/completions`, headers, body }
}
