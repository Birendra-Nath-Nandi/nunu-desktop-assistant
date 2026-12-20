import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import type { Note } from '@shared/api'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { formatDate } from '@renderer/lib/time'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/notes.css'

function messageOf(caught: unknown, fallback: string): string {
  return caught instanceof Error && caught.message ? caught.message : fallback
}

export function NotesView(): JSX.Element {
  const [notes, setNotes] = useState<Note[]>([])
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const requestCounter = useRef(0)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async (queryText: string): Promise<void> => {
    const requestId = requestCounter.current + 1
    requestCounter.current = requestId
    setLoading(true)
    setError(null)
    try {
      const result = await window.nunu.notes.list(queryText.trim() || undefined)
      if (requestCounter.current !== requestId) return
      setNotes(result)
    } catch (caught) {
      if (requestCounter.current !== requestId) return
      setError(messageOf(caught, 'Could not load notes.'))
      useToastStore.getState().push({ title: 'Could not load notes.', tone: 'error' })
    } finally {
      if (requestCounter.current === requestId) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(query)
    }, 200)
    return () => clearTimeout(timer)
  }, [query, load])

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

  async function handleSave(): Promise<void> {
    const trimmed = draft.trim()
    if (!trimmed || saving) return
    setSaving(true)
    setError(null)
    try {
      await window.nunu.notes.create(trimmed)
      setDraft('')
      await load(query)
    } catch (caught) {
      useToastStore.getState().push({
        title: messageOf(caught, 'Could not save note.'),
        tone: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string): Promise<void> {
    try {
      await window.nunu.notes.remove(id)
      clearConfirm()
      await load(query)
    } catch (caught) {
      clearConfirm()
      useToastStore.getState().push({
        title: messageOf(caught, 'Could not delete note.'),
        tone: 'error',
      })
    }
  }

  const trimmedQuery = query.trim()

  return (
    <section className="notes-view" aria-label="Notes">
      <header className="notes-view__header">
        <div className="notes-view__heading">
          <p className="notes-view__eyebrow">NOTES</p>
          <h1 className="notes-view__title">Notes</h1>
        </div>
        <p className="notes-view__count" aria-live="polite">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </p>
      </header>

      <div className="notes-panel">
        <div className="notes-composer">
          <label className="notes-composer__label" htmlFor="notes-draft">
            Write a note
          </label>
          <textarea
            id="notes-draft"
            className="notes-composer__textarea"
            maxLength={2000}
            placeholder="Write a note…"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="notes-composer__footer">
            <span className="notes-composer__count">{draft.length}/2000</span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSave()}
              disabled={draft.trim().length === 0 || saving}
            >
              Save note
            </Button>
          </div>
        </div>

        <input
          type="search"
          className="notes-search"
          placeholder="Search notes…"
          aria-label="Search notes"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        {error ? (
          <p className="notes-view__error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="notes-list">
          {loading ? (
            <p className="notes-empty">Loading notes…</p>
          ) : notes.length === 0 ? (
            <p className="notes-empty">
              {trimmedQuery
                ? `No notes match "${trimmedQuery}".`
                : 'No notes yet. Create one above or type /note <text>. Future-you is waiting.'}
            </p>
          ) : (
            notes.map((note) => {
              const confirming = confirmId === note.id
              return (
                <article
                  key={note.id}
                  className={clsx('notes-row', confirming && 'notes-row--confirming')}
                >
                  <div className="notes-row__body">
                    <p className="notes-row__text">{note.body}</p>
                    <p className="notes-row__date">{formatDate(new Date(note.createdAt))}</p>
                  </div>
                  <div className="notes-row__actions">
                    {confirming ? (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void handleDelete(note.id)}
                        >
                          Confirm delete
                        </Button>
                        <Button variant="ghost" size="sm" onClick={clearConfirm}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <IconButton label="Delete note" onClick={() => armConfirm(note.id)}>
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
