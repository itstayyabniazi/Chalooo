import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  selected: boolean
  /** Usually a small Avatar. */
  leading?: ReactNode
  children: ReactNode
}

/** A toggle for picking people: "Paid by", "Split between". */
export function Chip({ selected, leading, className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'pressable hit-area inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border text-label',
        leading ? 'pl-1 pr-3' : 'px-3',
        selected ? 'border-accent bg-accent text-on-accent' : 'border-line-strong bg-surface text-ink',
        className,
      )}
      {...rest}
    >
      {leading}
      {children}
    </button>
  )
}
