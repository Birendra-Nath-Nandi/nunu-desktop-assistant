import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import type { MemoryFact } from '@shared/api'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { formatDate } from '@renderer/lib/time'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/memory.css'

const MAX_FACTS = 100

function messageOf(caught: unknown): string {
  return caught instanceof Error && caught.message ? caught.message : 'Could not update memory.'
}

function pushError(caught: unknown): void {
  useToastStore.getState().push({ title: messageOf(caught), tone: 'error' })
}

export function MemoryView(): JSX.Element {
  const [facts, setFacts] = useState<MemoryFact[]>([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const requestCounter = useRef(0)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async (): Promise<void> => {
    const requestId = requestCounter.current + 1
    requestCounter.current = requestId
    try {
      const result = await window.nunu.memories.list()
      if (requestCounter.current !== requestId) return
      setFacts(result)
    } catch (caught) {
      if (requestCounter.current !== requestId) return
      pushError(caught)
    } finally {
      if (requestCounter.current === requestId) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    return () => {
      if (confirmTimer.current !== null) {
        clearTimeout(confirmTimer.current)
        confirmTimer.current = null
      }
    }
  }, [])

  function clearConfirm(): void {
    if (confirmTimer.current !== null) {
      clearTimeout(confirmTimer.current)
      confirmTimer.current = null
    }
    setConfirmId(null)
  }

  function armConfirm(id: string): void {
    if (confirmTimer.current !== null) clearTimeout(confirmTimer.current)
    setConfirmId(id)
    confirmTimer.current = setTimeout(() => {
      setConfirmId((current) => (current === id ? null : current))
      confirmTimer.current = null
    }, 3000)
  }

  async function handleAdd(): Promise<void> {
    const fact = draft.trim()
    if (!fact || submitting || facts.length >= MAX_FACTS) return
    setSubmitting(true)
    try {
      await window.nunu.memories.add(fact)
      setDraft('')
      await load()
    } catch (caught) {
      pushError(caught)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string): Promise<void> {
    try {
      await window.nunu.memories.remove(id)
      clearConfirm()
      await load()
    } catch (caught) {
      clearConfirm()
      pushError(caught)
    }
  }

  return (
    <section className="memory-view" aria-label="Memory">
      <header className="memory-view__header">
        <div className="memory-view__heading">
          <p className="memory-view__eyebrow">MEMORY</p>
          <h1 className="memory-view__title">Memory</h1>
        </div>
        <p className="memory-view__count" aria-live="polite">
          {facts.length} / {MAX_FACTS} facts
        </p>
      </header>
      <p className="memory-view__note">
        Facts are sent to your AI provider as context (newest 20, up to 4000 characters).
      </p>

      <div className="memory-panel">
        <form
          className="memory-add"
          onSubmit={(event) => {
            event.preventDefault()
            void handleAdd()
          }}
        >
          <input
            type="text"
            className="memory-add__input"
            maxLength={500}
            placeholder="Add a fact for Nunu to remember…"
            aria-label="Add a fact for Nunu to remember"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            disabled={draft.trim().length === 0 || submitting || facts.length >= MAX_FACTS}
          >
            Add fact
          </Button>
        </form>

        <div className="memory-list">
          {loading ? (
            <p className="memory-empty">Loading memory…</p>
          ) : facts.length === 0 ? (
            <p className="memory-empty">
              {
                'Nothing stored yet. Add a fact above or type /remember <fact>. Nunu will act surprised.'
              }
            </p>
          ) : (
            facts.map((fact) => {
              const confirming = confirmId === fact.id
              return (
                <article
                  key={fact.id}
                  className={clsx('memory-row', confirming && 'memory-row--confirming')}
                >
                  <div className="memory-row__body">
                    <p className="memory-row__text">{fact.fact}</p>
                    <p className="memory-row__date">{formatDate(new Date(fact.createdAt))}</p>
                  </div>
                  <div className="memory-row__actions">
                    {confirming ? (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void handleDelete(fact.id)}
                        >
                          Confirm forget
                        </Button>
                        <Button variant="ghost" size="sm" onClick={clearConfirm}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <IconButton label="Forget fact" onClick={() => armConfirm(fact.id)}>
                        <Trash2 size={16} aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>
                </article>
              )
            })
          )}
        </div>
      </div>
    </section>
  )
}
