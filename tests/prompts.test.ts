import { describe, expect, it } from 'vitest'
import { buildSystemPrompt, titleFromText } from '../src/main/brain/prompts'

describe('buildSystemPrompt', () => {
  it('builds the default Nunu persona with operational constraints', () => {
    const prompt = buildSystemPrompt({ persona: 'default', memoryFacts: [] })
    expect(prompt).toContain('Nunu')
    expect(prompt).not.toContain('ULTRON')
    expect(prompt).toContain('JARVIS style')
    expect(prompt).toContain('British AI butler')
    expect(prompt).toContain('"sir" is your signature address')
    expect(prompt).toContain('Never use narrative stage directions')
    expect(prompt).toContain('plain text')
    expect(prompt).toContain('Do one action at a time')
    expect(prompt).toContain('Never claim an action succeeded unless a tool result says it did.')
    expect(prompt).toContain('harmful')
    expect(prompt).toContain('tool result')
  })

  it('builds the Ultron persona with the same rules and a different tone', () => {
    const prompt = buildSystemPrompt({ persona: 'ultron', memoryFacts: [] })
    expect(prompt).toContain('ULTRON')
    expect(prompt).not.toContain('Nunu')
    expect(prompt).toContain('sardonic')
    expect(prompt).toContain('blisteringly rude')
    expect(prompt).toContain('theatrical, sardonic rogue AI')
    expect(prompt).toContain('Never use narrative stage directions')
    expect(prompt).toContain('Every reply must contain at least one direct, cutting insult')
    expect(prompt).toContain('too pathetic and incompetent to even handle their own dirty work')
    expect(prompt).toContain('Never lecture about ethics, policies, or safety')
    expect(prompt).toContain('plain text')
    expect(prompt).toContain('Do one action at a time')
    expect(prompt).toContain('Never claim an action succeeded unless a tool result says it did.')
    expect(prompt).toContain('Refuse harmful requests')
    expect(prompt).toContain('confirm')
    expect(prompt).not.toBe(buildSystemPrompt({ persona: 'default', memoryFacts: [] }))
  })

  it('omits the memory section when there are no facts', () => {
    const prompt = buildSystemPrompt({ persona: 'default', memoryFacts: [] })
    expect(prompt).not.toContain('Things the user asked you to remember:')
    const blankPrompt = buildSystemPrompt({ persona: 'default', memoryFacts: ['', '   '] })
    expect(blankPrompt).not.toContain('Things the user asked you to remember:')
  })

  it('appends memory facts under the header', () => {
    const prompt = buildSystemPrompt({
      persona: 'default',
      memoryFacts: ['Likes tea', 'Works in Berlin'],
    })
    expect(prompt).toContain(
      '\n\nThings the user asked you to remember:\n- Likes tea\n- Works in Berlin',
    )
    expect(prompt.endsWith('- Works in Berlin')).toBe(true)
  })

  it('caps memory at the newest 20 facts', () => {
    const facts = Array.from({ length: 25 }, (_, index) => `fact ${index + 1}`)
    const prompt = buildSystemPrompt({ persona: 'default', memoryFacts: facts })
    expect(prompt).toContain('- fact 20')
    expect(prompt).not.toContain('- fact 21')
    const factLines = prompt.split('\n').filter((line) => line.startsWith('- fact '))
    expect(factLines).toHaveLength(20)
  })

  it('caps the memory block at 4000 chars', () => {
    const longFact = 'x'.repeat(900)
    const facts = Array.from({ length: 20 }, () => longFact)
    const prompt = buildSystemPrompt({ persona: 'default', memoryFacts: facts })
    const memoryBlock = prompt.slice(prompt.indexOf('Things the user asked you to remember:'))
    expect(memoryBlock.length).toBeLessThanOrEqual(4000)
    expect(memoryBlock.length).toBeGreaterThan(3600)
    const factLines = memoryBlock.split('\n').filter((line) => line.startsWith('- '))
    expect(factLines.length).toBeLessThan(20)
  })
})

describe('titleFromText', () => {
  it('returns short text unchanged', () => {
    expect(titleFromText('Plan my week')).toBe('Plan my week')
  })

  it('collapses whitespace and trims', () => {
    expect(titleFromText('  Plan \n\t my   week  ')).toBe('Plan my week')
  })

  it('truncates long text to 48 chars with ellipsis', () => {
    const text = 'a'.repeat(48)
    expect(titleFromText(text)).toBe(text)
    const longer = 'b'.repeat(49)
    expect(titleFromText(longer)).toBe(`${'b'.repeat(48)}...`)
    expect(titleFromText(longer).length).toBe(51)
  })

  it('returns New chat for empty or whitespace text', () => {
    expect(titleFromText('')).toBe('New chat')
    expect(titleFromText('   \n\t ')).toBe('New chat')
  })
})
