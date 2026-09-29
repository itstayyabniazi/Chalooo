import { CaretRight, Plus, Receipt, UserPlus } from '@phosphor-icons/react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { AvatarStack } from '../components/AvatarStack'
import { BalanceRow } from '../components/BalanceRow'
import { Button } from '../components/Button'
import { Card, SectionHeader } from '../components/Card'
import { EntryItem } from '../components/EntryItem'
import { IconButton } from '../components/IconButton'
import { OfflineBanner } from '../components/OfflineBanner'
import { PoolCard } from '../components/PoolCard'
import { BottomBar, ButtonBadge, Screen, ScreenHeader } from '../components/Screen'
import { useStore } from '../data/storeContext'
import { useTripView, type TripView } from '../data/tripView'
import { momentLabel } from '../lib/dates'
import { formatRs, POOL_ID } from '../lib/money'
import type { EntryTab } from './entry/createEntries'
import { EntrySheet } from './entry/EntrySheet'
import { InviteSheet } from './invite/InviteSheet'
import NotFound from './NotFound'

export default function TripDashboard() {
  const { tripId } = useParams()
  const view = useTripView(tripId)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const { sync } = useStore()
  if (!view) return <NotFound />

  const { trip, members, entries, totals, me, nameOf } = view
  const isEmpty = entries.length === 0
  const pool = totals.pool
  const people = members.filter((m) => m.id !== POOL_ID)
  const unjoined = people.filter((m) => !m.userId)
  const maxAbsBalance = Math.max(0, ...people.map((m) => Math.abs(totals.members[m.id].balance)))
  const recent = entries.slice(-4).reverse()
  const ctx = { viewerId: me?.id ?? null, nameOf }
  const unsyncedCount = entries.filter((e) => sync.unsynced.has(e.id)).length

  // The open sheet lives in the URL (?add=deposit), so the phone's back button closes it.
  const addParam = params.get('add')
  const entryTab: EntryTab = addParam === 'deposit' || addParam === 'pool' ? addParam : 'expense'
  const canEdit = me !== null && me.role !== 'viewer'
  const openEntry = (tab: EntryTab) => setParams({ add: tab })
  // Go back if we opened the sheet ourselves; if the app was opened on this URL, just clear it.
  const closeSheet = () => (location.key === 'default' ? setParams({}, { replace: true }) : navigate(-1))
  const switchTab = (tab: EntryTab) => setParams({ add: tab }, { replace: true })

  return (
    <Screen withBottomBar>
      <ScreenHeader
        title={trip.name}
        subtitle={`${people.length} friends${isEmpty ? ', just created' : ''}`}
        backTo="/"
        backLabel="All trips"
        action={
          <IconButton label="Invite friends" onClick={() => setParams({ invite: '1' })}>
            <UserPlus size={20} />
          </IconButton>
        }
      />

      {!sync.online && <OfflineBanner unsynced={unsyncedCount} />}

      {pool &&
        (isEmpty ? (
          <EmptyPoolCard onDeposit={() => openEntry('deposit')} />
        ) : (
          <PoolCard
            left={pool.left}
            collected={pool.collected}
            spent={pool.spent}
            shortBy={pool.shortBy}
            holderName={nameOf(pool.holder)}
            holderIsYou={pool.holder === me?.id}
            onDetails={() => navigate(`/trip/${trip.id}/pool`)}
            onDeposit={canEdit ? () => openEntry('deposit') : undefined}
          />
        ))}

      {isEmpty ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-[16px] bg-sunken text-ink-muted">
            <Receipt size={28} />
          </span>
          <h2 className="text-heading">No expenses yet</h2>
          <p className="max-w-[260px] text-body text-ink-muted">
            Add the first one when someone pays. Balances show up here as soon as there is something to split.
          </p>
        </Card>
      ) : (
        <>
          <section>
            <SectionHeader
              title="Balances"
              aside={
                unsyncedCount > 0 ? (
                  <span className="text-caption text-ink-subtle">
                    Includes {unsyncedCount} unsynced {unsyncedCount === 1 ? 'entry' : 'entries'}
                  </span>
                ) : (
                  <span className="tabular-nums">Trip total {formatRs(totals.totalShares)}</span>
                )
              }
            />
            <Card>
              {people.map((m) => {
                const t = totals.members[m.id]
                return (
                  <BalanceRow
                    key={m.id}
                    name={m.name}
                    isYou={m.id === me?.id}
                    paid={t.paid}
                    share={t.share}
                    balance={t.balance}
                    maxAbsBalance={maxAbsBalance}
                  />
                )
              })}
            </Card>
          </section>

          <section>
            <SectionHeader
              title="Recent"
              aside={
                <Link to={`/trip/${trip.id}/activity`} className="text-accent">
                  See all
                </Link>
              }
            />
            <Card>
              {recent.map((e) => (
                <EntryItem
                  key={e.id}
                  entry={e}
                  ctx={ctx}
                  unsynced={sync.unsynced.has(e.id)}
                  onClick={() => navigate(`/trip/${trip.id}/entry/${e.id}`)}
                />
              ))}
            </Card>
          </section>
        </>
      )}

      {unjoined.length > 0 && <UnjoinedCard view={view} onInvite={() => setParams({ invite: '1' })} />}

      {(!sync.online || unsyncedCount > 0) && sync.syncedAt && (
        <p className="mx-1 text-caption text-ink-subtle">
          Last synced {momentLabel(sync.syncedAt)}.{unsyncedCount > 0 && ' Friends will see these entries after they sync.'}
        </p>
      )}

      <BottomBar>
        <Button className="flex-1" onClick={() => navigate(`/trip/${trip.id}/settle`)}>
          Settle up
        </Button>
        {canEdit && (
          <Button variant="primary" className="flex-[1.4]" onClick={() => openEntry('expense')}>
            Add expense
            <ButtonBadge>
              <Plus size={16} />
            </ButtonBadge>
          </Button>
        )}
      </BottomBar>

      <InviteSheet view={view} open={params.has('invite')} onClose={closeSheet} />
      <EntrySheet view={view} open={addParam !== null} tab={entryTab} onTabChange={switchTab} onClose={closeSheet} />
    </Screen>
  )
}

