import { ArrowsLeftRight, Minus, Plus } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { Amount } from '../../components/Amount'
import { Avatar } from '../../components/Avatar'
import { Card, ListRow, SectionHeader } from '../../components/Card'
import { Screen, ScreenHeader } from '../../components/Screen'
import { Pill } from '../../components/Tag'
import { Tile } from '../../components/Tile'
import { useTripView, type TripView } from '../../data/tripView'
import type { Entry } from '../../data/types'
import { dayLabel, shortDate } from '../../lib/dates'
import { formatRs, type Paisa } from '../../lib/money'
import type { EntryTab } from '../entry/createEntries'
import { EntrySheet } from '../entry/EntrySheet'
import NotFound from '../NotFound'
import { HandoverSheet } from './HandoverSheet'

interface HolderSpell {
  memberId: string
  since: string
  /** How they got the cash: "collected Rs 44,000" or "received Rs 21,810 from you". */
  how: string
}

/** Who held the pool cash, newest first. The creator holds it until the first handover. */
function holderHistory(view: TripView): HolderSpell[] {
  const { entries, trip, me, nameOf } = view
  const who = (id: string) => (id === me?.id ? 'you' : nameOf(id))
  const spells: { memberId: string; since: string; received: Paisa | null; from: string | null; collected: Paisa }[] = [
    { memberId: trip.createdBy, since: entries[0]?.date ?? trip.createdAt.slice(0, 10), received: null, from: null, collected: 0 },
  ]
  for (const e of entries) {
    const current = spells[spells.length - 1]
    if (e.type === 'deposit') current.collected += e.amount
    if (e.type === 'handover') spells.push({ memberId: e.toMember!, since: e.date, received: e.amount, from: e.fromMember, collected: 0 })
  }
  return spells
    .map((s) => ({
      memberId: s.memberId,
      since: s.since,
      how:
        s.received !== null
          ? `${shortDate(s.since)}, received ${formatRs(s.received)} from ${who(s.from!)}`
          : `${shortDate(s.since)}, collected ${formatRs(s.collected)}`,
    }))
    .reverse()
}

