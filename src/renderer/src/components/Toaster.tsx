import clsx from 'clsx'
import { AlertTriangle, CheckCircle2, Info, Trophy, X, Zap, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, type JSX } from 'react'
import { playSfx } from '@renderer/lib/sfx'
import { useToastStore, type ToastTone } from '../stores/toastStore'
import '../styles/toaster.css'

const TONE_ICONS: Record<ToastTone, LucideIcon> = {
  info: Info,
  success: CheckCircle2,
  error: AlertTriangle,
  ultron: Zap,
  achievement: Trophy,
}

export function Toaster(): JSX.Element | null {
  const toasts = useToastStore((state) => state.toasts)
  const dismiss = useToastStore((state) => state.dismiss)
  const cuedIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const activeIds = new Set(toasts.map((toast) => toast.id))
    for (const toast of toasts) {
      if (cuedIdsRef.current.has(toast.id)) continue
      cuedIdsRef.current.add(toast.id)
      if (toast.tone === 'error') playSfx('error')
      else if (toast.tone === 'success') playSfx('success')
    }
    for (const id of Array.from(cuedIdsRef.current)) {
      if (!activeIds.has(id)) cuedIdsRef.current.delete(id)
    }
  }, [toasts])

  if (toasts.length === 0) return null

  return (
    <div className="toaster" aria-label="Notifications">
      {toasts.map((toast) => {
        const Icon = TONE_ICONS[toast.tone]
        const role = toast.tone === 'error' ? 'alert' : 'status'
        return (
          <div
            key={toast.id}
            className={clsx('toast', `toast--${toast.tone}`)}
            role={role}
            aria-live={role === 'alert' ? 'assertive' : 'polite'}
          >
            <span className="toast__icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <div className="toast__body">
              {toast.tone === 'achievement' ? (
                <span className="toast__eyebrow">ACHIEVEMENT UNLOCKED</span>
              ) : null}
              <p className="toast__title">{toast.title}</p>
              {toast.message ? <p className="toast__message">{toast.message}</p> : null}
            </div>
            <button
              type="button"
              className="toast__close"
              aria-label="Dismiss notification"
              title="Dismiss"
              onClick={() => dismiss(toast.id)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
