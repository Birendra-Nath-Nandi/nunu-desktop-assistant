export function buildSearchUrl(query: string): string {
  const trimmed = query.trim()
  if (trimmed.length === 0) throw new Error('Search query cannot be empty')
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`
}
