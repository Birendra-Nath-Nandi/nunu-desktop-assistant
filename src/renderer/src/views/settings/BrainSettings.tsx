import { useEffect, useState, type JSX } from 'react'
import clsx from 'clsx'
import type { ProviderTestResult } from '@shared/chat'
import { Button } from '@renderer/components/ui/Button'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useToastStore } from '@renderer/stores/toastStore'

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434/v1'
const OLLAMA_MODEL = 'llama3.2'
const MIN_TEMPERATURE = 0
const MAX_TEMPERATURE = 2
const MIN_MAX_TOKENS = 64
const MAX_MAX_TOKENS = 8192

type PresetId = 'free' | 'ollama'

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}

function keyStatusText(saved: boolean, reason?: string): string {
  if (saved) return 'Key saved.'
  if (reason === 'encryption-unavailable') {
    return 'Key kept for this session only (encryption unavailable).'
  }
  return 'Key not saved. Check the file system and try again.'
}

export function BrainSettings(): JSX.Element {
  const settings = useSettingsStore((state) => state.settings)
  const updateSettings = useSettingsStore((state) => state.update)
  const pushToast = useToastStore((state) => state.push)

  const [preset, setPreset] = useState<PresetId | null>(null)
  const [baseUrl, setBaseUrl] = useState(settings.provider.baseUrl)
  const [model, setModel] = useState(settings.provider.model)
  const [temperature, setTemperature] = useState(String(settings.provider.temperature))
  const [maxTokens, setMaxTokens] = useState(String(settings.provider.maxTokens))
  const [apiKey, setApiKey] = useState('')
  const [hasKey, setHasKey] = useState(false)
  const [keyResult, setKeyResult] = useState<{ saved: boolean; reason?: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [savingKey, setSavingKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ProviderTestResult | null>(null)

  useEffect(() => {
    let cancelled = false
    window.nunu.settings
      .hasApiKey()
      .then((value) => {
        if (!cancelled) setHasKey(value)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setBaseUrl(settings.provider.baseUrl)
    setModel(settings.provider.model)
    setTemperature(String(settings.provider.temperature))
    setMaxTokens(String(settings.provider.maxTokens))
  }, [
    settings.provider.baseUrl,
    settings.provider.model,
    settings.provider.temperature,
    settings.provider.maxTokens,
  ])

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

  function parseProviderFields(): {
    ok: true
    provider: { baseUrl: string; model: string; temperature: number; maxTokens: number }
  } | { ok: false; error: string } {
    const temp = Number.parseFloat(temperature)
    if (!Number.isFinite(temp) || temp < MIN_TEMPERATURE || temp > MAX_TEMPERATURE) {
      return { ok: false, error: `Temperature must be between ${MIN_TEMPERATURE} and ${MAX_TEMPERATURE}.` }
    }
    const tokens = Number.parseInt(maxTokens, 10)
    if (
      !Number.isFinite(tokens) ||
      String(tokens) !== maxTokens.trim() ||
      tokens < MIN_MAX_TOKENS ||
      tokens > MAX_MAX_TOKENS
    ) {
      return { ok: false, error: `Max tokens must be a whole number from ${MIN_MAX_TOKENS} to ${MAX_MAX_TOKENS}.` }
    }
    return {
      ok: true,
      provider: {
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        temperature: temp,
        maxTokens: tokens,
      },
    }
  }

  async function saveProvider(): Promise<boolean> {
    const parsed = parseProviderFields()
    if (!parsed.ok) {
      pushToast({ title: 'Invalid setting', message: parsed.error, tone: 'error' })
      return false
    }
    try {
      await updateSettings({ provider: parsed.provider })
      return true
    } catch (caught) {
      pushToast({ title: 'Could not save settings', message: errorMessage(caught), tone: 'error' })
      return false
    }
  }

  async function handleSave(): Promise<void> {
    setSaving(true)
    try {
      const saved = await saveProvider()
      if (saved) {
        pushToast({ title: 'Brain settings saved', tone: 'success' })
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveKey(): Promise<void> {
    const trimmed = apiKey.trim()
    if (!trimmed) {
      pushToast({ title: 'API key is empty', message: 'Enter a key before saving.', tone: 'error' })
      return
    }
    setSavingKey(true)
    setKeyResult(null)
    try {
      const result = await window.nunu.settings.setApiKey(trimmed)
      setKeyResult(result)
      setApiKey('')
      const nextHasKey = await window.nunu.settings.hasApiKey().catch(() => result.saved)
      setHasKey(nextHasKey)
      pushToast({
        title: result.saved ? 'API key saved' : 'API key not saved',
        message: keyStatusText(result.saved, result.reason),
        tone: result.saved ? 'success' : 'error',
      })
    } catch (caught) {
      pushToast({ title: 'Could not save key', message: errorMessage(caught), tone: 'error' })
    } finally {
      setSavingKey(false)
    }
  }

  async function handleTest(): Promise<void> {
    setTesting(true)
    setTestResult(null)
    try {
      const saved = await saveProvider()
      if (!saved) return
      const result = await window.nunu.settings.testProvider()
      setTestResult(result)
    } catch (caught) {
      setTestResult({ ok: false, error: errorMessage(caught) })
    } finally {
      setTesting(false)
    }
  }

  const busy = saving || testing || savingKey

  return (
    <div className="settings-section">
      <header className="settings-section__header">
        <h2 className="settings-section__title">Brain</h2>
        <p className="settings-section__desc">
          Connect an OpenAI-compatible provider. Nunu will use it for chat and tools, and mention it only when necessary.
        </p>
      </header>

      <section className="settings-block">
        <h3 className="settings-block__title">Provider preset</h3>
        <div className="settings-presets" role="group" aria-label="Provider preset">
          <button
            type="button"
            className={clsx('settings-preset', preset === 'free' && 'settings-preset--active')}
            aria-pressed={preset === 'free'}
            onClick={() => applyPreset('free')}
          >
            <span className="settings-preset__label">Free LLM API</span>
            <span className="settings-preset__hint">Any OpenAI-compatible endpoint.</span>
          </button>
          <button
            type="button"
            className={clsx('settings-preset', preset === 'ollama' && 'settings-preset--active')}
            aria-pressed={preset === 'ollama'}
            onClick={() => applyPreset('ollama')}
          >
            <span className="settings-preset__label">Ollama (local)</span>
            <span className="settings-preset__hint">Runs on this PC, no key needed.</span>
          </button>
        </div>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Connection</h3>

        <div className="settings-row">
          <label className="settings-field" htmlFor="brain-base-url">
            <span className="settings-field__label">Base URL</span>
            <input
              id="brain-base-url"
              type="url"
              className="settings-input"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.example.com/v1"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
        </div>

        <div className="settings-row">
          <label className="settings-field" htmlFor="brain-model">
            <span className="settings-field__label">Model</span>
            <input
              id="brain-model"
              type="text"
              className="settings-input"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="model-name"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
        </div>

        <div className="settings-row">
          <label className="settings-field" htmlFor="brain-api-key">
            <span className="settings-field__label">
              API key
              <span
                className={clsx(
                  'settings-key-status',
                  hasKey && 'settings-key-status--on',
                )}
              >
                {hasKey ? 'Stored on this device' : 'No key saved'}
              </span>
            </span>
            <div className="settings-key-row">
              <input
                id="brain-api-key"
                type="password"
                className="settings-input"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="Saved key is never shown"
                spellCheck={false}
                autoComplete="off"
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleSaveKey()}
                disabled={busy}
              >
                {savingKey ? 'Saving…' : 'Save key'}
              </Button>
            </div>
            <span className="settings-field__hint">
              The key is stored encrypted. It is never shown in this field.
            </span>
            {keyResult ? (
              <p
                className={clsx(
                  'settings-banner',
                  keyResult.saved ? 'settings-banner--ok' : 'settings-banner--error',
                )}
                role={keyResult.saved ? 'status' : 'alert'}
              >
                {keyStatusText(keyResult.saved, keyResult.reason)}
              </p>
            ) : null}
          </label>
        </div>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Model tuning</h3>

        <div className="settings-row settings-row--split">
          <label className="settings-field" htmlFor="brain-temperature">
            <span className="settings-field__label">
              Temperature
              <span className="settings-field__value">{temperature}</span>
            </span>
            <input
              id="brain-temperature"
              type="range"
              className="settings-range"
              min={MIN_TEMPERATURE}
              max={MAX_TEMPERATURE}
              step={0.1}
              value={Number.isFinite(Number.parseFloat(temperature)) ? temperature : '0.6'}
              onChange={(event) => setTemperature(event.target.value)}
            />
          </label>

          <label className="settings-field" htmlFor="brain-max-tokens">
            <span className="settings-field__label">Max tokens</span>
            <input
              id="brain-max-tokens"
              type="number"
              className="settings-input"
              min={MIN_MAX_TOKENS}
              max={MAX_MAX_TOKENS}
              step={1}
              value={maxTokens}
              onChange={(event) => setMaxTokens(event.target.value)}
            />
          </label>
        </div>
      </section>

      <footer className="settings-actions">
        <Button variant="ghost" size="sm" onClick={() => void handleTest()} disabled={busy}>
          {testing ? 'Testing…' : 'Test connection'}
        </Button>
        <Button variant="primary" size="sm" onClick={() => void handleSave()} disabled={busy}>
          {saving ? 'Saving…' : 'Save settings'}
        </Button>
      </footer>

      {testResult ? (
        <p
          className={clsx(
            'settings-banner',
            testResult.ok ? 'settings-banner--ok' : 'settings-banner--error',
          )}
          role={testResult.ok ? 'status' : 'alert'}
        >
          {testResult.ok ? `Connection OK — ${testResult.latencyMs} ms.` : testResult.error}
        </p>
      ) : null}
    </div>
  )
}
