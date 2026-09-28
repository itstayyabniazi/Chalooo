import { balanceDirection, formatNumber, type Paisa } from '../lib/money'
import { cn } from '../lib/cn'
import { Amount } from './Amount'
import { Avatar } from './Avatar'
import { ListRow } from './Card'

interface BalanceRowProps {
  name: string
  isYou?: boolean
  paid: Paisa
  share: Paisa
  balance: Paisa
  /** Largest absolute balance in the trip; the bar is sized against it. */
  maxAbsBalance: Paisa
  onClick?: () => void
}

const words = { gets_back: 'gets back', owes: 'owes', settled: 'settled' } as const

export function BalanceRow({ name, isYou, paid, share, balance, maxAbsBalance, onClick }: BalanceRowProps) {
  const direction = balanceDirection(balance)
  const width = maxAbsBalance > 0 ? Math.round((Math.abs(balance) / maxAbsBalance) * 100) : 0

  return (
    <ListRow
      onClick={onClick}
      leading={<Avatar name={name} isYou={isYou} />}
      trailing={
        <>
          <Amount value={balance} kind="balance" />
          <span className="text-caption text-ink-subtle">{words[direction]}</span>
        </>
      }
    >
      <span className="text-body font-medium">
        {name}
        {isYou && ' (you)'}
      </span>
      <span className="text-label text-ink-muted tabular-nums">
        Paid {formatNumber(paid)}, share {formatNumber(share)}
      </span>
      {/* Gets back grows from the left, owes from the right. */}
      <span
        aria-hidden="true"
        className={cn('mt-1 flex h-1 overflow-hidden rounded-full bg-sunken', direction === 'owes' && 'justify-end')}
      >
        <i
          className={cn('block h-full rounded-full', direction === 'owes' ? 'bg-negative' : 'bg-positive')}
          style={{ width: `${width}%` }}
        />
      </span>
    </ListRow>
  )
}
