import { describe, expect, it } from 'vitest'
import { executeTool, type ToolDeps } from '../src/main/actions/executors'
import { formatDueTime } from '../src/main/services/commands/time'
import type { SystemStatus } from '../src/main/services/system-info'

const STATUS: SystemStatus = {
  appVersion: '0.1.0',
  platform: 'win32',
  arch: 'x64',
  cpuModel: 'Test CPU',
  cpuCount: 8,
  totalMemMb: 16000,
  freeMemMb: 8000,
  uptimeSec: 3661,
}

const STATUS_TEXT = 'Nunu v0.1.0\nOS: win32 x64'

interface FakeDeps {
  deps: ToolDeps
  calls: Record<string, unknown[]>
}

function makeDeps(overrides: Partial<ToolDeps> = {}): FakeDeps {
  const calls: Record<string, unknown[]> = {
    collectStatus: [],
    formatStatus: [],
    launchApp: [],
    openExternal: [],
    createNote: [],
    createTodo: [],
    createReminder: [],
    rememberFact: [],
    writeClipboard: [],
  }
  const deps: ToolDeps = {
    collectStatus: () => {
      calls.collectStatus.push(true)
      return STATUS
    },
    formatStatus: (status) => {
      calls.formatStatus.push(status)
      return STATUS_TEXT
    },
    launchApp: (app) => {
      calls.launchApp.push(app)
      return { ok: true }
    },
    openExternal: async (url) => {
      calls.openExternal.push(url)
    },
    createNote: (body) => {
      calls.createNote.push(body)
      return { id: 'note-12345678' }
    },
    createTodo: (title) => {
      calls.createTodo.push(title)
      return { id: 'todo-12345678', title }
    },
    createReminder: (kind, message, dueAt) => {
      calls.createReminder.push({ kind, message, dueAt })
      return { id: 'rem-12345678' }
    },
    rememberFact: (fact) => {
      calls.rememberFact.push(fact)
      return { id: 'mem-12345678' }
    },
    writeClipboard: (text) => {
      calls.writeClipboard.push(text)
    },
    now: () => 1_700_000_000_000,
    ...overrides,
  }
  return { deps, calls }
}

function modelOk(result: string): string {
  return JSON.stringify({ ok: true, result })
}

function modelError(error: string): string {
  return JSON.stringify({ ok: false, error })
}

