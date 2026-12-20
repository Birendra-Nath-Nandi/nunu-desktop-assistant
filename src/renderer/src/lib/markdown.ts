export type MarkdownBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'code'; lang: string | null; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }

const HEADING = /^(#{1,3})\s+(.*)$/
const FENCE = /^```(.*)$/
const UNORDERED = /^-\s+(.*)$/
const ORDERED = /^\d+\.\s+(.*)$/

function flushParagraph(buffer: string[], blocks: MarkdownBlock[]): void {
  if (buffer.length === 0) return
  blocks.push({ type: 'paragraph', text: buffer.join('\n') })
  buffer.length = 0
}

export function parseMarkdown(text: string): MarkdownBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
  const paragraph: string[] = []

  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''

    const fence = FENCE.exec(line)
    if (fence) {
      flushParagraph(paragraph, blocks)
      const lang = (fence[1] ?? '').trim() || null
      const code: string[] = []
      index += 1
      while (index < lines.length && !/^```\s*$/.test(lines[index] ?? '')) {
        code.push(lines[index] ?? '')
        index += 1
      }
      // An unclosed fence runs to the end of the text and is still code.
      if (index < lines.length) index += 1
      blocks.push({ type: 'code', lang, text: code.join('\n') })
      continue
    }

    const heading = HEADING.exec(line)
    if (heading) {
      flushParagraph(paragraph, blocks)
      const level = heading[1]?.length === 2 ? 2 : heading[1]?.length === 3 ? 3 : 1
      blocks.push({ type: 'heading', level, text: (heading[2] ?? '').trim() })
      index += 1
      continue
    }

    if (UNORDERED.test(line)) {
      flushParagraph(paragraph, blocks)
      const items: string[] = []
      while (index < lines.length) {
        const match = UNORDERED.exec(lines[index] ?? '')
        if (!match) break
        items.push(match[1] ?? '')
        index += 1
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    if (ORDERED.test(line)) {
      flushParagraph(paragraph, blocks)
      const items: string[] = []
      while (index < lines.length) {
        const match = ORDERED.exec(lines[index] ?? '')
        if (!match) break
        items.push(match[1] ?? '')
        index += 1
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    if (line.trim().length === 0) {
      flushParagraph(paragraph, blocks)
      index += 1
      continue
    }

    paragraph.push(line)
    index += 1
  }

  flushParagraph(paragraph, blocks)
  return blocks
}
