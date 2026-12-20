export function createCoreClickTracker(
  windowMs = 3000,
  needed = 5,
): { click(now: number): boolean } {
  let timestamps: number[] = []

  function click(now: number): boolean {
    timestamps.push(now)
    timestamps = timestamps.filter((timestamp) => now - timestamp <= windowMs)
    if (timestamps.length >= needed) {
      timestamps = []
      return true
    }
    return false
  }

  return { click }
}

const KONAMI_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
] as const

export function createKonamiTracker(): { press(key: string): boolean; reset(): void } {
  let index = 0

  function press(key: string): boolean {
    const normalized = key.length === 1 ? key.toLowerCase() : key
    if (normalized === KONAMI_SEQUENCE[index]) {
      index += 1
      if (index === KONAMI_SEQUENCE.length) {
        index = 0
        return true
      }
      return false
    }
    index = normalized === KONAMI_SEQUENCE[0] ? 1 : 0
    return false
  }

  function reset(): void {
    index = 0
  }

  return { press, reset }
}
