import { useEffect, useRef, useState, type JSX } from 'react'
import clsx from 'clsx'
import { History, Mic, Plus, Square, Terminal } from 'lucide-react'
import type { CommandResult } from '@shared/commands'
import { isProviderConfigured } from '@shared/settings'
import { CoreOrb } from '@renderer/components/CoreOrb'
import { IconButton } from '@renderer/components/ui/IconButton'
import type { ChatController } from '@renderer/hooks/useChatController'
import { useVoice } from '@renderer/hooks/useVoice'
import { providerChipLabel } from '@renderer/lib/provider-label'
import { useChatStore } from '@renderer/stores/chatStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { Composer } from './Composer'
import { ConversationList } from './ConversationList'
import { MessageBubble } from './MessageBubble'

const SUGGESTIONS = ['/help', '/status', '/focus 25', '/note ']
const NEAR_BOTTOM_PX = 80
const NEW_CHAT_TITLE = 'New chat'

function CommandCard({
  command,
  result,
}: {
  command: string
  result: CommandResult
}): JSX.Element {
  return (
    <article className={clsx('command-card', !result.ok && 'command-card--error')}>
      <header className="command-card__head">
        <Terminal size={13} aria-hidden="true" />
        <span className="command-card__name">{command}</span>
      </header>

      {result.ok ? (
        result.kind === 'text' ? (
          <p className="command-card__text">{result.text}</p>
        ) : (
          <div className="command-card__list">
            <p className="command-card__title">{result.title}</p>
            <ul className="command-card__items">
              {result.items.map((item, index) => (
                <li key={item.id ?? `${index}-${item.text}`} className="command-card__item">
                  <span className="command-card__item-text">{item.text}</span>
                  {item.meta ? (
                    <span className="command-card__item-meta">{item.meta}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )
      ) : (
        <p className="command-card__text command-card__text--error">{result.error}</p>
      )}
    </article>
  )
}

export function ChatPanel({ controller }: { controller: ChatController }): JSX.Element {
  const {
    send,
    stop,
    refreshConversations,
    openConversation,
    newChat,
    isStreaming,
  } = controller
  const items = useChatStore((state) => state.items)
  const draft = useChatStore((state) => state.draft)
  const conversationId = useChatStore((state) => state.conversationId)
  const conversations = useChatStore((state) => state.conversations)
  const setDraft = useChatStore((state) => state.setDraft)
  const settings = useSettingsStore((state) => state.settings)
  const [historyOpen, setHistoryOpen] = useState(false)
  const voice = useVoice()

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const nearBottomRef = useRef(true)
  const providerConfigured = isProviderConfigured(settings)
  const providerLabel = providerChipLabel(providerConfigured, settings.provider.model)

  const title =
    conversations.find((conversation) => conversation.id === conversationId)?.title ??
    NEW_CHAT_TITLE

  useEffect(() => {
    const element = scrollRef.current
    if (!element || !nearBottomRef.current) return
    element.scrollTop = element.scrollHeight
  }, [items])

  function handleScroll(): void {
    const element = scrollRef.current
    if (!element) return
    nearBottomRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX
  }

  function handleSend(): void {
    const raw = draft
    setDraft('')
    void send(raw)
  }

  function handleOpenHistory(): void {
    void refreshConversations()
    setHistoryOpen(true)
  }

  function handleNewChat(): void {
    void newChat()
  }

  function handleSelectConversation(id: string): void {
    void openConversation(id)
    setHistoryOpen(false)
  }

  function handleDrawerNewChat(): void {
    void newChat()
    setHistoryOpen(false)
  }

  return (
    <section className="chat-panel" aria-label="Chat">
      <header className="chat-panel__header">
        <h1 className="chat-panel__title" title={title}>
          {title}
        </h1>
        <div className="chat-panel__header-actions">
          <IconButton label="New chat" onClick={handleNewChat} disabled={isStreaming}>
            <Plus size={16} aria-hidden="true" />
          </IconButton>
          <IconButton label="History" onClick={handleOpenHistory} disabled={isStreaming}>
            <History size={16} aria-hidden="true" />
          </IconButton>
          <span
            className={clsx(
              'chat-panel__provider',
              providerConfigured && 'chat-panel__provider--online',
            )}
            title={providerConfigured ? settings.provider.model.trim() : undefined}
          >
            {providerLabel}
          </span>
        </div>
      </header>

      <div className="chat-panel__messages" ref={scrollRef} onScroll={handleScroll}>
        {items.length === 0 ? (
          <div className="chat-panel__empty">
            <CoreOrb state="idle" size="sm" />
            <p className="chat-panel__empty-title">NUNU is listening. No pressure.</p>
            <div className="chat-panel__suggestions">
              {SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="suggestion-chip"
                  onClick={() => setDraft(chip)}
                >
                  {chip.trim()}
                </button>
              ))}
            </div>
          </div>
        ) : (
          items.map((item) => {
            if (item.kind === 'user') {
              return <MessageBubble key={item.id} role="user" content={item.content} />
            }
            if (item.kind === 'assistant') {
              return (
                <MessageBubble
                  key={item.id}
                  role="assistant"
                  content={item.content}
                  streaming={item.streaming}
                  error={item.error}
                  toolLabel={item.toolLabel}
                  toolStatus={item.toolStatus}
                />
              )
            }
            return <CommandCard key={item.id} command={item.command} result={item.result} />
          })
        )}
      </div>

      <div className="chat-panel__composer">
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={handleSend}
          onStop={stop}
          isStreaming={isStreaming}
          leftSlot={
            <IconButton
              label={voice.recording ? 'Stop recording' : 'Push to talk'}
              className={clsx(
                'composer__mic',
                voice.recording && 'composer__mic--recording',
              )}
              disabled={voice.transcribing}
              onClick={() => {
                void voice.toggle()
              }}
            >
              {voice.recording ? (
                <Square size={14} aria-hidden="true" />
              ) : (
                <Mic size={16} aria-hidden="true" />
              )}
            </IconButton>
          }
        />
      </div>

      <ConversationList
        open={historyOpen}
        conversations={conversations}
        activeId={conversationId}
        onSelect={handleSelectConversation}
        onNew={handleDrawerNewChat}
        onClose={() => setHistoryOpen(false)}
        disabled={isStreaming}
      />

    </section>
  )
}
