import { create } from 'zustand'
import type { Settings, SettingsUpdate } from '@shared/settings'
import { DEFAULT_SETTINGS } from '@shared/settings'

export interface SettingsState {
  settings: Settings
  loaded: boolean
  load(): Promise<void>
  update(update: SettingsUpdate): Promise<Settings>
  setLocal(settings: Settings): void
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    if (typeof window === 'undefined') return
    try {
      const settings = await window.nunu.settings.get()
      set({ settings, loaded: true })
    } catch {
      // Leave defaults in place if settings cannot be loaded.
    }
  },
  update: async (update) => {
    const result = await window.nunu.settings.update(update)
    set({ settings: result })
    return result
  },
  setLocal: (settings) => set({ settings }),
}))
