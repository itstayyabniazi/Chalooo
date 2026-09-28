import { balanceDirection, formatRs, formatSigned, type Paisa } from '../lib/money'
import { cn } from '../lib/cn'

type Size = 'hero' | 'lg' | 'md'

const sizes: Record<Size, string> = {
  hero: 'text-amount-hero',
  lg: 'text-amount-lg',
  md: 'text-amount',
}

interface AmountProps {
  value: Paisa
  size?: Size
  /**
   * plain: "Rs 3,270" in ink (entry totals, pool numbers).
   * balance: "+ Rs 7,542.50" in teal or "− Rs 797.50" in orange. Pair it with
   * the words "gets back" / "owes" nearby, never color alone.
   */
  kind?: 'plain' | 'balance'
  className?: string
}

/** Every amount on screen goes through here: tabular figures, never wraps. */
export function Amount({ value, size = 'md', kind = 'plain', className }: AmountProps) {
  const direction = balanceDirection(value)
  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        sizes[size],
        kind === 'balance' && direction === 'gets_back' && 'text-positive',
        kind === 'balance' && direction === 'owes' && 'text-negative',
        className,
      )}
    >
      {kind === 'balance' ? formatSigned(value) : formatRs(value)}
    </span>
  )
}
