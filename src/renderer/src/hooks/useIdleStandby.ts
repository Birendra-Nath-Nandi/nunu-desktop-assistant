import { useCallback, useEffect, useRef, useState } from 'react'
import { IDLE_TIMEOUT_MS } from '../lib/standby'

export function useIdleStandby(allowed: boolean): { standby: boolean; dismiss(): void } {
  const [standby, setStandby] = useState(false)
  const standbyRef = useRef(false)
  const allowedRef = useRef(allowed)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const armTimer = useCallback((): void => {
    clearTimer()
    if (!allowedRef.current) return
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      standbyRef.current = true
      setStandby(true)
    }, IDLE_TIMEOUT_MS)
  }, [clearTimer])

  const dismiss = useCallback((): void => {
    standbyRef.current = false
    setStandby(false)
    armTimer()
  }, [armTimer])

  useEffect(() => {
    allowedRef.current = allowed
    if (!allowed) {
      clearTimer()
      standbyRef.current = false
      setStandby(false)
      return undefined
    }

    function handleActivity(): void {
      if (standbyRef.current) {
        standbyRef.current = false
        setStandby(false)
      }
      armTimer()
    }

    armTimer()
    window.addEventListener('pointerdown', handleActivity, { passive: true })
    window.addEventListener('pointermove', handleActivity, { passive: true })
    window.addEventListener('keydown', handleActivity, { passive: true })
    window.addEventListener('wheel', handleActivity, { passive: true })

    return () => {
      clearTimer()
      window.removeEventListener('pointerdown', handleActivity)
      window.removeEventListener('pointermove', handleActivity)
      window.removeEventListener('keydown', handleActivity)
      window.removeEventListener('wheel', handleActivity)
    }
  }, [allowed, armTimer, clearTimer])

  return { standby, dismiss }
}
