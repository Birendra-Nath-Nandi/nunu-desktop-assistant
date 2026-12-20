import { useEffect } from 'react'
import { ACHIEVEMENTS } from '@shared/achievements'
import { playSfx } from '../lib/sfx'
import { useToastStore } from '../stores/toastStore'

export function useAppEvents(): void {
  useEffect(() => {
    const unsubscribeAchievements = window.nunu.achievements.onUnlocked((id) => {
      const meta = ACHIEVEMENTS.find((item) => item.id === id)
      if (!meta) return
      useToastStore.getState().push({
        title: 'ACHIEVEMENT UNLOCKED',
        message: meta.title + ' — ' + meta.description,
        tone: 'achievement',
        durationMs: 6000,
      })
      playSfx('unlock')
    })

    const unsubscribeReminders = window.nunu.reminders.onFired((reminder) => {
      useToastStore.getState().push({
        title: reminder.kind === 'timer' ? 'Timer finished' : 'Reminder',
        message: reminder.message.slice(0, 160),
        tone: 'info',
        durationMs: 6000,
      })
      playSfx('success')
    })

    return () => {
      unsubscribeAchievements()
      unsubscribeReminders()
    }
  }, [])
}
