import { useEffect, useState, type JSX } from 'react'
import { formatClock } from '../lib/time'
import '../styles/standby.css'

export function StandbyScreen({ onDismiss }: { onDismiss: () => void }): JSX.Element {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="standby-screen" aria-label="Standby screen" onPointerDown={onDismiss}>
      <div className="standby-ring standby-ring--outer" aria-hidden="true" />
      <div className="standby-ring standby-ring--mid" aria-hidden="true" />
      <div className="standby-ring standby-ring--inner" aria-hidden="true" />
      <div className="standby-content">
        <p className="standby-clock">{formatClock(new Date(now))}</p>
        <p className="standby-label">STANDBY // NUNU</p>
      </div>
    </div>
  )
}