describe('tool executors', () => {
  it('reads system status without confirmation', async () => {
    const { deps, calls } = makeDeps()
    const result = await executeTool('get_system_status', {}, deps)
    expect(result).toEqual({
      ok: true,
      summary: 'Read system status',
      modelText: modelOk(STATUS_TEXT),
    })
    expect(calls.collectStatus).toHaveLength(1)
    expect(calls.formatStatus).toEqual([STATUS])
  })

  it('opens an allowlisted app and reports launcher failures', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('open_app', { app: 'notepad' }, deps)).toEqual({
      ok: true,
      summary: 'Opened notepad.',
      modelText: modelOk('Launched notepad.'),
    })
    expect(calls.launchApp).toEqual(['notepad'])

    const failing = makeDeps({ launchApp: () => ({ ok: false, error: 'Launch failed.' }) })
    expect(await executeTool('open_app', { app: 'paint' }, failing.deps)).toEqual({
      ok: false,
      error: 'Launch failed.',
      modelText: modelError('Launch failed.'),
    })
  })

  it('opens http and https URLs and reports openExternal failures', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('open_url', { url: 'https://example.com' }, deps)).toEqual({
      ok: true,
      summary: 'Opened URL.',
      modelText: modelOk('Opened https://example.com.'),
    })
    expect(calls.openExternal).toEqual(['https://example.com'])

    const failing = makeDeps({
      openExternal: async () => {
        throw new Error('boom')
      },
    })
    expect(await executeTool('open_url', { url: 'http://example.com' }, failing.deps)).toEqual({
      ok: false,
      error: 'Could not open the URL.',
      modelText: modelError('Could not open the URL.'),
    })
  })

  it('never sends non-http URLs to openExternal', async () => {
    for (const url of ['javascript:alert(1)', 'file:///C:/Windows/win.ini', 'ftp://example.com/x']) {
      const { deps, calls } = makeDeps()
      const result = await executeTool('open_url', { url }, deps)
      expect(result.ok).toBe(false)
      expect(calls.openExternal).toEqual([])
    }
  })

  it('opens a DuckDuckGo search and reports failures', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('web_search', { query: 'nunu desktop' }, deps)).toEqual({
      ok: true,
      summary: 'Opened web search.',
      modelText: modelOk('Search opened for "nunu desktop".'),
    })
    expect(calls.openExternal).toEqual(['https://duckduckgo.com/?q=nunu%20desktop'])

    const failing = makeDeps({
      openExternal: async () => {
        throw new Error('boom')
      },
    })
    expect(await executeTool('web_search', { query: 'x' }, failing.deps)).toEqual({
      ok: false,
      error: 'Could not open the search.',
      modelText: modelError('Could not open the search.'),
    })
  })

  it('creates a note', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('create_note', { body: '  hello  ' }, deps)).toEqual({
      ok: true,
      summary: 'Created note #note-123.',
      modelText: modelOk('Created note #note-123.'),
    })
    expect(calls.createNote).toEqual(['hello'])
  })

  it('creates a todo', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('create_todo', { title: 'buy milk' }, deps)).toEqual({
      ok: true,
      summary: 'Added todo #todo-123.',
      modelText: modelOk('Todo added (#todo-123): buy milk'),
    })
    expect(calls.createTodo).toEqual(['buy milk'])
  })

  it('creates a reminder using the injected clock', async () => {
    const { deps, calls } = makeDeps()
    const now = 1_700_000_000_000
    const dueAt = now + 10 * 60_000
    expect(await executeTool('create_reminder', { message: 'stretch', inMinutes: 10 }, deps)).toEqual(
      {
        ok: true,
        summary: 'Scheduled reminder #rem-1234.',
        modelText: modelOk(`Reminder set for ${formatDueTime(dueAt)} (#rem-1234): stretch`),
      },
    )
    expect(calls.createReminder).toEqual([{ kind: 'reminder', message: 'stretch', dueAt }])
  })

  it('remembers a fact', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('remember_fact', { fact: ' likes tea ' }, deps)).toEqual({
      ok: true,
      summary: 'Stored memory #mem-1234.',
      modelText: modelOk('Remembered (#mem-1234).'),
    })
    expect(calls.rememberFact).toEqual(['likes tea'])
  })

  it('writes to the clipboard with the correct character count', async () => {
    const { deps, calls } = makeDeps()
    expect(await executeTool('write_clipboard', { text: 'hello' }, deps)).toEqual({
      ok: true,
      summary: 'Wrote 5 characters to clipboard.',
      modelText: modelOk('Copied 5 characters to clipboard.'),
    })
    expect(calls.writeClipboard).toEqual(['hello'])
  })

  it('rejects invalid or missing arguments without calling any dependency', async () => {
    const { deps, calls } = makeDeps()
    const badOpenApp = await executeTool('open_app', { app: 'cmd' }, deps)
    expect(badOpenApp).toEqual({
      ok: false,
      error: 'Invalid arguments.',
      modelText: modelError('Invalid arguments.'),
    })
    const missingArgs = await executeTool('create_note', {}, deps)
    expect(missingArgs).toEqual({
      ok: false,
      error: 'Invalid arguments.',
      modelText: modelError('Invalid arguments.'),
    })
    for (const recorded of Object.values(calls)) {
      expect(recorded).toEqual([])
    }
  })

  it('turns thrown dependency errors into the generic failure message', async () => {
    const { deps } = makeDeps({
      createNote: () => {
        throw new Error('db locked with secret text')
      },
    })
    expect(await executeTool('create_note', { body: 'note' }, deps)).toEqual({
      ok: false,
      error: 'Action failed. Please try again.',
      modelText: modelError('Action failed. Please try again.'),
    })
  })
})
