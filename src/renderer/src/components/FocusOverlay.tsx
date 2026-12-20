import { useEffect, useRef, type JSX } from 'react'
import { formatCountdown } from '../lib/time'
import { playSfx } from '../lib/sfx'
import { useFocusStore } from '../stores/focusStore'
import { useToastStore } from '../stores/toastStore'
import { CoreOrb } from './CoreOrb'
import { Button } from './ui/Button'
import '../styles/focus.css'

const RING_RADIUS = 128
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function FocusOverlay(): JSX.Element | null {
  const active = useFocusStore((state) => state.active)
  const paused = useFocusStore((state) => state.paused)
  const totalMs = useFocusStore((state) => state.totalMs)
  const remainingMs = useFocusStore((state) => state.remainingMs)
  const completionHandled = useRef(false)

  useEffect(() => {
    if (!active) {
      completionHandled.current = false
      return undefined
    }
    if (paused) return undefined

    const timer = setInterval(() => {
      const result = useFocusStore.getState().tick(Date.now())
      if (result === 'completed' && !completionHandled.current) {
        completionHandled.current = true
        playSfx('focus')
        useToastStore.getState().push({
          title: 'Focus session complete',
          message: 'Nice work. Take a breath.',
          tone: 'info',
          durationMs: 6000,
        })
        void window.nunu.achievements.unlock('first-focus').catch(() => {})
      }
    }, 250)
    return () => clearInterval(timer)
  }, [active, paused])

  if (!active) return null

  const progress = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress)

  return (
    <div className="focus-overlay" role="dialog" aria-modal="true" aria-label="Focus session">
      <div className="focus-overlay__inner">
        <p className="focus-overlay__eyebrow">{paused ? 'PAUSED' : 'FOCUS SESSION'}</p>
        <div className="focus-ring">
          <svg className="focus-ring__svg" viewBox="0 0 280 280" aria-hidden="true">
            <circle className="focus-ring__track" cx="140" cy="140" r={RING_RADIUS} />
            <circle
              className="focus-ring__progress"
              cx="140"
              cy="140"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 140 140)"
            />
          </svg>
          <div className="focus-ring__center">
            <p className="focus-countdown">{formatCountdown(remainingMs)}</p>
            <CoreOrb state={paused ? 'idle' : 'thinking'} size="md" />
          </div>
        </div>
        <div className="focus-overlay__actions">
          <Button
            variant="ghost"
            onClick={() => {
              if (paused) {
                useFocusStore.getState().resume(Date.now())
              } else {
                useFocusStore.getState().pause(Date.now())
              }
            }}
          >
            {paused ? 'Resume' : 'Pause'}
          </Button>
          <Button variant="danger" onClick={() => useFocusStore.getState().stop()}>
            End session
          </Button>
        </div>
      </div>
    </div>
  )
}
