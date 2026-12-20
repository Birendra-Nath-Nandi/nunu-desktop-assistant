import type { FxLevel, ThemeId } from '@shared/theme'
import type { Settings } from '@shared/settings'

export interface ThemeDataset {
  theme: ThemeId
  fx: FxLevel
  reducedMotion: boolean
}

export function themeDataset(settings: Settings, osReducedMotion: boolean): ThemeDataset {
  return {
    theme: settings.theme,
    fx: settings.appearance.fx,
    reducedMotion: settings.appearance.reducedMotion || osReducedMotion,
  }
}
