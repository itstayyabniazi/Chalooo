import { ArrowsLeftRight } from '@phosphor-icons/react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Amount } from '../../components/Amount'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Card, ListRow, SectionHeader } from '../../components/Card'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { BottomBar, Screen, ScreenHeader } from '../../components/Screen'
import { Pill } from '../../components/Tag'
import { Tile } from '../../components/Tile'
import { useStore } from '../../data/storeContext'
import { useTripView } from '../../data/tripView'
import type { Entry } from '../../data/types'
import { categories } from '../../lib/categories'
import { momentLabel } from '../../lib/dates'
import { viewerEffect } from '../../lib/describe'
import { eachLabel } from '../../lib/entryForm'
import { entryHistory } from '../../lib/history'
import { formatRs, POOL_ID } from '../../lib/money'
import NotFound from '../NotFound'
import { CategorySheet } from './CategorySheet'
import { EntrySheet } from './EntrySheet'

const typeLabel: Record<Entry['type'], string> = {
  expense: 'Expense',
  pool_spend: 'Pool spend',
  deposit: 'Deposit',
  handover: 'Cash handover',
}

/** Entry details (08): amount, who paid, category, the split, and edit history. */
export default function EntryDetails() {
  const { tripId, entryId } = useParams()
  const view = useTripView(tripId)
  const { data, updateEntry, deleteEntry } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [sheet, setSheet] = useState<'edit' | 'category' | 'delete' | null>(null)

  const entry = view?.entries.find((e) => e.id === entryId)
  if (!view || !entry) return <NotFound />

  const { trip, me, members, nameOf } = view
  const meId = me?.id ?? null
  const who = (id: string | null) => (id === meId ? 'you' : id ? nameOf(id) : 'someone')
  const Who = (id: string | null) => (id === meId ? 'You' : who(id))
  const canEdit = me !== null && me.role !== 'viewer'
  const effect = viewerEffect(entry, meId)
  const back = () => (location.key === 'default' ? navigate(`/trip/${trip.id}`) : navigate(-1))

  // Activity log rows name users; show them by their name in this trip.
  const nameOfUser = (userId: string) => {
    const m = members.find((x) => x.userId === userId)
    return m?.id === meId ? 'You' : (m?.name ?? 'Someone')
  }
  const history = entryHistory(entry, data.activityLog, (id) => Who(id))

  const { icon: CategoryIcon, label: categoryLabel } = categories[entry.category]
  const hasSplit = entry.type === 'expense' || entry.type === 'pool_spend'
  const editLabel = { expense: 'Edit expense', pool_spend: 'Edit pool spend', deposit: 'Edit deposit', handover: '' }[entry.type]

  return (
    <Screen withBottomBar={canEdit}>
      <ScreenHeader title={typeLabel[entry.type]} subtitle={trip.name} onBack={back} />

      <div className="flex flex-col items-center gap-2 pt-2 pb-1 text-center">
        <span className="grid size-14 place-items-center rounded-[16px] bg-sunken text-ink-muted" aria-hidden="true">
          {entry.type === 'handover' ? <ArrowsLeftRight size={28} /> : <CategoryIcon size={28} />}
        </span>
        <h2 className="mt-2 text-heading">{entry.type === 'deposit' ? 'Deposit to the pool' : entry.type === 'handover' ? `Cash handed to ${who(entry.toMember)}` : entry.title}</h2>
        <Amount value={entry.amount} size="hero" />
        <span className="text-label text-ink-muted">{momentLabel(entry.createdAt)}</span>
        {effect.kind === 'lent' && <Pill tone="positive" className="mt-1">You lent {formatRs(effect.amount)}</Pill>}
        {effect.kind === 'owe' && <Pill tone="negative" className="mt-1">You owe {formatRs(effect.amount)}</Pill>}
        {effect.kind === 'deposit' && entry.paidBy === meId && <Pill tone="positive" className="mt-1">You put in {formatRs(entry.amount)}</Pill>}
      </div>

      <Card>
        {entry.type === 'expense' && (
          <ListRow leading={<Avatar name={nameOf(entry.paidBy!)} isYou={entry.paidBy === meId} />}>
            <span className="text-body font-medium">Paid by {who(entry.paidBy)}</span>
            <span className="text-label text-ink-muted">{entry.paidBy === meId ? 'From your own money' : 'From their own money'}</span>
          </ListRow>
        )}
        {entry.type === 'pool_spend' && (
          <ListRow leading={<Avatar name="Pool" isPool />}>
            <span className="text-body font-medium">Paid from the pool</span>
            <span className="text-label text-ink-muted">Spent by {who(entry.spentBy)}</span>
          </ListRow>
        )}
        {entry.type === 'deposit' && (
          <ListRow leading={<Avatar name={nameOf(entry.paidBy!)} isYou={entry.paidBy === meId} />}>
            <span className="text-body font-medium">Put in by {who(entry.paidBy)}</span>
            <span className="text-label text-ink-muted">Into the pool</span>
          </ListRow>
        )}
        {entry.type === 'handover' && (
          <ListRow leading={<Avatar name={nameOf(entry.toMember!)} isYou={entry.toMember === meId} />}>
            <span className="text-body font-medium">{Who(entry.toMember)} got the pool cash</span>
            <span className="text-label text-ink-muted">From {who(entry.fromMember)}. Balances don't change.</span>
          </ListRow>
        )}
        {hasSplit && (
          <ListRow
            leading={<Tile icon={CategoryIcon} />}
            trailing={
              canEdit && (
                <Button size="sm" onClick={() => setSheet('category')}>
                  Change
                </Button>
              )
            }
          >
            <span className="text-body font-medium">{categoryLabel}</span>
            <span className="text-label text-ink-muted">Category</span>
          </ListRow>
        )}
        {entry.note && (
          <ListRow>
            <span className="text-body">{entry.note}</span>
            <span className="text-label text-ink-muted">Note</span>
          </ListRow>
        )}
      </Card>

      {hasSplit && <SplitSection entry={entry} meId={meId} nameOf={nameOf} />}

      <section>
        <SectionHeader title="History" />
        <Card>
          {history.map((line) => {
            const actor = nameOfUser(line.actorUserId)
            const actorMember = members.find((m) => m.userId === line.actorUserId)
            return (
              <ListRow key={line.id} leading={<Avatar name={actorMember?.name ?? actor} isYou={actorMember?.id === meId} />}>
                <span className="text-body font-medium">
                  {actor} {line.what}
                </span>
                <span className="text-label text-ink-muted">{line.detail}</span>
              </ListRow>
            )
          })}
        </Card>
      </section>

      {canEdit && (
        <BottomBar>
          <Button variant="destructive" className="flex-1" onClick={() => setSheet('delete')}>
            Delete
          </Button>
          {entry.type !== 'handover' && (
            <Button variant="primary" className="flex-[1.4]" onClick={() => setSheet('edit')}>
              {editLabel}
            </Button>
          )}
        </BottomBar>
      )}

      <EntrySheet view={view} open={sheet === 'edit'} tab="expense" onTabChange={() => {}} onClose={() => setSheet(null)} editing={entry} />
      <CategorySheet
        open={sheet === 'category'}
        value={entry.category}
        onClose={() => setSheet(null)}
        onPick={(category) => {
          if (category !== entry.category) updateEntry({ ...entry, category, updatedAt: new Date().toISOString() })
          setSheet(null)
        }}
      />
      <ConfirmSheet
        open={sheet === 'delete'}
        title={`Delete this ${typeLabel[entry.type].toLowerCase()}?`}
        message="It comes off everyone's balances straight away. The history keeps a record that it was deleted."
        confirmLabel="Delete"
        onClose={() => setSheet(null)}
        onConfirm={() => {
          deleteEntry(entry.id)
          navigate(`/trip/${trip.id}`, { replace: true })
        }}
      />
    </Screen>
  )
}

