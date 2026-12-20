export type ToolName =
  | 'get_system_status'
  | 'open_app'
  | 'open_url'
  | 'web_search'
  | 'create_note'
  | 'create_todo'
  | 'create_reminder'
  | 'remember_fact'
  | 'write_clipboard'

export const TOOL_NAMES: readonly ToolName[] = [
  'get_system_status',
  'open_app',
  'open_url',
  'web_search',
  'create_note',
  'create_todo',
  'create_reminder',
  'remember_fact',
  'write_clipboard',
]

export type ToolRisk = 'read' | 'confirm'