function EmptyPoolCard({ onDeposit }: { onDeposit: () => void }) {
  return (
    <section aria-label="Pool" className="rounded-xl bg-sunken p-1.5">
      <div className="flex flex-col gap-3 rounded-[22px] bg-gradient-to-br from-pool-from to-pool-to p-5 text-on-pool">
        <span className="text-label opacity-86">Pool balance</span>
        <div className="text-amount-hero tabular-nums">Rs 0</div>
        <span className="text-label opacity-86">Collect everyone's share up front, then spend from the pool as you go.</span>
        <Button className="h-11 self-start bg-on-pool! text-pool-from!" onClick={onDeposit}>
          Add first deposit
        </Button>
      </div>
    </section>
  )
}

function UnjoinedCard({ view, onInvite }: { view: TripView; onInvite: () => void }) {
  const unjoined = view.members.filter((m) => !m.userId)
  const n = unjoined.length
  return (
    <button type="button" onClick={onInvite} className="pressable w-full cursor-pointer text-left">
      <Card className="flex items-center gap-3 p-4">
        <AvatarStack people={unjoined.slice(0, 3).map((m) => ({ name: m.name }))} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-body font-medium">
            {n === 1 ? `${unjoined[0].name} hasn't joined` : `${n} friends haven't joined`}
          </span>
          <span className="text-label text-ink-muted">Send the invite link so they can add expenses too</span>
        </span>
        <CaretRight size={18} className="text-ink-muted" />
      </Card>
    </button>
  )
}
