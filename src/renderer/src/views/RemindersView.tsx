import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import { BellRing, Timer, X } from 'lucide-react'
import type { Reminder } from '@shared/api'
import { IconButton } from '@renderer/components/ui/IconButton'
import { formatRemaining, formatTime } from '@renderer/lib/time'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/reminders.css'

export function RemindersView(): JSX.Element {
  const [items, setItems] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const requestCounter = useRef(0)

  const load = useCallback(async (): Promise<void> => {
    const requestId = requestCounter.current + 1
    requestCounter.current = requestId
    try {
      const result = await window.nunu.reminders.list()
      if (requestCounter.current !== requestId) return
      setItems(result)
    } catch {
      if (requestCounter.current !== requestId) return
      useToastStore.getState().push({ title: 'Could not load reminders.', tone: 'error' })
    } finally {
      if (requestCounter.current === requestId) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const refreshTimer = setInterval(() => {
      void load()
    }, 30_000)
    const unsubscribe = window.nunu.reminders.onFired(() => {
      void load()
    })
    return () => {
      clearInterval(refreshTimer)
      unsubscribe()
    }
  }, [load])

  useEffect(() => {
    const clockTimer = setInterval(() => {
      setNow(Date.now())
    }, 15_000)
    return () => clearInterval(clockTimer)
  }, [])

  async function handleCancel(id: string): Promise<void> {
    setBusyId(id)
    try {
      await window.nunu.reminders.cancel(id)
    } catch {
      useToastStore.getState().push({
        title: 'Reminder is no longer scheduled.',
        tone: 'error',
      })
    } finally {
      await load()
      setBusyId(null)
    }
  }

  return (
    <section className="reminders-view" aria-label="Reminders">
      <header className="reminders-view__header">
        <p className="reminders-view__eyebrow">REMINDERS</p>
        <h1 className="reminders-view__title">Reminders</h1>
        <p className="reminders-view__subtitle">
          Timers and reminders scheduled in the main process.
        </p>
      </header>

      <div className="reminders-panel">
        {loading ? (
          <p className="reminders-empty">Loading reminders…</p>
        ) : items.length === 0 ? (
          <p className="reminders-empty">
            {'Nothing scheduled. Try /timer 10m stretch or /remind 18:30 call mom.'}
          </p>
        ) : (
          <ul className="reminders-list">
            {items.map((item) => {
              const Icon = item.kind === 'timer' ? Timer : BellRing
              return (
                <li key={item.id} className="reminders-row">
                  <span className="reminders-row__icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div className="reminders-row__body">
                    <p className="reminders-row__message">{item.message}</p>
                    <p className="reminders-row__meta">
                      {formatTime(item.dueAt)} · {formatRemaining(item.dueAt - now)}
                    </p>
                  </div>
                  <IconButton
                    label="Cancel reminder"
                    onClick={() => void handleCancel(item.id)}
                    disabled={busyId === item.id}
                  >
                    <X size={16} aria-hidden="true" />
                  </IconButton>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
