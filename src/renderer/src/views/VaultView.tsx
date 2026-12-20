import { useEffect, useState, type JSX } from 'react'
import clsx from 'clsx'
import { Lock, Trophy } from 'lucide-react'
import { ACHIEVEMENTS, type AchievementId } from '@shared/achievements'
import { THEMES, type ThemeId } from '@shared/theme'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/vault.css'

function themeUnlockHint(id: ThemeId): string {
  if (id === 'ultron') {
    return 'Unlock: five quick clicks on the core orb within three seconds.'
  }
  if (id === 'overdrive') {
    return 'Unlock: enter the Konami sequence with the arrow keys, then B, A.'
  }
  return ''
}

export function VaultView(): JSX.Element {
  const [unlocked, setUnlocked] = useState<AchievementId[]>([])
  const stats = useSettingsStore((state) => state.settings.stats)
  const unlockedThemes = useSettingsStore((state) => state.settings.unlockedThemes)

  useEffect(() => {
    let cancelled = false
    void useSettingsStore.getState().load()
    window.nunu.achievements
      .list()
      .then((ids) => {
        if (!cancelled) setUnlocked(ids)
      })
      .catch(() => {
        if (cancelled) return
        useToastStore.getState().push({ title: 'Could not load achievements.', tone: 'error' })
      })
    const unsubscribe = window.nunu.achievements.onUnlocked((id) => {
      setUnlocked((previous) => (previous.includes(id) ? previous : [...previous, id]))
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const statTiles = [
    { label: 'Notes created', value: stats.notesCreated },
    { label: 'Commands run', value: stats.commandsRun },
    { label: 'Chats sent', value: stats.chatsSent },
    { label: 'Focus sessions', value: stats.focusCompleted },
  ]

  return (
    <section className="vault-view" aria-label="Vault">
      <header className="vault-view__header">
        <div className="vault-view__heading">
          <p className="vault-view__eyebrow">VAULT</p>
          <h1 className="vault-view__title">Vault</h1>
        </div>
        <p className="vault-view__count" aria-live="polite">
          {unlocked.length} / {ACHIEVEMENTS.length} unlocked
        </p>
      </header>

      <div className="vault-content">
        <section className="vault-section" aria-label="Stats">
          <div className="vault-stats">
            {statTiles.map((stat) => (
              <div key={stat.label} className="vault-stat">
                <p className="vault-stat__value">{stat.value}</p>
                <p className="vault-stat__label">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="vault-section" aria-labelledby="vault-achievements-title">
          <h2 id="vault-achievements-title" className="vault-section__title">
            Achievements
          </h2>
          <div className="vault-achievements">
            {ACHIEVEMENTS.map((achievement) => {
              const isUnlocked = unlocked.includes(achievement.id)
              const isLockedSecret = achievement.secret && !isUnlocked
              return (
                <article
                  key={achievement.id}
                  className={clsx(
                    'vault-achievement',
                    isUnlocked ? 'vault-achievement--unlocked' : 'vault-achievement--locked',
                    achievement.secret && 'vault-achievement--secret',
                  )}
                >
                  <div className="vault-achievement__top">
                    <span className="vault-achievement__icon" aria-hidden="true">
                      {isUnlocked ? <Trophy size={18} /> : <Lock size={16} />}
                    </span>
                    <span className="vault-achievement__state">
                      {isUnlocked ? 'UNLOCKED' : 'LOCKED'}
                    </span>
                  </div>
                  <h3 className="vault-achievement__title">
                    {isLockedSecret ? '???' : achievement.title}
                  </h3>
                  <p className="vault-achievement__description">
                    {isLockedSecret ? 'Unlock to reveal.' : achievement.description}
                  </p>
                  <p className="vault-achievement__hint">
                    Hint: {isLockedSecret ? '???' : achievement.hint}
                  </p>
                </article>
              )
            })}
          </div>
        </section>

        <section className="vault-section" aria-labelledby="vault-themes-title">
          <h2 id="vault-themes-title" className="vault-section__title">
            Theme unlocks
          </h2>
          <div className="vault-themes">
            {THEMES.filter((theme) => theme.unlock !== 'default').map((theme) => {
              const themeUnlocked = unlockedThemes.includes(theme.id)
              return (
                <article
                  key={theme.id}
                  className={clsx('vault-theme', themeUnlocked && 'vault-theme--unlocked')}
                >
                  <div className="vault-theme__top">
                    <h3 className="vault-theme__name">{theme.label}</h3>
                    <span className="vault-theme__state">
                      {themeUnlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                  <p className="vault-theme__hint">{themeUnlockHint(theme.id)}</p>
                </article>
              )
            })}
          </div>
        </section>
      </div>
    </section>
  )
}
