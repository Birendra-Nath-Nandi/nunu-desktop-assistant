import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '../src/shared/settings'
import {
  buildChatRequest,
  normalizeBaseUrl,
  type ProviderMessage,
} from '../src/main/brain/request'

function makeSettings(baseUrl: string): Settings {
  return {
    ...DEFAULT_SETTINGS,
    provider: { baseUrl, model: 'test-model', temperature: 0.4, maxTokens: 512 },
  }
}

const messages: ProviderMessage[] = [{ role: 'user', content: 'Hello' }]

describe('normalizeBaseUrl', () => {
  it('trims whitespace and trailing slashes', () => {
    expect(normalizeBaseUrl('  https://api.example.com/v1///  ')).toBe('https://api.example.com/v1')
    expect(normalizeBaseUrl('http://localhost:11434')).toBe('http://localhost:11434')
    expect(normalizeBaseUrl('  https://api.example.com/  ')).toBe('https://api.example.com')
  })
})

describe('buildChatRequest', () => {
  it('builds the completions URL and body', () => {
    const req = buildChatRequest({
      settings: makeSettings('https://api.example.com/v1/'),
      apiKey: 'secret-key',
      messages,
      stream: true,
    })
    expect(req.url).toBe('https://api.example.com/v1/chat/completions')
    expect(req.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer secret-key',
    })
    expect(req.body).toEqual({
      model: 'test-model',
      messages,
      temperature: 0.4,
      max_tokens: 512,
      stream: true,
    })
  })

  it('omits Authorization when the key is null, empty or blank', () => {
    for (const apiKey of [null, '', '   ']) {
      const req = buildChatRequest({
        settings: makeSettings('https://api.example.com/v1'),
        apiKey,
        messages,
        stream: false,
      })
      expect(req.headers.Authorization).toBeUndefined()
      expect(req.headers['Content-Type']).toBe('application/json')
    }
  })

  it('trims the key used in the Authorization header', () => {
    const req = buildChatRequest({
      settings: makeSettings('https://api.example.com/v1'),
      apiKey: '  key-1  ',
      messages,
      stream: false,
    })
    expect(req.headers.Authorization).toBe('Bearer key-1')
  })

  it('supports stream false and maxTokensOverride', () => {
    const req = buildChatRequest({
      settings: makeSettings('https://api.example.com/v1'),
      apiKey: null,
      messages,
      stream: false,
      maxTokensOverride: 8,
    })
    expect(req.body.stream).toBe(false)
    expect(req.body.max_tokens).toBe(8)
  })

  it('includes tools and tool_choice only when tools is non-empty', () => {
    const tools = [{ type: 'function', function: { name: 'get_system_status' } }]
    const withTools = buildChatRequest({
      settings: makeSettings('https://api.example.com/v1'),
      apiKey: null,
      messages,
      tools,
      stream: true,
    })
    expect(withTools.body.tools).toEqual(tools)
    expect(withTools.body.tool_choice).toBe('auto')

    const withoutTools = buildChatRequest({
      settings: makeSettings('https://api.example.com/v1'),
      apiKey: null,
      messages,
      tools: [],
      stream: true,
    })
    expect(withoutTools.body.tools).toBeUndefined()
    expect(withoutTools.body.tool_choice).toBeUndefined()
    expect('tools' in withoutTools.body).toBe(false)
  })

  it('keeps tool message fields in OpenAI format', () => {
    const toolMessages: ProviderMessage[] = [
      {
        role: 'assistant',
        content: '',
        tool_calls: [
          { id: 'call_1', type: 'function', function: { name: 'get_system_status', arguments: '{}' } },
        ],
      },
      { role: 'tool', content: 'ok', tool_call_id: 'call_1' },
    ]
    const req = buildChatRequest({
      settings: makeSettings('https://api.example.com/v1'),
      apiKey: null,
      messages: toolMessages,
      stream: true,
    })
    expect(req.body.messages).toEqual(toolMessages)
  })

  it('rejects invalid URLs and non-http schemes without leaking the key', () => {
    const badUrls = ['', '   ', 'not a url', 'file:///c:/secret', 'ftp://example.com', 'javascript:alert(1)']
    for (const baseUrl of badUrls) {
      let error: unknown
      try {
        buildChatRequest({
          settings: makeSettings(baseUrl),
          apiKey: 'top-secret-key',
          messages,
          stream: true,
        })
      } catch (err) {
        error = err
      }
      expect(error).toBeInstanceOf(Error)
      expect((error as Error).message).toBe('Invalid provider URL')
      expect((error as Error).message).not.toContain('top-secret-key')
    }
  })
})