/** Pool details (06): what went in, what was spent, and who held the cash. */
export default function PoolDetails() {
  const { tripId } = useParams()
  const view = useTripView(tripId)
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  if (!view || !view.totals.pool) return <NotFound />

  const { trip, entries, me, nameOf, members } = view
  const pool = view.totals.pool
  const meId = me?.id ?? null
  const who = (id: string | null) => (id === meId ? 'you' : id ? nameOf(id) : 'someone')
  const canEdit = me !== null && me.role !== 'viewer'
  const order = members.map((m) => m.id)

  const deposits = entries
    .filter((e) => e.type === 'deposit')
    .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount || order.indexOf(a.paidBy!) - order.indexOf(b.paidBy!))
  const spends = entries.filter((e) => e.type === 'pool_spend').reverse()
  const holders = holderHistory(view)

  const addParam = params.get('add')
  const entryTab: EntryTab = addParam === 'pool' ? 'pool' : 'deposit'
  const closeSheet = () => (location.key === 'default' ? setParams({}, { replace: true }) : navigate(-1))
  const open = (entry: Entry) => navigate(`/trip/${trip.id}/entry/${entry.id}`)

  return (
    <Screen>
      <ScreenHeader title="Pool" subtitle={trip.name} backTo={`/trip/${trip.id}`} />

      <section aria-label="Pool" className="rounded-xl bg-sunken p-1.5 shadow-pool">
        <div className="flex flex-col gap-4 rounded-[22px] bg-gradient-to-br from-pool-from to-pool-to p-5 text-on-pool">
          <span className="text-label opacity-86">Left in the pool</span>
          <div className="text-amount-hero tabular-nums">{formatRs(pool.left)}</div>
          {pool.shortBy > 0 && <div className="-mt-3 text-label">Pool is short by {formatRs(pool.shortBy)}</div>}
          <div className="grid grid-cols-2 gap-3">
            <PoolStat label="Collected" value={pool.collected} />
            <PoolStat label="Spent" value={pool.spent} />
          </div>
          <div className="flex items-center gap-2.5 rounded-md bg-white/12 p-3">
            <Avatar name={nameOf(pool.holder)} size="sm" onPool />
            <div className="flex flex-col">
              <span className="text-label">{pool.holder === meId ? "You're holding the cash" : `${nameOf(pool.holder)} is holding the cash`}</span>
              <span className="text-caption opacity-86">Since {shortDate(holders[0].since)}</span>
            </div>
          </div>
        </div>
      </section>

      {canEdit && (
        <div className="grid grid-cols-3 gap-2">
          <QuickAction icon={<Plus size={20} />} label="Deposit" onClick={() => setParams({ add: 'deposit' })} />
          <QuickAction icon={<Minus size={20} />} label="Spend" onClick={() => setParams({ add: 'pool' })} />
          <QuickAction icon={<ArrowsLeftRight size={20} />} label="Hand over" onClick={() => setParams({ handover: '1' })} />
        </div>
      )}

      <section>
        <SectionHeader title="Deposits" aside={<span className="tabular-nums">{formatRs(pool.collected)}</span>} />
        <Card>
          {deposits.length === 0 && <p className="px-4 py-5 text-body text-ink-muted">No deposits yet.</p>}
          {deposits.map((e) => (
            <ListRow
              key={e.id}
              onClick={() => open(e)}
              leading={<Avatar name={nameOf(e.paidBy!)} isYou={e.paidBy === meId} />}
              trailing={<Amount value={e.amount} />}
            >
              <span className="text-body font-medium">
                {nameOf(e.paidBy!)}
                {e.paidBy === meId && ' (you)'}
              </span>
              <span className="text-label text-ink-muted">{shortDate(e.date)}</span>
            </ListRow>
          ))}
        </Card>
      </section>

      <section>
        <SectionHeader title="Spent from the pool" aside={<span className="tabular-nums">{formatRs(pool.spent)}</span>} />
        <Card>
          {spends.length === 0 && <p className="px-4 py-5 text-body text-ink-muted">Nothing spent from the pool yet.</p>}
          {spends.map((e) => (
            <ListRow key={e.id} onClick={() => open(e)} leading={<Tile pool />} trailing={<Amount value={e.amount} />}>
              <span className="truncate text-body font-medium">{e.title}</span>
              <span className="text-label text-ink-muted">
                {dayLabel(e.date)}, spent by {who(e.spentBy)}
              </span>
            </ListRow>
          ))}
        </Card>
      </section>

      <section>
        <SectionHeader title="Who held the cash" />
        <Card>
          {holders.map((h, i) => (
            <ListRow
              key={`${h.memberId}-${i}`}
              leading={<Avatar name={nameOf(h.memberId)} isYou={h.memberId === meId} />}
              trailing={i === 0 ? <Pill tone="positive">holding now</Pill> : <span className="text-caption text-ink-subtle">handed over</span>}
            >
              <span className="text-body font-medium">
                {nameOf(h.memberId)}
                {h.memberId === meId && ' (you)'}
              </span>
              <span className="text-label text-ink-muted">{h.how}</span>
            </ListRow>
          ))}
        </Card>
        <p className="mx-1 mt-2 text-caption text-ink-subtle">Whatever is left at the end is returned during Settle up.</p>
      </section>

      <EntrySheet view={view} open={addParam !== null} tab={entryTab} onTabChange={(tab) => setParams({ add: tab }, { replace: true })} onClose={closeSheet} />
      <HandoverSheet view={view} open={params.has('handover')} onClose={closeSheet} />
    </Screen>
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

function QuickAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable flex h-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg bg-sunken text-[13px] font-semibold text-ink"
    >
      {icon}
      {label}
    </button>
  )
}

