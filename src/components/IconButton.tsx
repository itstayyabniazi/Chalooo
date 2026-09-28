import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: icon-only buttons need a spoken name. */
  label: string
  /** raised: white with shadow (screen headers). sunken: grey, flat (inside sheets). */
  variant?: 'raised' | 'sunken'
  children: ReactNode
}

export function IconButton({ label, variant = 'raised', className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'pressable grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink',
        variant === 'raised' ? 'bg-surface shadow-card' : 'bg-sunken',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
