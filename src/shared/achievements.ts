export type AchievementId =
  | 'first-light'
  | 'first-word'
  | 'first-command'
  | 'first-note'
  | 'first-focus'
  | 'ultron'
  | 'overdrive'
  | 'archivist'

export const ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'first-light',
  'first-word',
  'first-command',
  'first-note',
  'first-focus',
  'ultron',
  'overdrive',
  'archivist',
]

export const ACHIEVEMENTS: ReadonlyArray<{
  id: AchievementId
  title: string
  description: string
  hint: string
  secret: boolean
}> = [
  {
    id: 'first-light',
    title: 'First Light',
    description: 'Complete the Nunu onboarding. You may now pretend you read the fine print.',
    hint: 'Finish the welcome sequence. It is shorter than this hint.',
    secret: false,
  },
  {
    id: 'first-word',
    title: 'First Word',
    description: 'Send your first non-command message. Nunu is judging the phrasing.',
    hint: 'Ask Nunu something without a slash command.',
    secret: false,
  },
  {
    id: 'first-command',
    title: 'Chain of Command',
    description: 'Run a successful main-scope slash command. Look at you, following instructions.',
    hint: 'Try a working command from the deck. Guessing is a valid strategy.',
    secret: false,
  },
  {
    id: 'first-note',
    title: 'Field Notes',
    description: 'Create your first note. Future-you is skeptical.',
    hint: 'Save a thought with /note. Written words are harder to deny later.',
    secret: false,
  },
  {
    id: 'first-focus',
    title: 'Deep Work',
    description: 'Complete your first focus session. No phone breaks were detected.',
    hint: 'Start a focus timer and let it finish. Yes, actually finish it.',
    secret: false,
  },
  {
    id: 'ultron',
    title: 'Peacekeeping Protocol',
    description: 'Unlock the Ultron Protocol. So you pressed the shiny thing five times.',
    hint: '???',
    secret: true,
  },
  {
    id: 'overdrive',
    title: 'Maximum Overdrive',
    description: 'Enter the Konami sequence. Up, up, down, down — you know the rest.',
    hint: '???',
    secret: true,
  },
  {
    id: 'archivist',
    title: 'Archivist',
    description: 'Create five notes in total. Hoarding, but organized.',
    hint: 'Keep collecting notes until the archive fills. Someone has to.',
    secret: false,
  },
]
