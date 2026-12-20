import type { ToolName } from '@shared/tools'
import { getTool, validateToolArgs } from './registry'
import { formatDueTime } from '../services/commands/time'
import type { SystemStatus } from '../services/system-info'

export interface ToolDeps {
  collectStatus(): SystemStatus
  formatStatus(status: SystemStatus): string
  launchApp(app: string): { ok: true } | { ok: false; error: string }
  openExternal(url: string): Promise<void>
  createNote(body: string): { id: string }
  createTodo(title: string): { id: string; title: string }
  createReminder(kind: 'reminder', message: string, dueAt: number): { id: string }
  rememberFact(fact: string): { id: string }
  writeClipboard(text: string): void
  now?: () => number
}

export type ToolResult =
  | { ok: true; summary: string; modelText: string }
  | { ok: false; error: string; modelText: string }

function okResult(summary: string, result: string): ToolResult {
  return { ok: true, summary, modelText: JSON.stringify({ ok: true, result }) }
}

function errorResult(error: string): ToolResult {
  return { ok: false, error, modelText: JSON.stringify({ ok: false, error }) }
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

interface OpenAppArgs {
  app: string
}
interface OpenUrlArgs {
  url: string
}
interface WebSearchArgs {
  query: string
}
interface CreateNoteArgs {
  body: string
}
interface CreateTodoArgs {
  title: string
}
interface CreateReminderArgs {
  message: string
  inMinutes: number
}
interface RememberFactArgs {
  fact: string
}
interface WriteClipboardArgs {
  text: string
}

export async function executeTool(
  name: ToolName,
  args: unknown,
  deps: ToolDeps,
): Promise<ToolResult> {
  const validation = validateToolArgs(name, args)
  if (!validation.ok) return errorResult(validation.error)
  if (!getTool(name)) return errorResult('Unknown tool.')

  try {
    switch (name) {
      case 'get_system_status': {
        const text = deps.formatStatus(deps.collectStatus())
        return okResult('Read system status', text)
      }
      case 'open_app': {
        const { app } = validation.args as OpenAppArgs
        const launched = deps.launchApp(app)
        if (!launched.ok) return errorResult(launched.error)
        return okResult(`Opened ${app}.`, `Launched ${app}.`)
      }
      case 'open_url': {
        const { url } = validation.args as OpenUrlArgs
        if (!isHttpUrl(url)) return errorResult('Only http and https URLs are allowed.')
        try {
          await deps.openExternal(url)
        } catch {
          return errorResult('Could not open the URL.')
        }
        return okResult('Opened URL.', `Opened ${url}.`)
      }
      case 'web_search': {
        const { query } = validation.args as WebSearchArgs
        const url = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`
        try {
          await deps.openExternal(url)
        } catch {
          return errorResult('Could not open the search.')
        }
        return okResult('Opened web search.', `Search opened for "${query}".`)
      }
      case 'create_note': {
        const { body } = validation.args as CreateNoteArgs
        const note = deps.createNote(body)
        const id = note.id.slice(0, 8)
        return okResult(`Created note #${id}.`, `Created note #${id}.`)
      }
      case 'create_todo': {
        const { title } = validation.args as CreateTodoArgs
        const todo = deps.createTodo(title)
        const id = todo.id.slice(0, 8)
        return okResult(`Added todo #${id}.`, `Todo added (#${id}): ${todo.title}`)
      }
      case 'create_reminder': {
        const { message, inMinutes } = validation.args as CreateReminderArgs
        const dueAt = (deps.now ?? Date.now)() + inMinutes * 60_000
        const reminder = deps.createReminder('reminder', message, dueAt)
        const id = reminder.id.slice(0, 8)
        return okResult(
          `Scheduled reminder #${id}.`,
          `Reminder set for ${formatDueTime(dueAt)} (#${id}): ${message}`,
        )
      }
      case 'remember_fact': {
        const { fact } = validation.args as RememberFactArgs
        const memory = deps.rememberFact(fact)
        const id = memory.id.slice(0, 8)
        return okResult(`Stored memory #${id}.`, `Remembered (#${id}).`)
      }
      case 'write_clipboard': {
        const { text } = validation.args as WriteClipboardArgs
        deps.writeClipboard(text)
        return okResult(
          `Wrote ${text.length} characters to clipboard.`,
          `Copied ${text.length} characters to clipboard.`,
        )
      }
    }
  } catch {
    return errorResult('Action failed. Please try again.')
  }
}
