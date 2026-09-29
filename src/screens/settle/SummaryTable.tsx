import { Avatar } from '../../components/Avatar'
import { Card, SectionHeader } from '../../components/Card'
import type { TripView } from '../../data/tripView'
import { formatNumber, POOL_ID, type Paisa } from '../../lib/money'
import { cn } from '../../lib/cn'

const MINUS = '−'
const signed = (n: Paisa) => (n === 0 ? '0' : `${n > 0 ? '+' : MINUS} ${formatNumber(n)}`)
// Fixed number columns so the header and every row line up; the name column takes the rest.
const grid = 'grid grid-cols-[minmax(0,1fr)_4rem_4rem_5.25rem] items-center gap-x-1.5 px-3'

/** Person / Paid / Share / Balance, from entries only, with the pool as its own row. */
export function SummaryTable({ view }: { view: TripView }) {
  const { members, totals, me } = view
  const rows = members
    .filter((m) => m.id !== POOL_ID)
    .map((m) => {
      const t = totals.members[m.id]
      return { id: m.id, name: m.name, isYou: m.id === me?.id, isPool: false, paid: t.paid, share: t.share, balance: t.paid - t.share }
    })
  if (totals.pool) {
    const p = totals.pool
    rows.push({ id: POOL_ID, name: 'Pool cash', isYou: false, isPool: true, paid: p.collected, share: p.spent, balance: p.spent - p.collected })
  }

  return (
    <section>
      <SectionHeader title="Summary" aside="Rs" />
      <Card>
        <div className={cn(grid, 'pt-3 pb-2')} aria-hidden="true">
          <span className="text-caption text-ink-subtle">Person</span>
          <span className="text-right text-caption text-ink-subtle">Paid</span>
          <span className="text-right text-caption text-ink-subtle">Share</span>
          <span className="text-right text-caption text-ink-subtle">Balance</span>
        </div>
        {rows.map((r) => (
          <div key={r.id} className={cn(grid, 'border-t border-line py-2.5')}>
            <span className="inline-flex min-w-0 items-center gap-2 text-label">
              <Avatar name={r.name} size="sm" isYou={r.isYou} isPool={r.isPool} />
              <span className="truncate">{r.name}</span>
            </span>
            <span className="text-right text-label whitespace-nowrap text-ink-muted tabular-nums">{formatNumber(r.paid)}</span>
            <span className="text-right text-label whitespace-nowrap text-ink-muted tabular-nums">{formatNumber(r.share)}</span>
            <span
              className={cn(
                'text-right text-label whitespace-nowrap tabular-nums',
                r.balance > 0 && 'text-positive',
                r.balance < 0 && 'text-negative',
              )}
            >
              {signed(r.balance)}
            </span>
          </div>
        ))}
      </Card>
      <p className="mx-1 mt-2 text-caption text-ink-subtle">
        Paid includes pool deposits. The pool row shows what went in and what was spent from it.
      </p>
    </section>
  )
}
