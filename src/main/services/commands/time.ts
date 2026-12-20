const MAX_DURATION_MS = 86_400_000
const MAX_LABEL_LENGTH = 300

const TIMER_USAGE = 'Usage: /timer <duration> <label> (e.g. /timer 10m stretch)'
const REMINDER_USAGE = 'Usage: /remind <HH:MM> <message> (e.g. /remind 18:30 call mom)'

export type TimerArgsResult =
  | { ok: true; durationMs: number; message: string }
  | { ok: false; error: string }

export type ReminderArgsResult =
  | { ok: true; dueAt: number; message: string }
  | { ok: false; error: string }

export function parseDurationMs(input: string): number | null {
  if (!/^(?:\d+[smh])+$/.test(input)) return null

  const segments = input.match(/\d+[smh]/g)
  if (!segments) return null

  let total = 0
  for (const segment of segments) {
    const value = Number(segment.slice(0, -1))
    const unit = segment.slice(-1)
    const multiplier = unit === 'h' ? 3_600_000 : unit === 'm' ? 60_000 : 1_000
    total += value * multiplier
  }

  if (!Number.isFinite(total) || total <= 0 || total > MAX_DURATION_MS) return null
  return total
}

export function formatDurationMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  const parts: string[] = []
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (seconds > 0) parts.push(`${seconds}s`)
  return parts.length > 0 ? parts.join(' ') : '0s'
}

export function parseTimerArgs(args: string): TimerArgsResult {
  const trimmed = args.trim()
  if (trimmed.length === 0) return { ok: false, error: TIMER_USAGE }

  const match = /^(\S+)(?:\s+([\s\S]*))?$/.exec(trimmed)
  if (!match || !match[1]) return { ok: false, error: TIMER_USAGE }

  const durationToken = match[1]
  if (!/^(?:\d+[smh])+$/.test(durationToken)) {
    return { ok: false, error: TIMER_USAGE }
  }

  const durationMs = parseDurationMs(durationToken)
  if (durationMs === null) return { ok: false, error: TIMER_USAGE }

  const label = (match[2] ?? '').trim()
  const message = label.length > 0 ? label : 'Timer'
  if (message.length > MAX_LABEL_LENGTH) return { ok: false, error: TIMER_USAGE }

  return { ok: true, durationMs, message }
}

export function parseReminderArgs(args: string, now: number): ReminderArgsResult {
  const match = /^(\d{2}):(\d{2})\s+(.+)$/.exec(args.trim())
  if (!match) return { ok: false, error: REMINDER_USAGE }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return { ok: false, error: REMINDER_USAGE }
  }

  const message = (match[3] ?? '').trim()
  if (message.length === 0 || message.length > MAX_LABEL_LENGTH) {
    return { ok: false, error: REMINDER_USAGE }
  }

  const today = new Date(now)
  const candidate = new Date(today)
  candidate.setHours(hours, minutes, 0, 0)

  let dueAt = candidate.getTime()
  if (dueAt <= now) {
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(hours, minutes, 0, 0)
    dueAt = tomorrow.getTime()
  }

  return { ok: true, dueAt, message }
}

export function humanizeRemaining(ms: number): string {
  const clamped = Math.max(0, ms)
  if (clamped < 60_000) {
    const seconds = Math.ceil(clamped / 1000)
    return `${seconds}s`
  }

  const totalMinutes = Math.ceil(clamped / 60_000)
  if (totalMinutes < 60) {
    return `${totalMinutes}m`
  }

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

export function formatDueTime(timestamp: number): string {
  const date = new Date(timestamp)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}
