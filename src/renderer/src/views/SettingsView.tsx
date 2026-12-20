import { useState, type JSX, type KeyboardEvent } from 'react'
import clsx from 'clsx'
import { AboutSettings } from './settings/AboutSettings'
import { AppearanceSettings } from './settings/AppearanceSettings'
import { BrainSettings } from './settings/BrainSettings'
import { DataSettings } from './settings/DataSettings'
import { VoiceSettings } from './settings/VoiceSettings'
import '@renderer/styles/settings.css'

type SettingsTabId = 'brain' | 'appearance' | 'voice' | 'data' | 'about'

interface SettingsTab {
  id: SettingsTabId
  label: string
}

const TABS: ReadonlyArray<SettingsTab> = [
  { id: 'brain', label: 'Brain' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'voice', label: 'Voice & Sound' },
  { id: 'data', label: 'Data' },
  { id: 'about', label: 'About' },
]

export function SettingsView(): JSX.Element {
  const [tab, setTab] = useState<SettingsTabId>('brain')

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const delta = event.key === 'ArrowDown' ? 1 : -1
    const nextIndex = (index + delta + TABS.length) % TABS.length
    const next = TABS[nextIndex]
    setTab(next.id)
    const parent = event.currentTarget.parentElement
    const button = parent?.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`)
    button?.focus()
  }

  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0]

  return (
    <section className="settings-view" aria-label="Settings">
      <header className="settings-view__header">
        <p className="settings-view__eyebrow">SYSTEM CONFIGURATION</p>
        <h1 className="settings-view__title">Settings</h1>
      </header>

      <div className="settings-view__layout">
        <div className="settings-tabs" role="tablist" aria-label="Settings sections" aria-orientation="vertical">
          {TABS.map((item, index) => {
            const active = item.id === tab
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                data-tab={item.id}
                id={`settings-tab-${item.id}`}
                className={clsx('settings-tab', active && 'settings-tab--active')}
                aria-selected={active}
                aria-controls={`settings-panel-${item.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div
          className="settings-panel"
          role="tabpanel"
          id={`settings-panel-${activeTab.id}`}
          aria-labelledby={`settings-tab-${activeTab.id}`}
        >
          {tab === 'brain' ? <BrainSettings /> : null}
          {tab === 'appearance' ? <AppearanceSettings /> : null}
          {tab === 'voice' ? <VoiceSettings /> : null}
          {tab === 'data' ? <DataSettings /> : null}
          {tab === 'about' ? <AboutSettings /> : null}
          {tab !== 'brain' &&
          tab !== 'appearance' &&
          tab !== 'voice' &&
          tab !== 'data' &&
          tab !== 'about' ? (
            <div className="settings-placeholder">
              <p className="settings-placeholder__eyebrow">{activeTab.label.toUpperCase()}</p>
              <p className="settings-placeholder__text">This section is queued.</p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
