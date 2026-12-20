import { useEffect, useState, type JSX } from 'react'
import type { AppInfo } from '@shared/api'
import { Button } from '@renderer/components/ui/Button'
import { useUiStore } from '@renderer/stores/uiStore'

const PRIVACY_SUMMARY =
  'Local-first. No telemetry. Nunu only talks to the provider you configured.'

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}

export function AboutSettings(): JSX.Element {
  const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.nunu
      .getAppInfo()
      .then((value) => {
        if (!cancelled) setInfo(value)
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(errorMessage(caught))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="settings-section">
      <header className="settings-section__header">
        <h2 className="settings-section__title">About</h2>
        <p className="settings-section__desc">App info, privacy summary, and shortcuts.</p>
      </header>

      <section className="settings-block">
        <div className="about-brand">
          <p className="about-brand__wordmark">NUNU</p>
          <p className="about-brand__tagline">
            {info?.tagline ?? 'Your desktop, allegedly commanded.'}
          </p>
        </div>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Version</h3>
        {error ? (
          <p className="settings-banner settings-banner--error" role="alert">
            {error}
          </p>
        ) : null}
        {info ? (
          <dl className="about-info">
            <div className="about-info__row">
              <dt className="about-info__label">Version</dt>
              <dd className="about-info__value">{info.version}</dd>
            </div>
            <div className="about-info__row">
              <dt className="about-info__label">Electron</dt>
              <dd className="about-info__value">{info.electron}</dd>
            </div>
            <div className="about-info__row">
              <dt className="about-info__label">Node</dt>
              <dd className="about-info__value">{info.node}</dd>
            </div>
            <div className="about-info__row">
              <dt className="about-info__label">Platform</dt>
              <dd className="about-info__value">{info.platform}</dd>
            </div>
          </dl>
        ) : !error ? (
          <p className="settings-field__hint">Loading app info…</p>
        ) : null}
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Privacy</h3>
          <p className="about-text">{PRIVACY_SUMMARY}</p>
        <p className="about-text">
          Nunu would never sell your data. It barely respects your taste.
        </p>
        <p className="about-text">
          Data is stored on this device at <code className="about-code">{'%APPDATA%\\Nunu'}</code>.
        </p>
      </section>

      <section className="settings-block">
        <h3 className="settings-block__title">Shortcuts</h3>
        <div className="about-shortcuts">
          <Button variant="ghost" size="sm" onClick={() => setShortcutsOpen(true)}>
            View keyboard shortcuts
          </Button>
        </div>
      </section>

      <footer className="about-footer">
        <p className="about-text">Nunu is released under the MIT license. It has opinions, but no liability.</p>
      </footer>
    </div>
  )
}
