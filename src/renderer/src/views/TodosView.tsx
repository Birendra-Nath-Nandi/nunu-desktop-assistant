import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import type { Todo } from '@shared/api'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/todos.css'

function messageOf(caught: unknown): string {
  return caught instanceof Error && caught.message ? caught.message : 'Could not update todos.'
}

function pushError(caught: unknown): void {
  useToastStore.getState().push({ title: messageOf(caught), tone: 'error' })
}

export function TodosView(): JSX.Element {
  const [todos, setTodos] = useState<Todo[]>([])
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
      const result = await window.nunu.todos.list()
      if (requestCounter.current !== requestId) return
      setTodos(result)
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
    const title = draft.trim()
    if (!title || submitting) return
    setSubmitting(true)
    try {
      await window.nunu.todos.add(title)
      setDraft('')
      await load()
    } catch (caught) {
      pushError(caught)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleToggle(todo: Todo): Promise<void> {
    try {
      await window.nunu.todos.setDone(todo.id, !todo.done)
      await load()
    } catch (caught) {
      pushError(caught)
    }
  }

  async function handleDelete(id: string): Promise<void> {
    try {
      await window.nunu.todos.remove(id)
      clearConfirm()
      await load()
    } catch (caught) {
      clearConfirm()
      pushError(caught)
    }
  }

  const openCount = todos.filter((todo) => !todo.done).length

  return (
    <section className="todos-view" aria-label="Todos">
      <header className="todos-view__header">
        <div className="todos-view__heading">
          <p className="todos-view__eyebrow">TODOS</p>
          <h1 className="todos-view__title">Todos</h1>
        </div>
        <p className="todos-view__count" aria-live="polite">
          {openCount} open · {todos.length} total
        </p>
      </header>

      <div className="todos-panel">
        <form
          className="todos-add"
          onSubmit={(event) => {
            event.preventDefault()
            void handleAdd()
          }}
        >
          <input
            type="text"
            className="todos-add__input"
            maxLength={200}
            placeholder="Add a todo…"
            aria-label="Add a todo"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            disabled={draft.trim().length === 0 || submitting}
          >
            Add todo
          </Button>
        </form>

        <div className="todos-list">
          {loading ? (
            <p className="todos-empty">Loading todos…</p>
          ) : todos.length === 0 ? (
            <p className="todos-empty">
              {'No todos yet. Add one above or type /todo <title>. Optimism looks good on you.'}
            </p>
          ) : (
            todos.map((todo) => {
              const confirming = confirmId === todo.id
              return (
                <article
                  key={todo.id}
                  className={clsx(
                    'todos-row',
                    todo.done && 'todos-row--done',
                    confirming && 'todos-row--confirming',
                  )}
                >
                  <input
                    type="checkbox"
                    className="todos-row__checkbox"
                    checked={todo.done}
                    aria-label={todo.done ? `Mark ${todo.title} not done` : `Mark ${todo.title} done`}
                    onChange={() => void handleToggle(todo)}
                  />
                  <span className="todos-row__title">{todo.title}</span>
                  <div className="todos-row__actions">
                    {confirming ? (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void handleDelete(todo.id)}
                        >
                          Confirm delete
                        </Button>
                        <Button variant="ghost" size="sm" onClick={clearConfirm}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <IconButton label="Delete todo" onClick={() => armConfirm(todo.id)}>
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
