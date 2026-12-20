import { useEffect } from 'react'
import { themeDataset } from '../lib/theme'
import { useSettingsStore } from '../stores/settingsStore'

export function useTheme(): void {
  const settings = useSettingsStore((state) => state.settings)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')

    const apply = (): void => {
      const root = document.documentElement
      const dataset = themeDataset(settings, media.matches)
      root.dataset.theme = dataset.theme
      root.dataset.fx = dataset.fx
      root.dataset.reducedMotion = String(dataset.reducedMotion)
      root.dataset.osReducedMotion = String(media.matches)
    }

    apply()
    const listener = (): void => apply()
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [settings])
}
