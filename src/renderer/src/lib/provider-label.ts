const MODEL_MAX_CHARS = 18

export function providerChipLabel(configured: boolean, model: string): string {
  if (!configured) return 'OFFLINE'
  const trimmed = model.trim()
  const short = trimmed.length > MODEL_MAX_CHARS ? `${trimmed.slice(0, MODEL_MAX_CHARS - 1)}…` : trimmed
  return `ONLINE ${short}`
}
