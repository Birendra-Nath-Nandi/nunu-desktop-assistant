import { create } from 'zustand'
import type { ViewId } from '@shared/view'

export interface UiState {
  activeView: ViewId
  paletteOpen: boolean
  shortcutsOpen: boolean
  compact: boolean
  setActiveView(view: ViewId): void
  openPalette(): void
  closePalette(): void
  togglePalette(): void
  setShortcutsOpen(open: boolean): void
  setCompact(compact: boolean): void
  resetUi(): void
}

const initialUi = {
  activeView: 'chat' as ViewId,
  paletteOpen: false,
  shortcutsOpen: false,
  compact: false,
}

export const useUiStore = create<UiState>()((set) => ({
  ...initialUi,
  setActiveView: (view) => set({ activeView: view }),
  openPalette: () => set({ paletteOpen: true }),
  closePalette: () => set({ paletteOpen: false }),
  togglePalette: () => set((state) => ({ paletteOpen: !state.paletteOpen })),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  setCompact: (compact) => set({ compact }),
  resetUi: () => set({ ...initialUi }),
}))
