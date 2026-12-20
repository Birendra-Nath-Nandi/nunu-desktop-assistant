import { describe, expect, it } from 'vitest'
import { parseSseBlock, parseSseText } from '../src/main/brain/sse'

describe('parseSseBlock', () => {
  it('parses a single data line', () => {
    expect(parseSseBlock('data: hello')).toBe('hello')
  })

  it('strips one optional leading space only', () => {
    expect(parseSseBlock('data:  two spaces')).toBe(' two spaces')
    expect(parseSseBlock('data:no space')).toBe('no space')
  })

  it('joins multi-line data with newlines', () => {
    expect(parseSseBlock('data: line one\ndata: line two')).toBe('line one\nline two')
  })

  it('handles CRLF and CR line endings', () => {
    expect(parseSseBlock('data: a\r\ndata: b\r\n')).toBe('a\nb')
    expect(parseSseBlock('data: a\rdata: b')).toBe('a\nb')
  })

  it('ignores comments, event, id and retry lines', () => {
    const block = ': keep-alive\nevent: message\nid: 1\nretry: 1000\ndata: payload'
    expect(parseSseBlock(block)).toBe('payload')
  })

  it('returns null for empty, blank-only and comment-only blocks', () => {
    expect(parseSseBlock('')).toBeNull()
    expect(parseSseBlock('\n\n')).toBeNull()
    expect(parseSseBlock(': comment only')).toBeNull()
  })

  it('returns [DONE] unchanged', () => {
    expect(parseSseBlock('data: [DONE]')).toBe('[DONE]')
  })

  it('preserves JSON payloads', () => {
    const json = '{"choices":[{"delta":{"content":"hi\\nthere"}}]}'
    expect(parseSseBlock(`data: ${json}`)).toBe(json)
  })
})

describe('parseSseText', () => {
  it('parses multiple events in order', () => {
    const text = 'data: one\n\ndata: two\n\ndata: [DONE]\n\n'
    expect(parseSseText(text)).toEqual(['one', 'two', '[DONE]'])
  })

  it('handles CRLF event boundaries and comments', () => {
    const text = ': ping\r\ndata: first\r\n\r\ndata: second\r\n\r\n'
    expect(parseSseText(text)).toEqual(['first', 'second'])
  })

  it('skips blocks without data', () => {
    const text = ': ping\n\n\n\ndata: kept\n\nevent: only'
    expect(parseSseText(text)).toEqual(['kept'])
  })

  it('keeps multi-line data inside one event', () => {
    const text = 'data: {"a":\ndata: 1}\n\ndata: {"b":2}'
    expect(parseSseText(text)).toEqual(['{"a":\n1}', '{"b":2}'])
  })

  it('returns an empty array for empty text', () => {
    expect(parseSseText('')).toEqual([])
  })
})
