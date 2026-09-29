import { MagnifyingGlass, X } from '@phosphor-icons/react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Amount } from '../../components/Amount'
import { AvatarStack } from '../../components/AvatarStack'
import { Card, ListRow } from '../../components/Card'
import { EntryItem } from '../../components/EntryItem'
import { IconButton } from '../../components/IconButton'
import { Screen, ScreenHeader } from '../../components/Screen'
import { SegmentedControl } from '../../components/SegmentedControl'
import { Pill } from '../../components/Tag'
import { Tile } from '../../components/Tile'
import { useStore } from '../../data/storeContext'
import { useTripView } from '../../data/tripView'
import type { Entry } from '../../data/types'
import { buildFeed, depositBreakdown, type ActivityFilter } from '../../lib/activityFeed'
import { dayLabel } from '../../lib/dates'
import { entrySubtitle, entryTitle } from '../../lib/describe'
import { formatNumber, POOL_ID } from '../../lib/money'
import NotFound from '../NotFound'

const filters: { value: ActivityFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'pool', label: 'Pool' },
  { value: 'payments', label: 'Payments' },
]

/** Activity (07): the full ledger by day, with filters and search. */
export default function Activity() {
  const { tripId } = useParams()
  const view = useTripView(tripId)
  const { sync } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  if (!view) return <NotFound />

  const { trip, entries, payments, me, nameOf } = view
  const meId = me?.id ?? null
  const ctx = { viewerId: meId, nameOf }
  const who = (id: string) => (id === POOL_ID ? 'Pool cash' : id === meId ? 'you' : nameOf(id))

  const q = query.trim().toLowerCase()
  const matches = (e: Entry) =>
    !q || entryTitle(e, ctx).toLowerCase().includes(q) || entrySubtitle(e, ctx).toLowerCase().includes(q) || e.note.toLowerCase().includes(q)
  const days = buildFeed(entries, payments, filter, matches)
  const hasPool = trip.poolEnabled

  return (
    <Screen className="gap-5">
      <ScreenHeader
        title="Activity"
        subtitle={`${trip.name}, ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}
        backTo={`/trip/${trip.id}`}
        action={
          <IconButton
            label={searching ? 'Close search' : 'Search activity'}
            onClick={() => {
              setSearching((s) => !s)
              setQuery('')
            }}
          >
            {searching ? <X size={20} /> : <MagnifyingGlass size={20} />}
          </IconButton>
        }
      />

      {searching && (
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or who paid"
          aria-label="Search activity"
          className="h-12 w-full rounded-md bg-surface px-4 text-body text-ink shadow-card placeholder:text-ink-subtle"
        />
      )}

      <SegmentedControl
        label="Show"
        value={filter}
        onChange={setFilter}
        options={hasPool ? filters : filters.filter((f) => f.value !== 'pool')}
      />

      {days.length === 0 && (
        <Card className="px-6 py-8 text-center text-body text-ink-muted">
          {q ? `Nothing matches "${query.trim()}".` : filter === 'payments' ? 'No settle-up payments yet.' : 'Nothing here yet.'}
        </Card>
      )}

      {days.map((day) => (
        <section key={day.day}>
          <h2 className="mb-2 text-label text-ink-muted">{dayLabel(day.day)}</h2>
          <Card>
            {day.items.map((item) => {
              if (item.kind === 'entry') {
                return (
                  <EntryItem
                    key={item.entry.id}
                    entry={item.entry}
                    ctx={ctx}
                    unsynced={sync.unsynced.has(item.entry.id)}
                    onClick={() => navigate(`/trip/${trip.id}/entry/${item.entry.id}`)}
                  />
                )
              }
              if (item.kind === 'deposits') {
                const mine = item.entries.filter((e) => e.paidBy === meId).reduce((s, e) => s + e.amount, 0)
                return (
                  <ListRow
                    key={`deposits-${day.day}`}
                    onClick={() => navigate(`/trip/${trip.id}/pool`)}
                    leading={<Tile pool />}
                    trailing={
                      <>
                        <Amount value={item.total} />
                        {mine > 0 ? (
                          <Pill tone="positive">you put in {formatNumber(mine)}</Pill>
                        ) : (
                          <span className="text-caption text-ink-subtle">Deposits</span>
                        )}
                      </>
                    }
                  >
                    <span className="truncate text-body font-medium">{item.entries.length} deposits to the pool</span>
                    <span className="text-label text-ink-muted">{depositBreakdown(item.entries, nameOf)}</span>
                  </ListRow>
                )
              }
              const p = item.payment
              const from = who(p.from)
              return (
                <ListRow
                  key={p.id}
                  leading={
                    <AvatarStack
                      people={[
                        { name: nameOf(p.from), isPool: p.from === POOL_ID, isYou: p.from === meId },
                        { name: nameOf(p.to), isYou: p.to === meId },
                      ]}
                    />
                  }
                  trailing={
                    <>
                      <Amount value={p.amount} />
                      <span className="text-caption text-ink-subtle">Received</span>
                    </>
                  }
                >
                  <span className="truncate text-body font-medium">
                    {from.charAt(0).toUpperCase() + from.slice(1)} {p.from === POOL_ID ? 'to' : 'paid'} {who(p.to)}
                  </span>
                  <span className="text-label text-ink-muted">Settle-up payment</span>
                </ListRow>
              )
            })}
          </Card>
        </section>
      ))}
    </Screen>
  )
}
