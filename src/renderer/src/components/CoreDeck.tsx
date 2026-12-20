import { useEffect, useState, type JSX } from 'react'
import { Command, Minimize2, StickyNote, Timer } from 'lucide-react'
import type { CoreState, ThemeId } from '@shared/theme'
import { CoreOrb } from './CoreOrb'
import { IconButton } from './ui/IconButton'
import { formatClock, formatDate } from '../lib/time'
import { useToastStore } from '../stores/toastStore'
import '../styles/core-deck.css'

const STATE_LABELS: Record<CoreState, string> = {
  idle: 'Idle',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  alert: 'Alert',
}

const TIP = 'Try /help for the full command deck. Nunu will wait.'

export interface CoreDeckProps {
  coreState: CoreState
  theme: ThemeId
  providerLabel: string
  isStreaming: boolean
  onNewNote(): void
  onStartFocus(): void
  onOpenPalette(): void
}

export function CoreDeck({
  coreState,
  theme,
  providerLabel,
  isStreaming,
  onNewNote,
  onStartFocus,
  onOpenPalette,
}: CoreDeckProps): JSX.Element {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const stateLabel = isStreaming ? 'PROCESSING' : STATE_LABELS[coreState]

  async function handleCompact(): Promise<void> {
    try {
      await window.nunu.window.setCompact(true)
    } catch {
      useToastStore.getState().push({ title: 'Could not enter compact mode.', tone: 'error' })
    }
  }

  return (
    <aside className={`core-deck${theme === 'ultron' ? ' core-deck--ultron' : ''}`}>
      <div className="core-deck__orb">
        <CoreOrb state={coreState} size="lg" />
      </div>

      <div className="core-deck__state">
        <span className="core-deck__eyebrow">CORE STATE</span>
        <span className="core-deck__state-label">{stateLabel}</span>
      </div>

      {theme === 'ultron' ? (
        <p className="core-deck__ultron">PEACEKEEPING PROTOCOL: ACTIVE</p>
      ) : null}

      <div className="core-deck__clock">
        <span className="core-deck__time">{formatClock(now)}</span>
        <span className="core-deck__date">{formatDate(now)}</span>
      </div>

      <div className="core-deck__header">
        <div className="core-deck__provider">
          <span className="core-deck__dot" aria-hidden="true" />
          <span className="core-deck__provider-label">{providerLabel}</span>
        </div>
        <IconButton
          label="Compact orb mode"
          className="core-deck__compact"
          onClick={() => {
            void handleCompact()
          }}
        >
          <Minimize2 size={16} aria-hidden="true" />
        </IconButton>
      </div>

      <div className="core-deck__divider" aria-hidden="true" />

      <div className="core-deck__actions">
        <button type="button" className="core-deck__action" onClick={onNewNote}>
          <StickyNote size={16} aria-hidden="true" />
          <span>New Note</span>
        </button>
        <button type="button" className="core-deck__action" onClick={onStartFocus}>
          <Timer size={16} aria-hidden="true" />
          <span>Focus</span>
        </button>
        <button type="button" className="core-deck__action" onClick={onOpenPalette}>
          <Command size={16} aria-hidden="true" />
          <span>Palette</span>
        </button>
      </div>

      <p className="core-deck__tip">{TIP}</p>
    </aside>
  )
}
