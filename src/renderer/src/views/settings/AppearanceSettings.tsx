import { useState, type JSX } from 'react'
import clsx from 'clsx'
import { Lock } from 'lucide-react'
import { FX_LEVELS, THEMES, type FxLevel, type ThemeId } from '@shared/theme'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useToastStore } from '@renderer/stores/toastStore'

const FX_LABELS: Record<FxLevel, string> = {
  full: 'Full',
  subtle: 'Subtle',
  off: 'Off',
}

const FX_HINTS: Record<FxLevel, string> = {
  full: 'All effects, particles, and motion. Tasteful, allegedly.',
  subtle: 'Fewer particles, calmer glow. A compromise.',
  off: 'Static HUD, no effects. For the fun police.',
}

function lockLabel(unlock: 'default' | 'ultron' | 'overdrive'): string | null {
  if (unlock === 'ultron') return 'Unlock: five core clicks (yes, really)'
  if (unlock === 'overdrive') return 'Unlock: ??? (you know what you did)'
  return null
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}

export function AppearanceSettings(): JSX.Element {
  const settings = useSettingsStore((state) => state.settings)
  const updateSettings = useSettingsStore((state) => state.update)
  const pushToast = useToastStore((state) => state.push)
  const [busy, setBusy] = useState(false)

  const activeTheme = settings.theme
  const activeFx = settings.appearance.fx
  const reducedMotion = settings.appearance.reducedMotion
  const unlocked = settings.unlockedThemes

  async function applyUpdate(update: Parameters<typeof updateSettings>[0]): Promise<void> {
    setBusy(true)
    try {
      await updateSettings(update)
    } catch (caught) {
      pushToast({ title: 'Could not save settings', message: errorMessage(caught), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  function handleTheme(theme: ThemeId, locked: boolean): void {
    if (locked || busy || theme === activeTheme) return
    void applyUpdate({ theme })
  }

  function handleFx(fx: FxLevel): void {
    if (busy || fx === activeFx) return
    void applyUpdate({ appearance: { fx } })
  }

  function handleReducedMotion(checked: boolean): void {
    void applyUpdate({ appearance: { reducedMotion: checked } })
  }

  return (
    <div className="settings-section">
      <header className="settings-section__header">
        <h2 className="settings-section__title">Appearance</h2>
        <p className="settings-section__desc">
          Choose the HUD palette and how much the interface moves.
        </p>
      </header>

      <section className="settings-block">
        <h3 className="settings-block__title">Theme</h3>
        <div className="appearance-themes" role="group" aria-label="Theme">
          {THEMES.map((theme) => {
            const locked = !unlocked.includes(theme.id)
            const active = theme.id === activeTheme
            const hint = lockLabel(theme.unlock)
            return (
              <button
                key={theme.id}
                type="button"
                className={clsx(
                  'appearance-theme',
                  active && 'appearance-theme--active',
                  locked && 'appearance-theme--locked',
                )}
                aria-pressed={active}
                aria-disabled={locked || undefined}
                disabled={locked || busy}
                title={locked ? hint ?? undefined : undefined}
                onClick={() => handleTheme(theme.id, locked)}
              >
                <span className="appearance-theme__top">
                  <span className="appearance-swatches" aria-hidden="true">
                    <span className="appearance-swatch appearance-swatch--accent" data-theme={theme.id} />
                    <span className="appearance-swatch appearance-swatch--bg" data-theme={theme.id} />
                  </span>
                  <span className="appearance-theme__name">{theme.label}</span>
                  {locked ? (
                    <span className="appearance-theme__lock" aria-label="Locked">
                      <Lock size={13} aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
                <span className="appearance-theme__desc">{theme.description}</span>
                {locked && hint ? <span className="appearance-theme__hint">{hint}</span> : null}
              </button>
            )
          })}
        </div>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">FX intensity</h3>
        <div className="appearance-segmented" role="group" aria-label="FX intensity">
          {FX_LEVELS.map((fx) => (
            <button
              key={fx}
              type="button"
              className={clsx(
                'appearance-segment',
                activeFx === fx && 'appearance-segment--active',
              )}
              aria-pressed={activeFx === fx}
              disabled={busy}
              onClick={() => handleFx(fx)}
            >
              {FX_LABELS[fx]}
            </button>
          ))}
        </div>
        <p className="settings-field__hint">{FX_HINTS[activeFx]}</p>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Motion</h3>
        <label className="appearance-toggle">
          <input
            type="checkbox"
            className="appearance-toggle__input"
            checked={reducedMotion}
            disabled={busy}
            onChange={(event) => handleReducedMotion(event.target.checked)}
          />
          <span className="appearance-toggle__track" aria-hidden="true">
            <span className="appearance-toggle__thumb" />
          </span>
          <span className="appearance-toggle__text">
            <span className="appearance-toggle__label">Reduce motion</span>
            <span className="settings-field__hint">
              Stops animations and runs the HUD in a calmer mode.
            </span>
          </span>
        </label>
        <p className="settings-field__hint">
          Your system reduced-motion setting is also honoured, even when this switch is off.
        </p>
      </section>
    </div>
  )
}
