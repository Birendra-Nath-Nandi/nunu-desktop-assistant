import { useEffect, useRef, type JSX, type KeyboardEvent, type ReactNode } from 'react'
import { Send, Square } from 'lucide-react'
import { Button } from '../ui/Button'
import '../../styles/composer.css'

const MIN_HEIGHT = 44
const MAX_HEIGHT = 160
const MAX_CHARS = 8000

export interface ComposerProps {
  value: string
  onChange(value: string): void
  onSend(): void
  onStop(): void
  isStreaming: boolean
  disabled?: boolean
  leftSlot?: ReactNode
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled = false,
  leftSlot,
}: ComposerProps): JSX.Element {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    const next = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, textarea.scrollHeight))
    textarea.style.height = `${next}px`
  }, [value])

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Escape') {
      event.currentTarget.blur()
      return
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!isStreaming && !disabled && value.trim().length > 0) onSend()
    }
  }

  const canSend = !disabled && value.trim().length > 0

  return (
    <div className={`composer${isStreaming ? ' composer--streaming' : ''}`}>
      <textarea
        ref={textareaRef}
        className="composer__input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask Nunu or type / for commands…"
        title="Ask away. Nunu has already formed an opinion."
        aria-label="Message"
        rows={1}
        maxLength={MAX_CHARS}
      />

      <div className="composer__toolbar">
        <div className="composer__left">{leftSlot}</div>
        <span className="composer__count">
          {value.length}/{MAX_CHARS}
        </span>
        {isStreaming ? (
          <Button variant="ghost" size="sm" onClick={onStop} aria-label="Stop response">
            <Square size={14} />
            Stop
          </Button>
        ) : (
          <Button size="sm" onClick={onSend} disabled={!canSend} aria-label="Send message">
            <Send size={14} />
            Send
          </Button>
        )}
      </div>

      <p className="composer__hint">ENTER SEND · SHIFT+ENTER NEWLINE · / COMMANDS</p>
    </div>
  )
}
