import { CaretRight } from '@phosphor-icons/react'
import { formatRs, type Paisa } from '../lib/money'
import { Avatar } from './Avatar'
import { Button } from './Button'

interface PoolCardProps {
  left: Paisa
  collected: Paisa
  spent: Paisa
  /** Spending beyond deposits. When above 0 the card says so instead of going negative. */
  shortBy: Paisa
  holderName: string
  holderIsYou?: boolean
  onDetails?: () => void
  onDeposit?: () => void
}

/**
 * The one bold element in the app: the purple-to-plum pool card in a
 * double-bezel shell. Used once, at the top of the trip dashboard.
 */
export function PoolCard({ left, collected, spent, shortBy, holderName, holderIsYou, onDetails, onDeposit }: PoolCardProps) {
  const spentPercent = collected > 0 ? Math.min(100, Math.round((spent / collected) * 100)) : 0
  const holderText = holderIsYou ? 'You are holding the cash' : `${holderName} is holding the cash`

  return (
    <section aria-label="Pool" className="rounded-xl bg-sunken p-1.5 shadow-pool">
      <div className="flex flex-col gap-4 rounded-[22px] bg-gradient-to-br from-pool-from to-pool-to p-5 text-on-pool">
        <div className="flex items-center justify-between text-label">
          <span className="opacity-86">Pool balance</span>
          {onDetails && (
            <button
              type="button"
              onClick={onDetails}
              className="hit-area -my-2 inline-flex cursor-pointer items-center gap-0.5 rounded-full py-2 opacity-86"
            >
              Pool details
              <CaretRight size={14} />
            </button>
          )}
        </div>

        <div className="text-amount-hero tabular-nums">{formatRs(left)}</div>
        {shortBy > 0 && <div className="-mt-3 text-label">Pool is short by {formatRs(shortBy)}</div>}

        <div
          role="progressbar"
          aria-label="Pool spent"
          aria-valuenow={spentPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 overflow-hidden rounded-full bg-white/20"
        >
          <i className="block h-full rounded-full bg-on-pool" style={{ width: `${spentPercent}%` }} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <PoolStat label="Collected" value={collected} />
          <PoolStat label="Spent" value={spent} />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex min-w-0 items-center gap-2 text-label">
            <Avatar name={holderName} size="sm" onPool />
            <span className="truncate">{holderText}</span>
          </span>
          {onDeposit && (
            <Button variant="on-pool" size="sm" onClick={onDeposit}>
              Deposit
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}

function PoolStat({ label, value }: { label: string; value: Paisa }) {
  return (
    <div className="rounded-md bg-white/12 p-3">
      <span className="block text-caption opacity-86">{label}</span>
      <span className="block text-amount tabular-nums">{formatRs(value)}</span>
    </div>
  )
}
