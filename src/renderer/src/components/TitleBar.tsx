import { useEffect, useState, type JSX, type MouseEvent } from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import { VIEWS } from '@shared/view'
import { useUiStore } from '../stores/uiStore'
import { formatClock, formatDate } from '../lib/time'
import '../styles/titlebar.css'

export function TitleBar(): JSX.Element {
  const activeView = useUiStore((state) => state.activeView)
  const viewLabel = VIEWS.find((view) => view.id === activeView)?.label ?? activeView
  const [now, setNow] = useState(() => new Date())
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    window.nunu.window
      .isMaximized()
      .then((value) => {
        if (active) setMaximized(value)
      })
      .catch(() => {
        if (active) setMaximized(false)
      })
    const unsubscribe = window.nunu.window.onMaximizedChange((value) => {
      if (active) setMaximized(value)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  function handleMinimize(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation()
    void window.nunu.window.minimize()
  }

  function handleToggleMaximize(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation()
    void window.nunu.window.toggleMaximize()
  }

  function handleClose(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation()
    void window.nunu.window.close()
  }

  return (
    <header className="titlebar">
      <div className="titlebar__brand">
        <span className="titlebar__mark" aria-hidden="true" />
        <span className="titlebar__wordmark">NUNU</span>
        <span className="titlebar__divider" aria-hidden="true">
          //
        </span>
        <span className="titlebar__view">{viewLabel}</span>
      </div>

      <div className="titlebar__clock-group">
        <span className="titlebar__clock">{formatClock(now)}</span>
        <span className="titlebar__date">{formatDate(now)}</span>
      </div>

      <div className="titlebar__controls">
        <span className="titlebar__chip">LOCAL CORE</span>
        <div className="titlebar__buttons">
          <button
            type="button"
            className="titlebar__button"
            aria-label="Minimize window"
            title="Minimize"
            onClick={handleMinimize}
          >
            <Minus size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="titlebar__button"
            aria-label={maximized ? 'Restore window' : 'Maximize window'}
            title={maximized ? 'Restore' : 'Maximize'}
            onClick={handleToggleMaximize}
          >
            {maximized ? (
              <Copy size={15} aria-hidden="true" />
            ) : (
              <Square size={15} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="titlebar__button titlebar__button--close"
            aria-label="Close window"
            title="Close"
            onClick={handleClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  )
}
