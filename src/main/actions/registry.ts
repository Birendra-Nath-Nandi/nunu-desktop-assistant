import { z } from 'zod'
import type { ToolName, ToolRisk } from '@shared/tools'

export interface ToolDefinition {
  name: ToolName
  description: string
  risk: ToolRisk
  parameters: Record<string, unknown>
  schema: z.ZodType
  preview(args: unknown): { title: string; details: string }
}

const APP_NAMES = ['notepad', 'calculator', 'explorer', 'paint'] as const

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max - 3)}...`
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const GetSystemStatusSchema = z.object({}).strict()

const OpenAppSchema = z
  .object({
    app: z.enum(APP_NAMES),
  })
  .strict()

const OpenUrlSchema = z
  .object({
    url: z
      .string()
      .url()
      .refine(isHttpUrl, { message: 'URL must use http or https.' }),
  })
  .strict()

const WebSearchSchema = z
  .object({
    query: z.string().trim().min(1).max(200),
  })
  .strict()

const CreateNoteSchema = z
  .object({
    body: z.string().trim().min(1).max(2000),
  })
  .strict()

const CreateTodoSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
  })
  .strict()

const CreateReminderSchema = z
  .object({
    message: z.string().trim().min(1).max(300),
    inMinutes: z.number().int().min(1).max(10080),
  })
  .strict()

const RememberFactSchema = z
  .object({
    fact: z.string().trim().min(1).max(500),
  })
  .strict()

const WriteClipboardSchema = z
  .object({
    text: z.string().min(1).max(10000),
  })
  .strict()

export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: 'get_system_status',
    description: 'Read the system status: OS, CPU, memory, and uptime.',
    risk: 'read',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
    },
    schema: GetSystemStatusSchema,
    preview: () => ({
      title: 'Read system status',
      details: 'Reads OS, CPU, memory, and uptime information.',
    }),
  },
  {
    name: 'open_app',
    description: 'Open an allowlisted app: notepad, calculator, explorer, or paint.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        app: { type: 'string', enum: [...APP_NAMES] },
      },
      required: ['app'],
      additionalProperties: false,
    },
    schema: OpenAppSchema,
    preview: (args) => {
      const { app } = OpenAppSchema.parse(args)
      return {
        title: `Open app: ${app}`,
        details: `Launch the allowlisted app "${app}" on this PC.`,
      }
    },
  },
  {
    name: 'open_url',
    description: 'Open an http or https URL in the default browser.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', format: 'uri' },
      },
      required: ['url'],
      additionalProperties: false,
    },
    schema: OpenUrlSchema,
    preview: (args) => {
      const { url } = OpenUrlSchema.parse(args)
      return {
        title: 'Open URL',
        details: truncate(url, 500),
      }
    },
  },
  {
    name: 'web_search',
    description: 'Search the web with DuckDuckGo in the default browser.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 1, maxLength: 200 },
      },
      required: ['query'],
      additionalProperties: false,
    },
    schema: WebSearchSchema,
    preview: (args) => {
      const { query } = WebSearchSchema.parse(args)
      return {
        title: 'Search the web',
        details: query,
      }
    },
  },
  {
    name: 'create_note',
    description: 'Create a note in Nunu notes.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        body: { type: 'string', minLength: 1, maxLength: 2000 },
      },
      required: ['body'],
      additionalProperties: false,
    },
    schema: CreateNoteSchema,
    preview: (args) => {
      const { body } = CreateNoteSchema.parse(args)
      return {
        title: 'Create note',
        details: truncate(body, 300),
      }
    },
  },
  {
    name: 'create_todo',
    description: 'Create a todo item in Nunu todos.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', minLength: 1, maxLength: 200 },
      },
      required: ['title'],
      additionalProperties: false,
    },
    schema: CreateTodoSchema,
    preview: (args) => {
      const { title } = CreateTodoSchema.parse(args)
      return {
        title: 'Create todo',
        details: title,
      }
    },
  },
  {
    name: 'create_reminder',
    description: 'Create a reminder that fires after a number of minutes.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string', minLength: 1, maxLength: 300 },
        inMinutes: { type: 'integer', minimum: 1, maximum: 10080 },
      },
      required: ['message', 'inMinutes'],
      additionalProperties: false,
    },
    schema: CreateReminderSchema,
    preview: (args) => {
      const { message, inMinutes } = CreateReminderSchema.parse(args)
      return {
        title: 'Create reminder',
        details: `${message} — in ${inMinutes} minutes`,
      }
    },
  },
  {
    name: 'remember_fact',
    description: 'Store a fact about the user in Nunu memory.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        fact: { type: 'string', minLength: 1, maxLength: 500 },
      },
      required: ['fact'],
      additionalProperties: false,
    },
    schema: RememberFactSchema,
    preview: (args) => {
      const { fact } = RememberFactSchema.parse(args)
      return {
        title: 'Remember fact',
        details: truncate(fact, 300),
      }
    },
  },
  {
    name: 'write_clipboard',
    description: 'Write text to the clipboard.',
    risk: 'confirm',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', minLength: 1, maxLength: 10000 },
      },
      required: ['text'],
      additionalProperties: false,
    },
    schema: WriteClipboardSchema,
    preview: (args) => {
      const { text } = WriteClipboardSchema.parse(args)
      return {
        title: 'Write to clipboard',
        details: `${text.slice(0, 300)} (${text.length} characters)`,
      }
    },
  },
]

export const OPENAI_TOOLS: Array<{
  type: 'function'
  function: {
    name: ToolName
    description: string
    parameters: Record<string, unknown>
  }
}> = TOOL_DEFINITIONS.map((tool) => ({
  type: 'function',
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  },
}))

export function getTool(name: string): ToolDefinition | null {
  return TOOL_DEFINITIONS.find((tool) => tool.name === name) ?? null
}

export function validateToolArgs(
  name: string,
  args: unknown,
): { ok: true; args: unknown } | { ok: false; error: string } {
  const tool = getTool(name)
  if (!tool) return { ok: false, error: 'Unknown tool.' }
  const parsed = tool.schema.safeParse(args)
  if (!parsed.success) return { ok: false, error: 'Invalid arguments.' }
  return { ok: true, args: parsed.data }
}
