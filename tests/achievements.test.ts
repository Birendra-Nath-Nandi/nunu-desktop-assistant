import { describe, expect, it } from 'vitest'
import { ACHIEVEMENT_IDS, ACHIEVEMENTS, type AchievementId } from '@shared/achievements'

const EXPECTED_IDS: AchievementId[] = [
  'first-light',
  'first-word',
  'first-command',
  'first-note',
  'first-focus',
  'ultron',
  'overdrive',
  'archivist',
]

describe('achievement definitions', () => {
  it('defines exactly eight achievements in contract order', () => {
    expect(ACHIEVEMENTS).toHaveLength(8)
    expect(ACHIEVEMENTS.map((achievement) => achievement.id)).toEqual(EXPECTED_IDS)
    expect(ACHIEVEMENT_IDS).toEqual(EXPECTED_IDS)
  })

  it('uses unique ids and includes every achievement id', () => {
    const ids = ACHIEVEMENTS.map((achievement) => achievement.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(ACHIEVEMENT_IDS).toContain(id)
    }
  })

  it('marks only the easter egg achievements as secret', () => {
    const secrets = ACHIEVEMENTS.filter((achievement) => achievement.secret).map(
      (achievement) => achievement.id,
    )
    expect(secrets).toEqual(['ultron', 'overdrive'])
    for (const achievement of ACHIEVEMENTS) {
      if (achievement.secret) expect(achievement.hint).toBe('???')
      else expect(achievement.hint).not.toBe('')
    }
  })

  it('uses the contract titles', () => {
    expect(ACHIEVEMENTS.map((achievement) => achievement.title)).toEqual([
      'First Light',
      'First Word',
      'Chain of Command',
      'Field Notes',
      'Deep Work',
      'Peacekeeping Protocol',
      'Maximum Overdrive',
      'Archivist',
    ])
  })
})
