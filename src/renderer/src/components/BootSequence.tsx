import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import { playSfx } from '@renderer/lib/sfx'
import '../styles/boot.css'

export interface BootSequenceProps {
  onDone: () => void
}

const BOOT_KEY = 'nunu.booted'
const BOOT_DURATION_MS = 2200
const LINE_DELAYS = [0, 500, 1000, 1500]
const LINES = [
  'VIBES ENGINE ..... ONLINE',
  'MEMORY MATRIX .... OK',
  'HUD LINK ......... SYNCED',
  'NUNU // READY (ALLEGEDLY)',
]

function isBooted(): boolean {
  try {
    return sessionStorage.getItem(BOOT_KEY) === '1'
  } catch {
    return false
  }
}

function markBooted(): void {
  try {
    sessionStorage.setItem(BOOT_KEY, '1')
  } catch {
    // Session storage can be unavailable in restricted renderer contexts.
  }
}

function shouldCompleteImmediately(): boolean {
  const root = document.documentElement
  if (root.dataset.fx === 'off') return true
  if (root.dataset.reducedMotion === 'true' || root.dataset.osReducedMotion === 'true') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function BootSequence({ onDone }: BootSequenceProps): JSX.Element | null {
  const [visibleLines, setVisibleLines] = useState(0)
  const doneRef = useRef(false)
  const bootSoundPlayedRef = useRef(false)
  const onDoneRef = useRef(onDone)

  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    markBooted()
    onDoneRef.current()
  }, [])

  useEffect(() => {
    if (isBooted() || shouldCompleteImmediately()) {
      finish()
      return undefined
    }

    if (!bootSoundPlayedRef.current) {
      bootSoundPlayedRef.current = true
      playSfx('boot')
    }

    const timers: number[] = []
    const addTimer = (delay: number, callback: () => void): void => {
      timers.push(window.setTimeout(callback, delay))
    }

    LINE_DELAYS.forEach((delay, index) => {
      addTimer(delay, () => setVisibleLines(index + 1))
    })
    addTimer(BOOT_DURATION_MS, finish)

    window.addEventListener('click', finish)
    window.addEventListener('keydown', finish)

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      window.removeEventListener('click', finish)
      window.removeEventListener('keydown', finish)
    }
  }, [finish])

  return (
    <div className="boot" role="dialog" aria-modal="true" aria-label="NUNU boot sequence">
      <div className="boot__panel">
        <div className="boot__mark" aria-hidden="true">
          <span className="boot__mark-ring" />
          <span className="boot__mark-core" />
        </div>
        <p className="boot__wordmark">NUNU</p>
        <div className="boot__lines" aria-live="polite">
          {LINES.slice(0, visibleLines).map((line) => (
            <p key={line} className="boot__line">
              {line}
            </p>
          ))}
        </div>
        <div className="boot__progress" aria-hidden="true">
          <span className="boot__progress-fill" />
        </div>
        <p className="boot__label">INITIALIZING</p>
      </div>
    </div>
  )
}
