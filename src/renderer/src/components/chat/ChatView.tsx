import type { JSX } from 'react'
import { isProviderConfigured } from '@shared/settings'
import { CoreDeck } from '@renderer/components/CoreDeck'
import { ChatPanel } from '@renderer/components/chat/ChatPanel'
import type { ChatController } from '@renderer/hooks/useChatController'
import { providerChipLabel } from '@renderer/lib/provider-label'
import { useChatStore } from '@renderer/stores/chatStore'
import { useFocusStore } from '@renderer/stores/focusStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useUiStore } from '@renderer/stores/uiStore'
import '@renderer/styles/chat.css'

export function ChatView({ controller }: { controller: ChatController }): JSX.Element {
  const isStreaming = useChatStore((state) => state.isStreaming)
  const settings = useSettingsStore((state) => state.settings)
  const setActiveView = useUiStore((state) => state.setActiveView)
  const openPalette = useUiStore((state) => state.openPalette)
  const startFocus = useFocusStore((state) => state.start)
  const providerLabel = providerChipLabel(
    isProviderConfigured(settings),
    settings.provider.model,
  )

  return (
    <div className="chat-layout">
      <ChatPanel controller={controller} />
      <CoreDeck
        coreState={isStreaming ? 'thinking' : 'idle'}
        theme={settings.theme}
        providerLabel={providerLabel}
        isStreaming={isStreaming}
        onNewNote={() => setActiveView('notes')}
        onStartFocus={() => startFocus(25)}
        onOpenPalette={openPalette}
      />
    </div>
  )
}
