import { initials } from '../lib/initials'
import { cn } from '../lib/cn'

interface AvatarProps {
  name: string
  size?: 'lg' | 'md' | 'sm'
  /** The signed-in person: soft accent with a ring. */
  isYou?: boolean
  /** The pool: the purple-to-plum gradient with "P". */
  isPool?: boolean
  /** In overlapping stacks: a thin surface-colored outline instead of the accent ring. */
  stacked?: boolean
  /** Translucent white, for use on the pool card. */
  onPool?: boolean
  className?: string
}

export function Avatar({ name, size = 'md', isYou, isPool, onPool, stacked, className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold',
        size === 'lg' ? 'size-20 text-[28px]' : size === 'md' ? 'size-10 text-[14px]' : 'size-7 text-[11px]',
        isPool
          ? 'bg-gradient-to-br from-pool-from to-pool-to text-on-pool'
          : onPool
            ? 'bg-white/20 text-on-pool'
            : isYou
            ? 'bg-accent-soft text-accent-ink'
            : 'bg-sunken text-ink',
        stacked
          ? 'shadow-[0_0_0_2px_var(--color-surface)]'
          : isYou && !isPool && !onPool && 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-accent)]',
        className,
      )}
    >
      {isPool ? 'P' : initials(name)}
    </span>
  )
}
