import { useEffect, useRef, type JSX } from 'react'
import clsx from 'clsx'
import { Plus, X } from 'lucide-react'
import type { Conversation } from '@shared/chat'
import { IconButton } from '@renderer/components/ui/IconButton'
import { formatClock, formatDate } from '@renderer/lib/time'
import '@renderer/styles/history.css'

export interface ConversationListProps {
  open: boolean
  conversations: Conversation[]
  activeId: string | null
  onSelect(id: string): void
  onNew(): void
  onClose(): void
  disabled?: boolean
}

export function ConversationList({
  open,
  conversations,
  activeId,
  onSelect,
  onNew,
  onClose,
  disabled = false,
}: ConversationListProps): JSX.Element | null {
  const drawerRef = useRef<HTMLElement | null>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return

    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    drawerRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      const opener = openerRef.current
      if (opener && document.contains(opener)) opener.focus()
      openerRef.current = null
    }
  }, [open])

  if (!open) return null

  return (
    <div className="history-root">
      <div className="history-backdrop" aria-hidden="true" onClick={onClose} />
      <aside
        ref={drawerRef}
        className="history-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Conversation history"
        tabIndex={-1}
      >
        <header className="history-drawer__header">
          <h2 className="history-drawer__title">TRANSMISSION LOG</h2>
          <IconButton label="Close history" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </IconButton>
        </header>

        <div className="history-drawer__actions">
          <button
            type="button"
            className="history-new-btn"
            onClick={onNew}
            disabled={disabled}
          >
            <Plus size={14} aria-hidden="true" />
            New Chat
          </button>
        </div>

        <div className="history-drawer__list">
          {conversations.length === 0 ? (
            <p className="history-drawer__empty">No conversations yet. Send a message and let the second-guessing begin.</p>
          ) : (
            <ul className="history-list">
              {conversations.map((conversation) => {
                const active = conversation.id === activeId
                const date = new Date(conversation.updatedAt)
                return (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      className={clsx('history-row', active && 'history-row--active')}
                      aria-current={active ? 'true' : undefined}
                      disabled={disabled}
                      onClick={() => onSelect(conversation.id)}
                    >
                      <span className="history-row__title">{conversation.title}</span>
                      <span className="history-row__meta">
                        {formatDate(date)} · {formatClock(date).slice(0, 5)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}
