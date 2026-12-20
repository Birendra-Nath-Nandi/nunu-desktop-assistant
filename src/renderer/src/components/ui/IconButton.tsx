import clsx from 'clsx'
import type { ButtonHTMLAttributes, JSX } from 'react'
import '@renderer/styles/controls.css'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
}

export function IconButton({
  label,
  className,
  type = 'button',
  children,
  ...rest
}: IconButtonProps): JSX.Element {
  return (
    <button
      {...rest}
      type={type}
      className={clsx('icon-btn', className)}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}
