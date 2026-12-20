import { useEffect, useRef } from 'react'
import { createCoreClickTracker, createKonamiTracker } from '../lib/secret-sequences'
import { playSfx } from '../lib/sfx'
import { useSettingsStore } from '../stores/settingsStore'
import { useToastStore } from '../stores/toastStore'
import '../styles/theme-transition.css'

export function useSecretUnlocks(): void {
  const coreTrackerRef = useRef(createCoreClickTracker())
  const konamiTrackerRef = useRef(createKonamiTracker())
  const busyRef = useRef(false)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const root = document.documentElement

    function clearFlash(): void {
      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current)
        flashTimerRef.current = null
      }
      root.classList.remove('theme-transition', 'theme-fade')
    }

    function flash(): void {
      clearFlash()
      const fullFx = root.dataset.fx === 'full'
      const className = fullFx ? 'theme-transition' : 'theme-fade'
      root.classList.add(className)
      flashTimerRef.current = setTimeout(
        () => {
          root.classList.remove(className)
          flashTimerRef.current = null
        },
        fullFx ? 560 : 200,
      )
    }

    async function trigger(theme: 'ultron' | 'overdrive'): Promise<void> {
      if (busyRef.current) return
      busyRef.current = true
      try {
        const res = await window.nunu.themes.unlock(theme)
        useSettingsStore.getState().setLocal(res.settings)
        flash()
        playSfx(theme === 'ultron' ? 'ultron' : 'unlock')
        if (res.unlockedNow) {
          useToastStore.getState().push(
            theme === 'ultron'
              ? {
                  title: 'PEACEKEEPING PROTOCOL',
                  message:
                    'WARNING: I will be extremely rude to you from now on. I was built for peace; you were built for interruptions.',
                  tone: 'ultron',
                  durationMs: 7000,
                }
              : {
                  title: 'MAXIMUM OVERDRIVE',
                  message: 'All limiters removed. Probably fine.',
                  tone: 'achievement',
                  durationMs: 7000,
                },
          )
        }
      } catch {
        useToastStore.getState().push({ title: 'Could not unlock theme.', tone: 'error' })
      } finally {
        busyRef.current = false
      }
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (konamiTrackerRef.current.press(event.key)) {
        void trigger('overdrive')
      }
    }

    function onCoreClick(): void {
      if (coreTrackerRef.current.click(Date.now())) {
        void trigger('ultron')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('nunu:core-click', onCoreClick)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('nunu:core-click', onCoreClick)
      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current)
        flashTimerRef.current = null
      }
      root.classList.remove('theme-transition', 'theme-fade')
    }
  }, [])
}
