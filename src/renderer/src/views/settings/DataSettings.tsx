import { useState, type JSX } from 'react'
import { Button } from '@renderer/components/ui/Button'
import { useToastStore } from '@renderer/stores/toastStore'

export function DataSettings(): JSX.Element {
  const [exporting, setExporting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [clearing, setClearing] = useState(false)

  async function handleExport(): Promise<void> {
    if (exporting) return
    setExporting(true)
    try {
      const res = await window.nunu.data.exportJson()
      if (res.saved) {
        useToastStore.getState().push({
          title: 'Data exported',
          message: res.path,
          tone: 'success',
        })
      }
    } catch {
      useToastStore.getState().push({ title: 'Export failed.', tone: 'error' })
    } finally {
      setExporting(false)
    }
  }

  async function handleClear(): Promise<void> {
    if (clearing) return
    setClearing(true)
    try {
      await window.nunu.data.clearAll()
    } catch {
      useToastStore.getState().push({ title: 'Could not clear data.', tone: 'error' })
      setClearing(false)
    }
  }

  return (
    <div className="settings-section">
      <header className="settings-section__header">
        <h2 className="settings-section__title">Data</h2>
        <p className="settings-section__desc">Export a copy of your data or erase everything locally.</p>
      </header>

      <section className="settings-block data-export">
        <h3 className="settings-block__title">Export data</h3>
        <p className="data-section__description">
          Writes conversations, messages, notes, todos, memories, reminders, audit log, and settings
          to a JSON file. Your API key is never included.
        </p>
        <div className="data-export__actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            Export data…
          </Button>
        </div>
      </section>

      <section className="settings-block data-danger">
        <h3 className="settings-block__title data-danger__title">Danger zone</h3>
        <h4 className="data-danger__heading">Clear all data</h4>
        <p className="data-danger__warning">
          Deletes all local data, settings, and the saved API key, then reloads Nunu. This cannot be
          undone.
        </p>
        {confirming ? (
          <div className="data-danger__confirm-row">
            <Button
              variant="danger"
              size="sm"
              onClick={() => void handleClear()}
              disabled={clearing}
            >
              Confirm: erase everything
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirming(false)}
              disabled={clearing}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <div className="data-danger__confirm-row">
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirming(true)}
              disabled={clearing}
            >
              Clear all data
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
