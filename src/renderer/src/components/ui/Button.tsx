import clsx from 'clsx'
import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type JSX,
  type PointerEvent,
} from 'react'
import '@renderer/styles/controls.css'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

interface Ripple {
  id: number
  x: number
  y: number
}

function shouldSkipRipple(): boolean {
  const root = document.documentElement
  if (root.dataset.fx === 'off') return true
  if (root.dataset.reducedMotion === 'true' || root.dataset.osReducedMotion === 'true') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  disabled,
  children,
  onPointerDown,
  ...rest
}: ButtonProps): JSX.Element {
  const [ripples, setRipples] = useState<Ripple[]>([])
  const nextRippleId = useRef(0)

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>): void {
    onPointerDown?.(event)
    if (event.defaultPrevented || disabled || event.button !== 0) return
    if (shouldSkipRipple()) return
    const rect = event.currentTarget.getBoundingClientRect()
    const id = nextRippleId.current
    nextRippleId.current += 1
    setRipples((current) => [
      ...current,
      { id, x: event.clientX - rect.left, y: event.clientY - rect.top },
    ])
  }

  function handleRippleEnd(id: number): void {
    setRipples((current) => current.filter((ripple) => ripple.id !== id))
  }

  return (
    <button
      {...rest}
      type={type}
      className={clsx('btn', `btn--${variant}`, `btn--${size}`, className)}
      disabled={disabled}
      onPointerDown={handlePointerDown}
    >
      {children}
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="btn__ripple"
          aria-hidden="true"
          style={{ left: ripple.x, top: ripple.y }}
          onAnimationEnd={(event) => {
            event.stopPropagation()
            handleRippleEnd(ripple.id)
          }}
        />
      ))}
    </button>
  )
}
