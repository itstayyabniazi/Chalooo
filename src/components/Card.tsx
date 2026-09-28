import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

/** White rounded group; rows inside get hairline dividers. */
export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('overflow-hidden rounded-lg bg-surface shadow-card', className)} {...rest}>
      {children}
    </div>
  )
}

interface ListRowProps extends HTMLAttributes<HTMLElement> {
  leading?: ReactNode
  trailing?: ReactNode
  /** Makes the whole row tappable. */
  onClick?: () => void
  align?: 'center' | 'start'
  children: ReactNode
}

/** 64px row: leading avatar or tile, text in the middle, amount on the right. */
export function ListRow({ leading, trailing, onClick, align = 'center', className, children, ...rest }: ListRowProps) {
  const classes = cn(
    'flex w-full min-h-16 gap-3 border-t border-line px-4 py-3 text-left first:border-t-0',
    align === 'center' ? 'items-center' : 'items-start',
    onClick && 'cursor-pointer transition-colors duration-160 ease-app active:bg-sunken',
    className,
  )
  const content = (
    <>
      {leading}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</span>
      {trailing && <span className="flex flex-col items-end gap-0.5 text-right">{trailing}</span>}
    </>
  )
  return onClick ? (
    <button type="button" onClick={onClick} className={classes} {...rest}>
      {content}
    </button>
  ) : (
    <div className={classes} {...rest}>
      {content}
    </div>
  )
}

/** Section heading with an optional right side ("Trip total Rs 60,570", "See all"). */
export function SectionHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="text-heading">{title}</h2>
      {aside && <div className="text-label text-ink-muted">{aside}</div>}
    </div>
  )
}
