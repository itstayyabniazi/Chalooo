import { ArrowsLeftRight } from '@phosphor-icons/react'
import type { Entry } from '../data/types'
import { entrySubtitle, entryTitle, viewerEffect, type EntryContext } from '../lib/describe'
import { formatNumber } from '../lib/money'
import { Amount } from './Amount'
import { ListRow } from './Card'
import { EntryRow } from './EntryRow'
import { Pill, SyncTag } from './Tag'
import { Tile } from './Tile'

interface EntryItemProps {
  entry: Entry
  ctx: EntryContext
  unsynced?: boolean
  onClick?: () => void
}

/** Any ledger entry as a list row, worded for the signed-in person. */
export function EntryItem({ entry, ctx, unsynced, onClick }: EntryItemProps) {
  const effect = viewerEffect(entry, ctx.viewerId)
  const title = entryTitle(entry, ctx)
  const subtitle = entrySubtitle(entry, ctx)
  const caption = (text: string) => <span className="text-caption text-ink-subtle">{text}</span>

  if (entry.type === 'handover') {
    return (
      <ListRow
        onClick={onClick}
        leading={<Tile icon={ArrowsLeftRight} />}
        trailing={
          <>
            <Amount value={entry.amount} />
            {unsynced ? <SyncTag /> : caption('Handover')}
          </>
        }
      >
        <span className="truncate text-body font-medium">{title}</span>
        <span className="truncate text-label text-ink-muted">{subtitle}</span>
      </ListRow>
    )
  }

  const detail =
    effect.kind === 'owe' ? (
      <Pill tone="negative">you owe {formatNumber(effect.amount)}</Pill>
    ) : effect.kind === 'lent' ? (
      <Pill tone="positive">you lent {formatNumber(effect.amount)}</Pill>
    ) : effect.kind === 'pool' ? (
      caption('Pool')
    ) : effect.kind === 'deposit' ? (
      caption(entry.paidBy === ctx.viewerId ? 'you put in' : 'Deposit')
    ) : (
      caption('not in split')
    )

  return (
    <EntryRow
      title={title}
      subtitle={subtitle}
      amount={entry.amount}
      category={entry.category}
      pool={entry.type === 'pool_spend' || entry.type === 'deposit'}
      detail={detail}
      unsynced={unsynced}
      onClick={onClick}
    />
  )
}
