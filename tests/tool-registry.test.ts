import { describe, expect, it } from 'vitest'
import { TOOL_NAMES } from '../src/shared/tools'
import {
  OPENAI_TOOLS,
  TOOL_DEFINITIONS,
  getTool,
  validateToolArgs,
} from '../src/main/actions/registry'

function tool(name: string) {
  const found = getTool(name)
  if (!found) throw new Error(`Missing tool: ${name}`)
  return found
}

describe('tool registry', () => {
  it('defines exactly the nine tools in TOOL_NAMES order with unique names', () => {
    expect(TOOL_DEFINITIONS).toHaveLength(9)
    expect(TOOL_DEFINITIONS.map((item) => item.name)).toEqual([...TOOL_NAMES])
    expect(new Set(TOOL_DEFINITIONS.map((item) => item.name)).size).toBe(9)
  })

  it('marks only get_system_status as read risk', () => {
    for (const item of TOOL_DEFINITIONS) {
      if (item.name === 'get_system_status') {
        expect(item.risk).toBe('read')
      } else {
        expect(item.risk).toBe('confirm')
      }
    }
  })

  it('builds OPENAI_TOOLS function entries from every definition', () => {
    expect(OPENAI_TOOLS).toHaveLength(9)
    for (const entry of OPENAI_TOOLS) {
      expect(entry.type).toBe('function')
      expect(TOOL_NAMES).toContain(entry.function.name)
      expect(entry.function.description.length).toBeGreaterThan(0)
      expect(entry.function.parameters).toBeTypeOf('object')
    }
  })

  it('gives every JSON schema an object type and no extra properties', () => {
    for (const item of TOOL_DEFINITIONS) {
      expect(item.parameters.type).toBe('object')
      expect(item.parameters.additionalProperties).toBe(false)
    }
  })

  it('looks up known tools and returns null for unknown names', () => {
    expect(getTool('create_note')?.name).toBe('create_note')
    expect(getTool('nope')).toBeNull()
  })

  it('validates arguments strictly per tool', () => {
    expect(validateToolArgs('get_system_status', {})).toEqual({ ok: true, args: {} })
    expect(validateToolArgs('get_system_status', { extra: 1 })).toEqual({
      ok: false,
      error: 'Invalid arguments.',
    })

    expect(validateToolArgs('open_app', { app: 'notepad' }).ok).toBe(true)
    expect(validateToolArgs('open_app', { app: 'cmd' })).toEqual({
      ok: false,
      error: 'Invalid arguments.',
    })
    expect(validateToolArgs('open_app', { app: 'notepad', extra: true }).ok).toBe(false)

    expect(validateToolArgs('open_url', { url: 'https://example.com' })).toEqual({
      ok: true,
      args: { url: 'https://example.com' },
    })
    expect(validateToolArgs('open_url', { url: 'http://example.com' }).ok).toBe(true)
    expect(validateToolArgs('open_url', { url: 'javascript:alert(1)' }).ok).toBe(false)
    expect(validateToolArgs('open_url', { url: 'file:///C:/Windows/win.ini' }).ok).toBe(false)
    expect(validateToolArgs('open_url', { url: 'ftp://example.com/file' }).ok).toBe(false)
    expect(validateToolArgs('open_url', { url: 'not a url' }).ok).toBe(false)

    expect(validateToolArgs('web_search', { query: '  weather  ' })).toEqual({
      ok: true,
      args: { query: 'weather' },
    })
    expect(validateToolArgs('web_search', { query: 'x'.repeat(201) }).ok).toBe(false)
    expect(validateToolArgs('web_search', { query: '   ' }).ok).toBe(false)
    expect(validateToolArgs('web_search', { query: 'hi', extra: 1 }).ok).toBe(false)

    expect(validateToolArgs('create_note', { body: '  hello  ' })).toEqual({
      ok: true,
      args: { body: 'hello' },
    })
    expect(validateToolArgs('create_note', { body: 'x'.repeat(2001) }).ok).toBe(false)
    expect(validateToolArgs('create_note', { body: 'ok', extra: 1 }).ok).toBe(false)

    expect(validateToolArgs('create_todo', { title: '  buy milk ' })).toEqual({
      ok: true,
      args: { title: 'buy milk' },
    })
    expect(validateToolArgs('create_todo', { title: '' }).ok).toBe(false)

    expect(validateToolArgs('create_reminder', { message: 'stretch', inMinutes: 10080 }).ok).toBe(
      true,
    )
    expect(validateToolArgs('create_reminder', { message: 'stretch', inMinutes: 0 }).ok).toBe(false)
    expect(validateToolArgs('create_reminder', { message: 'stretch', inMinutes: 10081 }).ok).toBe(
      false,
    )
    expect(validateToolArgs('create_reminder', { message: 'stretch', inMinutes: 1.5 }).ok).toBe(
      false,
    )
    expect(
      validateToolArgs('create_reminder', { message: 'stretch', inMinutes: 5, extra: 1 }).ok,
    ).toBe(false)

    expect(validateToolArgs('remember_fact', { fact: '  likes tea ' })).toEqual({
      ok: true,
      args: { fact: 'likes tea' },
    })
    expect(validateToolArgs('remember_fact', { fact: 'x'.repeat(501) }).ok).toBe(false)

    expect(validateToolArgs('write_clipboard', { text: 'hello' }).ok).toBe(true)
    expect(validateToolArgs('write_clipboard', { text: '' }).ok).toBe(false)
    expect(validateToolArgs('write_clipboard', { text: 'x'.repeat(10001) }).ok).toBe(false)

    expect(validateToolArgs('unknown_tool', {})).toEqual({ ok: false, error: 'Unknown tool.' })
  })

  it('builds the exact preview title and details for every tool', () => {
    expect(tool('get_system_status').preview({})).toEqual({
      title: 'Read system status',
      details: 'Reads OS, CPU, memory, and uptime information.',
    })
    expect(tool('open_app').preview({ app: 'notepad' })).toEqual({
      title: 'Open app: notepad',
      details: 'Launch the allowlisted app "notepad" on this PC.',
    })
    expect(tool('open_url').preview({ url: 'https://example.com/a' })).toEqual({
      title: 'Open URL',
      details: 'https://example.com/a',
    })
    expect(tool('web_search').preview({ query: 'nunu' })).toEqual({
      title: 'Search the web',
      details: 'nunu',
    })
    expect(tool('create_note').preview({ body: 'short note' })).toEqual({
      title: 'Create note',
      details: 'short note',
    })
    expect(tool('create_todo').preview({ title: 'buy milk' })).toEqual({
      title: 'Create todo',
      details: 'buy milk',
    })
    expect(tool('create_reminder').preview({ message: 'stretch', inMinutes: 10 })).toEqual({
      title: 'Create reminder',
      details: 'stretch — in 10 minutes',
    })
    expect(tool('remember_fact').preview({ fact: 'likes tea' })).toEqual({
      title: 'Remember fact',
      details: 'likes tea',
    })
    expect(tool('write_clipboard').preview({ text: 'hello' })).toEqual({
      title: 'Write to clipboard',
      details: 'hello (5 characters)',
    })
  })

  it('truncates long previews with an ellipsis', () => {
    const longBody = 'a'.repeat(400)
    const note = tool('create_note').preview({ body: longBody })
    expect(note.details).toHaveLength(300)
    expect(note.details.endsWith('...')).toBe(true)

    const longFact = tool('remember_fact').preview({ fact: 'b'.repeat(400) })
    expect(longFact.details).toHaveLength(300)
    expect(longFact.details.endsWith('...')).toBe(true)

    const longUrl = `https://example.com/${'c'.repeat(600)}`
    const url = tool('open_url').preview({ url: longUrl })
    expect(url.details).toHaveLength(500)
    expect(url.details.endsWith('...')).toBe(true)

    const longText = 'd'.repeat(350)
    const clip = tool('write_clipboard').preview({ text: longText })
    expect(clip.details).toBe(`${'d'.repeat(300)} (350 characters)`)
  })
})
