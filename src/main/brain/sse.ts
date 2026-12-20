function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n')
}

export function parseSseBlock(block: string): string | null {
  const lines = normalizeNewlines(block).split('\n')
  const dataLines: string[] = []
  for (const line of lines) {
    if (!line.startsWith('data:')) continue
    let value = line.slice(5)
    if (value.startsWith(' ')) value = value.slice(1)
    dataLines.push(value)
  }
  if (dataLines.length === 0) return null
  return dataLines.join('\n')
}

export function parseSseText(text: string): string[] {
  const blocks = normalizeNewlines(text).split(/\n\n+/)
  const payloads: string[] = []
  for (const block of blocks) {
    const payload = parseSseBlock(block)
    if (payload !== null) payloads.push(payload)
  }
  return payloads
}
