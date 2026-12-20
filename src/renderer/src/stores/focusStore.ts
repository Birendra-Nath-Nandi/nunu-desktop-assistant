import { create } from 'zustand'

export interface FocusState {
  active: boolean
  paused: boolean
  totalMs: number
  remainingMs: number
  endsAt: number | null
  start(minutes: number, now?: number): void
  pause(now?: number): void
  resume(now?: number): void
  stop(): void
  tick(now?: number): 'none' | 'completed'
}

const MIN_MINUTES = 1
const MAX_MINUTES = 120

const initialFocus = {
  active: false,
  paused: false,
  totalMs: 0,
  remainingMs: 0,
  endsAt: null,
}

export const useFocusStore = create<FocusState>()((set, get) => ({
  ...initialFocus,

  start: (minutes, now = Date.now()) => {
    if (!Number.isInteger(minutes) || minutes < MIN_MINUTES || minutes > MAX_MINUTES) return
    const totalMs = minutes * 60_000
    set({ active: true, paused: false, totalMs, remainingMs: totalMs, endsAt: now + totalMs })
  },

  pause: (now = Date.now()) => {
    const { active, paused, endsAt } = get()
    if (!active || paused || endsAt === null) return
    set({ remainingMs: Math.max(0, endsAt - now), paused: true })
  },

  resume: (now = Date.now()) => {
    const { active, paused, remainingMs } = get()
    if (!active || !paused) return
    set({ endsAt: now + remainingMs, paused: false })
  },

  stop: () => set({ ...initialFocus }),

  tick: (now = Date.now()) => {
    const { active, paused, endsAt } = get()
    if (!active || paused || endsAt === null) return 'none'

    const remaining = Math.max(0, endsAt - now)
    if (remaining === 0) {
      set({ active: false, remainingMs: 0, endsAt: null })
      return 'completed'
    }

    set({ remainingMs: remaining })
    return 'none'
  },
}))
