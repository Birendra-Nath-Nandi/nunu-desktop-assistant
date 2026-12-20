import { useEffect, useState, type JSX } from 'react'
import type { CoreState } from '@shared/theme'
import { AppShell } from './components/AppShell'
import { BootSequence } from './components/BootSequence'
import { CommandPalette } from './components/CommandPalette'
import { CompactOrb } from './components/CompactOrb'
import { Toaster } from './components/Toaster'
import { ActionConfirmDialog } from './components/chat/ActionConfirmDialog'
import { ChatView } from './components/chat/ChatView'
import { FocusOverlay } from './components/FocusOverlay'
import { OnboardingModal } from './components/onboarding/OnboardingModal'
import { ShortcutsOverlay } from './components/ShortcutsOverlay'
import { StandbyScreen } from './components/StandbyScreen'
import { MemoryView } from './views/MemoryView'
import { NotesView } from './views/NotesView'
import { RemindersView } from './views/RemindersView'
import { SettingsView } from './views/SettingsView'
import { TodosView } from './views/TodosView'
import { VaultView } from './views/VaultView'
import { useAppEvents } from './hooks/useAppEvents'
import { useAppShortcuts } from './hooks/useAppShortcuts'
import { useChatController } from './hooks/useChatController'
import { useIdleStandby } from './hooks/useIdleStandby'
import { useSecretUnlocks } from './hooks/useSecretUnlocks'
import { useTheme } from './hooks/useTheme'
import { configureSfx } from './lib/sfx'
import { canShowStandby } from './lib/standby'
import { useActionStore } from './stores/actionStore'
import { useChatStore } from './stores/chatStore'
import { useFocusStore } from './stores/focusStore'
import { useSettingsStore } from './stores/settingsStore'
import { useUiStore } from './stores/uiStore'

export function App(): JSX.Element {
  const [booted, setBooted] = useState(false)
  const activeView = useUiStore((state) => state.activeView)
  const paletteOpen = useUiStore((state) => state.paletteOpen)
  const shortcutsOpen = useUiStore((state) => state.shortcutsOpen)
  const compact = useUiStore((state) => state.compact)
  const isStreaming = useChatStore((state) => state.isStreaming)
  const coreState: CoreState = isStreaming ? 'thinking' : 'idle'
  const focusActive = useFocusStore((state) => state.active)
  const proposal = useActionStore((state) => state.proposal)
  const soundEnabled = useSettingsStore((state) => state.settings.sound.enabled)
  const soundVolume = useSettingsStore((state) => state.settings.sound.volume)
  const settingsLoaded = useSettingsStore((state) => state.loaded)
  const onboardingComplete = useSettingsStore((state) => state.settings.onboardingComplete)
  const allowed = canShowStandby({
    visible: !document.hidden,
    streaming: isStreaming,
    overlayOpen: paletteOpen || shortcutsOpen || focusActive || proposal !== null || !booted,
    onboardingOpen: settingsLoaded && !onboardingComplete,
    compact,
  })

  useTheme()
  useAppShortcuts()
  useSecretUnlocks()
  useAppEvents()
  const chat = useChatController()
  const { standby, dismiss } = useIdleStandby(allowed)

  useEffect(() => {
    void useSettingsStore
      .getState()
      .load()
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    configureSfx({ enabled: soundEnabled, volume: soundVolume })
  }, [soundEnabled, soundVolume])

  useEffect(() => {
    return window.nunu.window.onCompactChange((nextCompact) => {
      useUiStore.getState().setCompact(nextCompact)
    })
  }, [])

  useEffect(() => {
    document.documentElement.dataset.compact = String(compact)
  }, [compact])

  if (compact) {
    return (
      <div className="app-root" data-compact="true">
        <CompactOrb />
        <Toaster />
      </div>
    )
  }

  return (
    <>
      <AppShell coreState={coreState}>
        {activeView === 'chat' ? (
          <ChatView controller={chat} />
        ) : activeView === 'notes' ? (
          <NotesView />
        ) : activeView === 'todos' ? (
          <TodosView />
        ) : activeView === 'reminders' ? (
          <RemindersView />
        ) : activeView === 'memory' ? (
          <MemoryView />
        ) : activeView === 'vault' ? (
          <VaultView />
        ) : (
          <SettingsView />
        )}
      </AppShell>
      <FocusOverlay />
      {standby && <StandbyScreen onDismiss={dismiss} />}
      <Toaster />
      <CommandPalette
        onNewChat={() => useChatStore.getState().resetChat()}
        onFocus={() => useFocusStore.getState().start(25)}
      />
      <ShortcutsOverlay />
      <OnboardingModal />
      <ActionConfirmDialog
        onRespond={(approved) => {
          void chat.respondToAction(approved)
        }}
      />
      {booted ? null : <BootSequence onDone={() => setBooted(true)} />}
    </>
  )
}
