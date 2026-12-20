import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '../src/renderer/src/lib/markdown'

describe('parseMarkdown', () => {
  it('parses plain paragraphs and blank-line separation', () => {
    expect(parseMarkdown('first line\nsecond line\n\nnext block')).toEqual([
      { type: 'paragraph', text: 'first line\nsecond line' },
      { type: 'paragraph', text: 'next block' },
    ])
  })

  it('parses headings levels 1 to 3', () => {
    expect(parseMarkdown('# One\n## Two\n### Three')).toEqual([
      { type: 'heading', level: 1, text: 'One' },
      { type: 'heading', level: 2, text: 'Two' },
      { type: 'heading', level: 3, text: 'Three' },
    ])
  })

  it('does not treat four hashes as a heading', () => {
    expect(parseMarkdown('#### Four')).toEqual([{ type: 'paragraph', text: '#### Four' }])
  })

  it('parses fenced code with and without a language', () => {
    expect(parseMarkdown('```ts\nconst a = 1\n```')).toEqual([
      { type: 'code', lang: 'ts', text: 'const a = 1' },
    ])
    expect(parseMarkdown('```\nplain\n```')).toEqual([
      { type: 'code', lang: null, text: 'plain' },
    ])
  })

  it('treats an unclosed fence as code to the end', () => {
    expect(parseMarkdown('```js\nlet a = 1\nlet b = 2')).toEqual([
      { type: 'code', lang: 'js', text: 'let a = 1\nlet b = 2' },
    ])
  })

  it('parses unordered and ordered lists', () => {
    expect(parseMarkdown('- a\n- b')).toEqual([{ type: 'ul', items: ['a', 'b'] }])
    expect(parseMarkdown('1. first\n2. second')).toEqual([
      { type: 'ol', items: ['first', 'second'] },
    ])
  })

  it('parses mixed blocks in order', () => {
    expect(parseMarkdown('# Title\n\ntext\n\n- one\n\n```\ncode\n```')).toEqual([
      { type: 'heading', level: 1, text: 'Title' },
      { type: 'paragraph', text: 'text' },
      { type: 'ul', items: ['one'] },
      { type: 'code', lang: null, text: 'code' },
    ])
  })

  it('preserves HTML-like text as plain text', () => {
    expect(parseMarkdown('<script>alert(1)</script>')).toEqual([
      { type: 'paragraph', text: '<script>alert(1)</script>' },
    ])
  })

  it('does not interpret inline markdown', () => {
    expect(parseMarkdown('**bold** `code` [link](x)')).toEqual([
      { type: 'paragraph', text: '**bold** `code` [link](x)' },
    ])
  })

  it('returns no blocks for empty text', () => {
    expect(parseMarkdown('')).toEqual([])
    expect(parseMarkdown('   \n\n  ')).toEqual([])
  })
})
