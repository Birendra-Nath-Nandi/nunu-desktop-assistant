import { useEffect, useRef, useState, type JSX } from 'react'
import clsx from 'clsx'
import type { FxLevel, ThemeId } from '@shared/theme'
import { THEMES } from '@shared/theme'
import type { ProviderTestResult } from '@shared/chat'
import { Button } from '@renderer/components/ui/Button'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/onboarding.css'

type PresetId = 'free' | 'ollama'

const PRESETS: ReadonlyArray<{ id: PresetId; label: string; hint: string }> = [
  { id: 'free', label: 'Free LLM API', hint: 'Any OpenAI-compatible endpoint.' },
  { id: 'ollama', label: 'Ollama (local)', hint: 'Runs on this PC, no key needed.' },
]

const ONBOARDING_THEMES = THEMES.filter((theme) => theme.unlock === 'default')

const FX_OPTIONS: ReadonlyArray<{ id: FxLevel; label: string }> = [
  { id: 'full', label: 'Full' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'off', label: 'Off' },
]

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434/v1'
const OLLAMA_MODEL = 'llama3.2'
const STEP_COUNT = 3

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}

function focusableIn(container: HTMLElement): HTMLElement[] {
  const nodes = container.querySelectorAll<HTMLElement>(
    'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
  )
  return Array.from(nodes).filter((node) => !node.hasAttribute('disabled'))
}

