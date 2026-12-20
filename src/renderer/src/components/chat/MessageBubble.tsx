import { useEffect, useRef, useState, type JSX } from 'react'
import { AlertTriangle, Check, Copy } from 'lucide-react'
import type { ToolStatus } from '@shared/chat'
import { MarkdownLite } from './MarkdownLite'
import { formatClock } from '../../lib/time'
import '../../styles/messages.css'

const COPY_RESET_MS = 1500

export interface MessageBubbleProps {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
  error?: boolean
  toolLabel?: string
  toolStatus?: ToolStatus
  timestamp?: number
}

function toolTone(status?: ToolStatus): string {
  if (status === 'done') return 'success'
  if (status === 'error' || status === 'denied' || status === 'timeout') return 'danger'
  return 'accent'
}

export function MessageBubble({
  role,
  content,
  streaming = false,
  error = false,
  toolLabel,
  toolStatus,
  timestamp,
}: MessageBubbleProps): JSX.Element {
  const isAssistant = role === 'assistant'
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  async function handleCopy(): Promise<void> {
    await window.nunu.system.copyText(content)
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), COPY_RESET_MS)
  }

  return (
    <article
      className={`message-bubble message-bubble--${isAssistant ? 'assistant' : 'user'}${
        error ? ' message-bubble--error' : ''
      }`}
    >
      <header className="message-bubble__head">
        <span className="message-bubble__role">{isAssistant ? 'NUNU' : 'YOU'}</span>
        {timestamp !== undefined ? (
          <time className="message-bubble__time">{formatClock(new Date(timestamp))}</time>
        ) : null}
      </header>

      {toolLabel ? (
        <span className={`message-bubble__tool message-bubble__tool--${toolTone(toolStatus)}`}>
          {toolLabel} · {toolStatus ?? 'proposed'}
        </span>
      ) : null}

      <div className="message-bubble__content">
        {isAssistant ? (
          <>
            <MarkdownLite text={content} />
            {streaming ? <span className="message-bubble__cursor" aria-hidden="true">▍</span> : null}
          </>
        ) : (
          <p className="message-bubble__text">{content}</p>
        )}
      </div>

      {error ? (
        <div className="message-bubble__error">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>Something went wrong.</span>
        </div>
      ) : null}

      {isAssistant && !streaming && content.trim().length > 0 ? (
        <button
          type="button"
          className="message-bubble__copy"
          onClick={() => void handleCopy()}
          aria-label="Copy message"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      ) : null}
    </article>
  )
}
