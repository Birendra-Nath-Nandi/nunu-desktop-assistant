import { describe, expect, it } from 'vitest'
import { buildSearchUrl } from '../src/main/services/search-url'

describe('buildSearchUrl', () => {
  it('builds DuckDuckGo search URLs with trimming', () => {
    expect(buildSearchUrl('hello world')).toBe('https://duckduckgo.com/?q=hello%20world')
    expect(buildSearchUrl('  hello world  ')).toBe('https://duckduckgo.com/?q=hello%20world')
  })

  it('encodes unicode and special characters', () => {
    expect(buildSearchUrl('café & tea?')).toBe(
      'https://duckduckgo.com/?q=caf%C3%A9%20%26%20tea%3F',
    )
    expect(buildSearchUrl('日本語')).toBe(
      `https://duckduckgo.com/?q=${encodeURIComponent('日本語')}`,
    )
  })

  it('rejects blank queries', () => {
    expect(() => buildSearchUrl('')).toThrow('Search query cannot be empty')
    expect(() => buildSearchUrl('   ')).toThrow('Search query cannot be empty')
  })
})