export function OnboardingModal(): JSX.Element | null {
  const loaded = useSettingsStore((state) => state.loaded)
  const settings = useSettingsStore((state) => state.settings)
  const updateSettings = useSettingsStore((state) => state.update)

  const [step, setStep] = useState(0)
  const [preset, setPreset] = useState<PresetId | null>(null)
  const [baseUrl, setBaseUrl] = useState(settings.provider.baseUrl)
  const [model, setModel] = useState(settings.provider.model)
  const [apiKey, setApiKey] = useState('')
  const [theme, setTheme] = useState<ThemeId>(
    ONBOARDING_THEMES.some((item) => item.id === settings.theme) ? settings.theme : 'arc',
  )
  const [soundEnabled, setSoundEnabled] = useState(settings.sound.enabled)
  const [ttsEnabled, setTtsEnabled] = useState(settings.voice.ttsEnabled)
  const [fx, setFx] = useState<FxLevel>(settings.appearance.fx)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ProviderTestResult | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dialogRef = useRef<HTMLDivElement | null>(null)
  const visible = loaded && !settings.onboardingComplete

  useEffect(() => {
    if (!visible) return undefined
    const dialog = dialogRef.current
    dialog?.focus()

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault()
        void handleSkip()
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const nodes = focusableIn(dialog)
      if (nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  if (!visible) return null

  function applyPreset(id: PresetId): void {
    setPreset(id)
    setTestResult(null)
    if (id === 'ollama') {
      setBaseUrl(OLLAMA_BASE_URL)
      setModel(OLLAMA_MODEL)
    } else {
      setBaseUrl('')
      setModel('')
    }
  }

  async function handleTest(): Promise<void> {
    setTesting(true)
    setError(null)
    setTestResult(null)
    try {
      if (apiKey.trim()) {
        await window.nunu.settings.setApiKey(apiKey)
      }
      await updateSettings({
        provider: { baseUrl: baseUrl.trim(), model: model.trim() },
      })
      const result = await window.nunu.settings.testProvider()
      setTestResult(result)
    } catch (caught) {
      setTestResult({ ok: false, error: errorMessage(caught) })
    } finally {
      setTesting(false)
    }
  }

  async function handleFinish(): Promise<void> {
    setSaving(true)
    setError(null)
    try {
      await updateSettings({
        theme,
        provider: { baseUrl: baseUrl.trim(), model: model.trim() },
        appearance: { fx },
        sound: { enabled: soundEnabled },
        voice: { ttsEnabled },
      })
      if (apiKey.trim()) {
        const result = await window.nunu.settings.setApiKey(apiKey)
        if (!result.saved) {
          const message =
            result.reason === 'encryption-unavailable'
              ? 'API key kept for this session only (encryption unavailable).'
              : 'API key could not be saved to disk.'
          useToastStore.getState().push({
            title: 'API key not saved',
            message,
            tone: 'error',
          })
        }
      }
      await updateSettings({ onboardingComplete: true })
      setApiKey('')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  async function handleSkip(): Promise<void> {
    if (saving) return
    setError(null)
    try {
      await updateSettings({ onboardingComplete: true })
    } catch (caught) {
      setError(errorMessage(caught))
    }
  }

  const busy = saving || testing

  return (
    <div className="onboarding-root">
      <div className="onboarding-backdrop" aria-hidden="true" />
      <div
        ref={dialogRef}
        className="onboarding-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        tabIndex={-1}
      >
        <header className="onboarding-header">
          <p className="onboarding-eyebrow">NUNU // INITIALIZATION</p>
          <div
            className="onboarding-dots"
            role="group"
            aria-label={`Step ${step + 1} of ${STEP_COUNT}`}
          >
            {Array.from({ length: STEP_COUNT }, (_, index) => (
              <span
                key={index}
                className={clsx('onboarding-dot', index === step && 'onboarding-dot--active')}
                aria-hidden="true"
              />
            ))}
          </div>
        </header>

        <div className="onboarding-body">
          {step === 0 ? (
            <section className="onboarding-step">
              <h2 id="onboarding-title" className="onboarding-title">
                Welcome to Nunu
              </h2>
              <p className="onboarding-pitch">
                Your local-first command console, now with opinions. Notes, todos, reminders,
                focus timers, and an AI core you can point at any compatible model.
              </p>
              <p className="onboarding-note">
                Everything stays on this PC. Nothing leaves your machine unless you call a remote
                model. Nunu would never gossip.
              </p>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="onboarding-step">
              <h2 id="onboarding-title" className="onboarding-title">
                Connect a brain
              </h2>
              <p className="onboarding-pitch">
                Pick a provider preset, or skip this step and configure it later in Settings. Nunu
                will quietly keep score either way.
              </p>

              <div className="onboarding-presets" role="group" aria-label="Provider preset">
                {PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={clsx(
                      'onboarding-preset',
                      preset === item.id && 'onboarding-preset--active',
                    )}
                    aria-pressed={preset === item.id}
                    onClick={() => applyPreset(item.id)}
                  >
                    <span className="onboarding-preset__label">{item.label}</span>
                    <span className="onboarding-preset__hint">{item.hint}</span>
                  </button>
                ))}
              </div>

              <label className="onboarding-field">
                <span className="onboarding-field__label">Base URL</span>
                <input
                  type="url"
                  className="onboarding-input"
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  placeholder="https://api.example.com/v1"
                  spellCheck={false}
                  autoComplete="off"
                />
              </label>

              <label className="onboarding-field">
                <span className="onboarding-field__label">Model</span>
                <input
                  type="text"
                  className="onboarding-input"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder="model-name"
                  spellCheck={false}
                  autoComplete="off"
                />
              </label>

              <label className="onboarding-field">
                <span className="onboarding-field__label">API key</span>
                <input
                  type="password"
                  className="onboarding-input"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder="Leave empty for Ollama"
                  spellCheck={false}
                  autoComplete="off"
                />
                <span className="onboarding-field__hint">
                  The key is stored encrypted on this device and never shown again. Unlike your
                  past prompts.
                </span>
              </label>

              <div className="onboarding-test">
                <Button variant="ghost" size="sm" onClick={() => void handleTest()} disabled={busy}>
                  {testing ? 'Testing…' : 'Test connection'}
                </Button>
                {testResult ? (
                  <p
                    className={clsx(
                      'onboarding-result',
                      testResult.ok ? 'onboarding-result--ok' : 'onboarding-result--error',
                    )}
                    role={testResult.ok ? 'status' : 'alert'}
                  >
                    {testResult.ok
                      ? `Connection OK — ${testResult.latencyMs} ms.`
                      : testResult.error}
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="onboarding-step">
              <h2 id="onboarding-title" className="onboarding-title">
                Tune the console
              </h2>
              <p className="onboarding-pitch">Choose a look and how much the HUD moves. Choose wisely.</p>

              <div className="onboarding-field">
                <span className="onboarding-field__label" id="onboarding-theme-label">
                  Theme
                </span>
                <div
                  className="onboarding-options"
                  role="group"
                  aria-labelledby="onboarding-theme-label"
                >
                  {ONBOARDING_THEMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={clsx(
                        'onboarding-option',
                        theme === item.id && 'onboarding-option--active',
                      )}
                      aria-pressed={theme === item.id}
                      onClick={() => setTheme(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="onboarding-field">
                <span className="onboarding-field__label">Effects</span>
                <div className="onboarding-options" role="group" aria-label="Effects">
                  {FX_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={clsx(
                        'onboarding-option',
                        fx === item.id && 'onboarding-option--active',
                      )}
                      aria-pressed={fx === item.id}
                      onClick={() => setFx(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="onboarding-toggle">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(event) => setSoundEnabled(event.target.checked)}
                />
                <span>Sound effects</span>
              </label>

              <label className="onboarding-toggle">
                <input
                  type="checkbox"
                  checked={ttsEnabled}
                  onChange={(event) => setTtsEnabled(event.target.checked)}
                />
                <span>Speak replies</span>
              </label>
            </section>
          ) : null}

          {error ? (
            <p className="onboarding-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <footer className="onboarding-footer">
          <div className="onboarding-footer__left">
            {step > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => void handleSkip()} disabled={busy}>
                Skip for now
              </Button>
            ) : null}
          </div>
          <div className="onboarding-footer__right">
            {step > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep((current) => current - 1)}
                disabled={busy}
              >
                Back
              </Button>
            ) : null}
            {step < 2 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setStep((current) => current + 1)}
                disabled={busy}
              >
                {step === 0 ? 'Initialize' : 'Continue'}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleFinish()}
                disabled={busy || testing}
              >
                {saving ? 'Saving…' : 'Finish'}
              </Button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}
