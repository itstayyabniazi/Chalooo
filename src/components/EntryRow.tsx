import type { ReactNode } from 'react'
import { categories, type Category } from '../lib/categories'
import type { Paisa } from '../lib/money'
import { Amount } from './Amount'
import { ListRow } from './Card'
import { SyncTag } from './Tag'
import { Tile } from './Tile'

interface EntryRowProps {
  title: string
  /** "Waiz paid, 4 ways" or "Pool, spent by Ahmed". */
  subtitle: string
  amount: Paisa
  category?: Category
  /** Pool entries (deposits, spends) show the gradient tile and a wallet icon. */
  pool?: boolean
  /** Under the amount: a Pill ("you owe 300") or a caption ("Pool"). */
  detail?: ReactNode
  /** Saved on the phone, not uploaded yet. Replaces the detail. */
  unsynced?: boolean
  onClick?: () => void
}

export function EntryRow({ title, subtitle, amount, category = 'other', pool, detail, unsynced, onClick }: EntryRowProps) {
  return (
    <ListRow
      onClick={onClick}
      leading={<Tile pool={pool} icon={pool ? undefined : categories[category].icon} />}
      trailing={
        <>
          <Amount value={amount} />
          {unsynced ? <SyncTag /> : detail}
        </>
      }
    >
      <span className="truncate text-body font-medium">{title}</span>
      <span className="truncate text-label text-ink-muted">{subtitle}</span>
    </ListRow>
  )
}
