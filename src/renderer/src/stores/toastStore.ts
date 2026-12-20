import { create } from 'zustand'

export type ToastTone = 'info' | 'success' | 'error' | 'ultron' | 'achievement'

export interface Toast {
  id: string
  title: string
  message?: string
  tone: ToastTone
  durationMs: number
}

export interface ToastInput {
  title: string
  message?: string
  tone?: ToastTone
  durationMs?: number
}

export interface ToastState {
  toasts: Toast[]
  push(input: ToastInput): string
  dismiss(id: string): void
  reset(): void
}

const MAX_TOASTS = 4
const DEFAULT_DURATION_MS = 4000
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()

function clearToastTimer(id: string): void {
  const timer = toastTimers.get(id)
  if (timer === undefined) return
  clearTimeout(timer)
  toastTimers.delete(id)
}

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (input) => {
    const id = crypto.randomUUID()
    const toast: Toast = {
      id,
      title: input.title,
      message: input.message,
      tone: input.tone ?? 'info',
      durationMs: input.durationMs ?? DEFAULT_DURATION_MS,
    }

    set((state) => {
      const next = [...state.toasts, toast]
      const dropped = next.slice(0, Math.max(0, next.length - MAX_TOASTS))
      dropped.forEach((item) => clearToastTimer(item.id))
      return { toasts: next.slice(-MAX_TOASTS) }
    })

    const timer = setTimeout(() => {
      toastTimers.delete(id)
      get().dismiss(id)
    }, toast.durationMs)
    toastTimers.set(id, timer)

    return id
  },
  dismiss: (id) => {
    clearToastTimer(id)
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },
  reset: () => {
    for (const id of Array.from(toastTimers.keys())) clearToastTimer(id)
    set({ toasts: [] })
  },
}))
