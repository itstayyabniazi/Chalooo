import { Wallet, type Icon } from '@phosphor-icons/react'
import { cn } from '../lib/cn'

/** 40px rounded square holding an entry's icon. Pool entries get the gradient. */
export function Tile({ icon: IconComponent = Wallet, pool }: { icon?: Icon; pool?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-[12px]',
        pool ? 'bg-gradient-to-br from-pool-from to-pool-to text-on-pool' : 'bg-sunken text-ink-muted',
      )}
    >
      <IconComponent size={20} />
    </span>
  )
}
