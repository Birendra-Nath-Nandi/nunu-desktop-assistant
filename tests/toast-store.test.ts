import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useToastStore } from '../src/renderer/src/stores/toastStore'

describe('useToastStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useToastStore.getState().reset()
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    useToastStore.getState().reset()
    vi.useRealTimers()
  })

  it('pushes a toast with defaults and returns its id', () => {
    const id = useToastStore.getState().push({ title: 'Hello' })

    expect(id).toBeTruthy()
    expect(useToastStore.getState().toasts).toEqual([
      {
        id,
        title: 'Hello',
        message: undefined,
        tone: 'info',
        durationMs: 4000,
      },
    ])
  })

  it('caps the stack at four toasts and drops the oldest', () => {
    const ids = ['one', 'two', 'three', 'four', 'five'].map((title) =>
      useToastStore.getState().push({ title }),
    )

    const toasts = useToastStore.getState().toasts
    expect(toasts).toHaveLength(4)
    expect(toasts.map((toast) => toast.title)).toEqual(['two', 'three', 'four', 'five'])
    expect(toasts.find((toast) => toast.id === ids[0])).toBeUndefined()
  })

  it('auto-dismisses after the requested duration', () => {
    const id = useToastStore.getState().push({ title: 'Timed', durationMs: 1200 })

    vi.advanceTimersByTime(1199)
    expect(useToastStore.getState().toasts).toHaveLength(1)

    vi.advanceTimersByTime(1)
    expect(useToastStore.getState().toasts.find((toast) => toast.id === id)).toBeUndefined()
  })

  it('dismisses a toast manually and clears its timer', () => {
    const first = useToastStore.getState().push({ title: 'First' })
    useToastStore.getState().push({ title: 'Second' })

    useToastStore.getState().dismiss(first)
    expect(useToastStore.getState().toasts.map((toast) => toast.title)).toEqual(['Second'])

    vi.advanceTimersByTime(4000)
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('resets all toasts and pending timers', () => {
    useToastStore.getState().push({ title: 'One' })
    useToastStore.getState().push({ title: 'Two' })

    useToastStore.getState().reset()
    expect(useToastStore.getState().toasts).toEqual([])
    vi.advanceTimersByTime(5000)
    expect(useToastStore.getState().toasts).toEqual([])
  })
})
