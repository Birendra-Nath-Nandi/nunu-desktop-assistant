export interface ParsedCommandInput {
  name: string
  raw: string
  args: string
}

export function parseCommandInput(input: string): ParsedCommandInput | null {
  const raw = input.trim()
  if (!raw.startsWith('/')) return null

  const match = /^(\/[^\s/]\S*)(?:\s+([\s\S]*))?$/.exec(raw)
  if (!match || !match[1]) return null

  return {
    name: match[1],
    raw,
    args: (match[2] ?? '').trim(),
  }
}
