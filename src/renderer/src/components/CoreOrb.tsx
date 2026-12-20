import clsx from 'clsx'
import type { JSX } from 'react'
import type { CoreState } from '@shared/theme'
import '../styles/core-orb.css'

export interface CoreOrbProps {
  state: CoreState
  size?: 'sm' | 'md' | 'lg'
  className?: string
  onClick?: () => void
}

export function CoreOrb({
  state,
  size = 'md',
  className,
  onClick,
}: CoreOrbProps): JSX.Element {
  function handleClick(): void {
    onClick?.()
    window.dispatchEvent(new CustomEvent('nunu:core-click'))
  }

  return (
    <button
      type="button"
      className={clsx('orb', className)}
      data-state={state}
      data-size={size}
      aria-label="NUNU core"
      onClick={handleClick}
    >
      <span className="orb__halo" aria-hidden="true" />
      <span className="orb__ring-outer" aria-hidden="true" />
      <span className="orb__ring-mid" aria-hidden="true" />
      <span className="orb__ring-inner" aria-hidden="true" />
      <span className="orb__core" aria-hidden="true" />
      <span className="orb__spark" aria-hidden="true" />
    </button>
  )
}