function SplitSection({ entry, meId, nameOf }: { entry: Entry; meId: string | null; nameOf: (id: string) => string }) {
  const split = entry.split
  const n = entry.shares.length
  const heading =
    split?.mode === 'exact' ? 'Split by exact amounts' : split?.mode === 'shares' ? 'Split by shares' : `Split equally, ${n} ${n === 1 ? 'way' : 'ways'}`
  const payer = entry.type === 'expense' ? entry.paidBy : null

  const line = (memberId: string, share: number) => {
    if (entry.type === 'pool_spend') return 'from the pool'
    if (memberId === payer) return `paid ${formatRs(entry.amount)}`
    if (payer === meId) return `owes you ${formatRs(share)}`
    if (memberId === meId) return `you owe ${nameOf(payer!)} ${formatRs(share)}`
    return `owes ${nameOf(payer!)} ${formatRs(share)}`
  }
  const weightOf = (id: string) => (split?.mode === 'shares' ? split.weights.find((w) => w.memberId === id)?.weight : undefined)

  return (
    <section>
      <SectionHeader title={heading} aside={<span className="tabular-nums">{eachLabel(entry.shares) ?? formatRs(entry.amount)}</span>} />
      <Card>
        {entry.shares.map((s) => {
          const w = weightOf(s.memberId)
          return (
            <ListRow
              key={s.memberId}
              leading={<Avatar name={s.memberId === POOL_ID ? 'Pool' : nameOf(s.memberId)} isYou={s.memberId === meId} />}
              trailing={<Amount value={s.share} />}
            >
              <span className="text-body font-medium">
                {nameOf(s.memberId)}
                {s.memberId === meId && ' (you)'}
              </span>
              <span className="text-label text-ink-muted">
                {w !== undefined && `${w} ${w === 1 ? 'share' : 'shares'}, `}
                {line(s.memberId, s.share)}
              </span>
            </ListRow>
          )
        })}
      </Card>
    </section>
  )
}
