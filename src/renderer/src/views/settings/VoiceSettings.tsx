import { useEffect, useRef, useState, type ChangeEvent, type JSX, type KeyboardEvent } from 'react'
import type { SettingsUpdate } from '@shared/settings'
import { Button } from '@renderer/components/ui/Button'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useToastStore } from '@renderer/stores/toastStore'

async function persist(update: SettingsUpdate): Promise<void> {
  try {
    await useSettingsStore.getState().update(update)
  } catch {
    useToastStore.getState().push({ title: 'Could not save settings.', tone: 'error' })
  }
}

function toastVoiceError(title: string): void {
  useToastStore.getState().push({ title, tone: 'error' })
}

export function VoiceSettings(): JSX.Element {
  const settings = useSettingsStore((state) => state.settings)
  const [volume, setVolume] = useState(settings.sound.volume)
  const [rate, setRate] = useState(settings.voice.ttsRate)
  const [baseUrl, setBaseUrl] = useState(settings.transcription.baseUrl)
  const [model, setModel] = useState(settings.transcription.model)
  const committedVolume = useRef(settings.sound.volume)
  const committedRate = useRef(settings.voice.ttsRate)

  useEffect(() => {
    setVolume(settings.sound.volume)
    committedVolume.current = settings.sound.volume
  }, [settings.sound.volume])

  useEffect(() => {
    setRate(settings.voice.ttsRate)
    committedRate.current = settings.voice.ttsRate
  }, [settings.voice.ttsRate])

  useEffect(() => {
    setBaseUrl(settings.transcription.baseUrl)
  }, [settings.transcription.baseUrl])

  useEffect(() => {
    setModel(settings.transcription.model)
  }, [settings.transcription.model])

  function handleVolumeChange(event: ChangeEvent<HTMLInputElement>): void {
    const next = Number(event.target.value)
    setVolume(Number.isFinite(next) ? next : settings.sound.volume)
  }

  function commitVolume(): void {
    const next = Number.isFinite(volume)
      ? Math.min(1, Math.max(0, Math.round(volume * 100) / 100))
      : settings.sound.volume
    if (next === committedVolume.current) return
    committedVolume.current = next
    void persist({ sound: { volume: next } })
  }

  function handleRateChange(event: ChangeEvent<HTMLInputElement>): void {
    const next = Number(event.target.value)
    setRate(Number.isFinite(next) ? next : settings.voice.ttsRate)
  }

  function commitRate(): void {
    const next = Number.isFinite(rate)
      ? Math.min(2, Math.max(-2, Math.round(rate * 2) / 2))
      : settings.voice.ttsRate
    if (next === committedRate.current) return
    committedRate.current = next
    void persist({ voice: { ttsRate: next } })
  }

  function commitBaseUrl(): void {
    const next = baseUrl.trim()
    if (next === settings.transcription.baseUrl) {
      setBaseUrl(next)
      return
    }
    void persist({ transcription: { baseUrl: next } })
  }

  function commitModel(): void {
    const next = model.trim()
    if (next === settings.transcription.model) {
      setModel(next)
      return
    }
    void persist({ transcription: { model: next } })
  }

  function handleBaseUrlKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Enter') return
    event.preventDefault()
    commitBaseUrl()
  }

  function handleModelKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Enter') return
    event.preventDefault()
    commitModel()
  }

  function handleTestVoice(): void {
    void window.nunu.voice
      .speak('Nunu online. All systems nominal.')
      .catch(() => toastVoiceError('Could not play test voice.'))
  }

  function handleStopVoice(): void {
    void window.nunu.voice.stop().catch(() => toastVoiceError('Could not stop voice.'))
  }

  return (
    <div className="settings-section">
      <header className="settings-section__header">
        <h2 className="settings-section__title">Voice &amp; Sound</h2>
        <p className="settings-section__desc">
          Sound effects, speech output, and optional push-to-talk transcription.
        </p>
      </header>

      <section className="settings-block">
        <h3 className="settings-block__title">Sound effects</h3>
        <label className="appearance-toggle voice-toggle">
          <input
            type="checkbox"
            className="appearance-toggle__input"
            checked={settings.sound.enabled}
            onChange={(event) => void persist({ sound: { enabled: event.target.checked } })}
          />
          <span className="appearance-toggle__track" aria-hidden="true">
            <span className="appearance-toggle__thumb" />
          </span>
          <span className="appearance-toggle__text">
            <span className="appearance-toggle__label">Sound on</span>
          </span>
        </label>
        <label className="settings-field" htmlFor="voice-volume">
          <span className="settings-field__label">
            Volume
            <span className="settings-field__value">{Math.round(volume * 100)}%</span>
          </span>
          <input
            id="voice-volume"
            type="range"
            className="voice-range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={handleVolumeChange}
            onPointerUp={commitVolume}
            onKeyUp={commitVolume}
            onBlur={commitVolume}
          />
        </label>
        <p className="voice-note">Synthesized in-app sounds. No audio files.</p>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Text to speech</h3>
        <label className="appearance-toggle voice-toggle">
          <input
            type="checkbox"
            className="appearance-toggle__input"
            checked={settings.voice.ttsEnabled}
            onChange={(event) => void persist({ voice: { ttsEnabled: event.target.checked } })}
          />
          <span className="appearance-toggle__track" aria-hidden="true">
            <span className="appearance-toggle__thumb" />
          </span>
          <span className="appearance-toggle__text">
            <span className="appearance-toggle__label">Speak replies aloud</span>
          </span>
        </label>
        <label className="settings-field" htmlFor="voice-rate">
          <span className="settings-field__label">
            Voice rate
            <span className="settings-field__value">{rate}</span>
          </span>
          <input
            id="voice-rate"
            type="range"
            className="voice-range"
            min={-2}
            max={2}
            step={0.5}
            value={rate}
            onChange={handleRateChange}
            onPointerUp={commitRate}
            onKeyUp={commitRate}
            onBlur={commitRate}
          />
        </label>
        <p className="voice-note">
          Uses Windows SAPI. In Ultron Protocol the effective rate is lowered by 1.
        </p>
        <div className="voice-actions">
          <Button variant="ghost" size="sm" onClick={handleTestVoice}>
            Test voice
          </Button>
          <Button variant="ghost" size="sm" onClick={handleStopVoice}>
            Stop voice
          </Button>
        </div>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Push-to-talk transcription</h3>
        <label className="appearance-toggle voice-toggle">
          <input
            type="checkbox"
            className="appearance-toggle__input"
            checked={settings.transcription.enabled}
            onChange={(event) =>
              void persist({ transcription: { enabled: event.target.checked } })
            }
          />
          <span className="appearance-toggle__track" aria-hidden="true">
            <span className="appearance-toggle__thumb" />
          </span>
          <span className="appearance-toggle__text">
            <span className="appearance-toggle__label">Enable push-to-talk transcription</span>
          </span>
        </label>
        <div className="voice-fields">
          <label className="settings-field" htmlFor="voice-transcription-base-url">
            <span className="settings-field__label">Transcription base URL</span>
            <input
              id="voice-transcription-base-url"
              type="url"
              className="settings-input"
              placeholder="Same as provider base URL"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              onBlur={commitBaseUrl}
              onKeyDown={handleBaseUrlKeyDown}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <label className="settings-field" htmlFor="voice-transcription-model">
            <span className="settings-field__label">Transcription model</span>
            <input
              id="voice-transcription-model"
              type="text"
              className="settings-input"
              placeholder="whisper-1"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              onBlur={commitModel}
              onKeyDown={handleModelKeyDown}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
        </div>
        <p className="voice-note">
          Audio is sent only to the endpoint you configure. No audio is stored.
        </p>
        <p className="voice-note">Requires a model; the API key is shared with your provider.</p>
      </section>
    </div>
  )
}
