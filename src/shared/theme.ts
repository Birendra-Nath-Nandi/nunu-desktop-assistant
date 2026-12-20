export type ThemeId = 'arc' | 'synthwave' | 'ghost' | 'ultron' | 'overdrive'

export const THEME_IDS: readonly ThemeId[] = ['arc', 'synthwave', 'ghost', 'ultron', 'overdrive']

export const DEFAULT_UNLOCKED_THEMES: readonly ThemeId[] = ['arc', 'synthwave', 'ghost']

export const THEMES: ReadonlyArray<{
  id: ThemeId
  label: string
  description: string
  unlock: 'default' | 'ultron' | 'overdrive'
}> = [
  {
    id: 'arc',
    label: 'Arc',
    description: 'Clean cyan-blue HUD lines tuned for everyday focus. The safe choice.',
    unlock: 'default',
  },
  {
    id: 'synthwave',
    label: 'Synthwave',
    description: 'Neon magenta and violet glow with a retro horizon feel. Subtle it is not.',
    unlock: 'default',
  },
  {
    id: 'ghost',
    label: 'Ghost',
    description: 'Muted monochrome glass that stays quiet in the background. A polite ghost.',
    unlock: 'default',
  },
  {
    id: 'ultron',
    label: 'Ultron Protocol',
    description: 'Hard crimson terminal energy for a more commanding HUD. Peace was never an option.',
    unlock: 'ultron',
  },
  {
    id: 'overdrive',
    label: 'Overdrive',
    description: 'High-voltage amber and ember palette built for maximum intensity. Subtlety declined.',
    unlock: 'overdrive',
  },
]

export type FxLevel = 'full' | 'subtle' | 'off'

export const FX_LEVELS: readonly FxLevel[] = ['full', 'subtle', 'off']

export type CoreState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'alert'

export const CORE_STATES: readonly CoreState[] = [
  'idle',
  'listening',
  'thinking',
  'speaking',
  'alert',
]
