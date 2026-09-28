import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

type Variant = 'primary' | 'secondary' | 'destructive' | 'raised' | 'on-pool'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * primary: the one main action on a screen (accent).
   * secondary: everything else (sunken grey).
   * destructive: Delete, Sign out, Reset link (orange text, never accent).
   * raised: white button on a sunken panel, like "Copy amount".
   * on-pool: translucent button on the pool card.
   */
  variant?: Variant
  size?: 'md' | 'sm'
  fullWidth?: boolean
  icon?: ReactNode
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent',
  secondary: 'bg-sunken text-ink',
  destructive: 'bg-sunken text-negative',
  raised: 'bg-surface text-ink shadow-card',
  'on-pool': 'bg-white/16 text-on-pool',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'pressable inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em]',
        size === 'md' ? 'h-12 px-5 text-[15px]' : 'hit-area h-9 px-3.5 text-[13px]',
        variants[variant],
        'disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-subtle disabled:shadow-none',
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
