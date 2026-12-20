import { beforeEach, describe, expect, it } from 'vitest'
import { useUiStore } from '../src/renderer/src/stores/uiStore'

describe('useUiStore', () => {
  beforeEach(() => {
    useUiStore.getState().resetUi()
  })

  it('starts with chat active and all overlays closed', () => {
    const state = useUiStore.getState()
    expect(state.activeView).toBe('chat')
    expect(state.paletteOpen).toBe(false)
    expect(state.shortcutsOpen).toBe(false)
    expect(state.compact).toBe(false)
  })

  it('updates the active view', () => {
    useUiStore.getState().setActiveView('notes')
    expect(useUiStore.getState().activeView).toBe('notes')

    useUiStore.getState().setActiveView('settings')
    expect(useUiStore.getState().activeView).toBe('settings')
  })

  it('opens and closes the palette', () => {
    useUiStore.getState().openPalette()
    expect(useUiStore.getState().paletteOpen).toBe(true)

    useUiStore.getState().closePalette()
    expect(useUiStore.getState().paletteOpen).toBe(false)
  })

  it('toggles the palette twice', () => {
    useUiStore.getState().togglePalette()
    expect(useUiStore.getState().paletteOpen).toBe(true)

    useUiStore.getState().togglePalette()
    expect(useUiStore.getState().paletteOpen).toBe(false)
  })

  it('sets shortcuts and compact flags', () => {
    useUiStore.getState().setShortcutsOpen(true)
    expect(useUiStore.getState().shortcutsOpen).toBe(true)
    useUiStore.getState().setShortcutsOpen(false)
    expect(useUiStore.getState().shortcutsOpen).toBe(false)

    useUiStore.getState().setCompact(true)
    expect(useUiStore.getState().compact).toBe(true)
    useUiStore.getState().setCompact(false)
    expect(useUiStore.getState().compact).toBe(false)
  })

  it('resets the view, overlays, and compact flag', () => {
    const store = useUiStore.getState()
    store.setActiveView('vault')
    store.openPalette()
    store.setShortcutsOpen(true)
    store.setCompact(true)

    useUiStore.getState().resetUi()

    const state = useUiStore.getState()
    expect(state.activeView).toBe('chat')
    expect(state.paletteOpen).toBe(false)
    expect(state.shortcutsOpen).toBe(false)
    expect(state.compact).toBe(false)
  })
})
