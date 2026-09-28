import { CaretLeft, Copy, Plus, Trash, UserPlus } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { Amount } from '../components/Amount'
import { Avatar } from '../components/Avatar'
import { BalanceRow } from '../components/BalanceRow'
import { Button } from '../components/Button'
import { Card, SectionHeader } from '../components/Card'
import { Chip } from '../components/Chip'
import { EntryRow } from '../components/EntryRow'
import { IconButton } from '../components/IconButton'
import { PoolCard } from '../components/PoolCard'
import { SegmentedControl } from '../components/SegmentedControl'
import { Sheet } from '../components/Sheet'
import { PaymentTag, Pill, SyncTag } from '../components/Tag'
import { sampleEntries, sampleMembers, sampleTripInput, sampleViewerId } from '../data/sampleTrip'
import { computeTrip, formatBalance, formatNumber, formatRs, POOL_ID } from '../lib/money'

// Temporary page for Step 3: every building block, fed with the Swat Trip.
// Replaced by real screens in Step 4.

const totals = computeTrip(sampleTripInput)
const nameOf = (id: string) => sampleMembers.find((m) => m.id === id)?.name ?? id
const people = sampleMembers.filter((m) => m.id !== POOL_ID)
const maxAbsBalance = Math.max(...people.map((m) => Math.abs(totals.members[m.id].balance)))

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <SectionHeader title={title} />
      {children}
    </section>
  )
}

export default function BuildingBlocks() {
  const [entryType, setEntryType] = useState<'expense' | 'deposit' | 'pool'>('expense')
  const [splitMode, setSplitMode] = useState<'equal' | 'exact' | 'shares'>('equal')
  const [paidBy, setPaidBy] = useState(sampleViewerId)
  const [splitWith, setSplitWith] = useState(people.map((m) => m.id))
  const [sheetOpen, setSheetOpen] = useState(false)

  const toggleSplit = (id: string) =>
    setSplitWith((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const pool = totals.pool!
  const recent = sampleEntries.filter((e) => e.entry.type !== 'handover' && e.entry.type !== 'deposit').slice(-4).reverse()

  return (
    <main className="mx-auto flex max-w-[430px] flex-col gap-6 px-4 pt-6 pb-16">
      <header className="flex items-center gap-3">
        <IconButton label="Back">
          <CaretLeft size={20} />
        </IconButton>
        <div className="flex flex-1 flex-col">
          <h1 className="text-title">Building blocks</h1>
          <span className="text-label text-ink-muted">Step 3 preview, Swat Trip data</span>
        </div>
        <IconButton label="Invite friends">
          <UserPlus size={20} />
        </IconButton>
      </header>

      <Section title="Pool card">
        <PoolCard
          left={pool.left}
          collected={pool.collected}
          spent={pool.spent}
          shortBy={pool.shortBy}
          holderName={nameOf(pool.holder)}
          holderIsYou={pool.holder === sampleViewerId}
          onDetails={() => {}}
          onDeposit={() => {}}
        />
      </Section>

      <section>
        <SectionHeader title="Balances" aside={<span className="tabular-nums">Trip total {formatRs(totals.totalShares)}</span>} />
        <Card>
          {people.map((m) => {
            const t = totals.members[m.id]
            return (
              <BalanceRow
                key={m.id}
                name={m.name}
                isYou={m.id === sampleViewerId}
                paid={t.paid}
                share={t.share}
                balance={t.balance}
                maxAbsBalance={maxAbsBalance}
                onClick={() => {}}
              />
            )
          })}
        </Card>
      </section>

      <section>
        <SectionHeader title="Recent" aside={<a className="text-accent" href="#">See all</a>} />
        <Card>
          {recent.map(({ entry, title, category }) => {
            if (entry.type === 'pool_spend') {
              return (
                <EntryRow
                  key={title}
                  title={title}
                  subtitle={`Pool, spent by ${nameOf(entry.spentBy ?? '')}`}
                  amount={entry.amount}
                  pool
                  detail={<span className="text-caption text-ink-subtle">Pool</span>}
                  onClick={() => {}}
                />
              )
            }
            if (entry.type !== 'expense') return null
            const yourShare = entry.shares.find((s) => s.memberId === sampleViewerId)?.share ?? 0
            const youPaid = entry.paidBy === sampleViewerId
            const lent = youPaid ? entry.amount - yourShare : 0
            return (
              <EntryRow
                key={title}
                title={title}
                subtitle={`${youPaid ? 'You' : nameOf(entry.paidBy)} paid, ${entry.shares.length} ways`}
                amount={entry.amount}
                category={category}
                detail={
                  youPaid ? (
                    <Pill tone="positive">you lent {formatNumber(lent)}</Pill>
                  ) : (
                    <Pill tone="negative">you owe {formatNumber(yourShare)}</Pill>
                  )
                }
                onClick={() => {}}
              />
            )
          })}
          <EntryRow title="Chai at Madyan" subtitle="You paid, 4 ways" amount={48000} category="food" unsynced />
        </Card>
      </section>

      <Section title="Buttons">
        <div className="flex flex-col gap-3">
          <Button variant="primary" fullWidth>
            Save expense
          </Button>
          <Button fullWidth>Not yet</Button>
          <Button variant="destructive" fullWidth icon={<Trash size={20} />}>
            Delete entry
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Mark as received</Button>
            <Button size="sm" variant="primary">
              Pay now
            </Button>
            <Button size="sm" variant="raised" icon={<Copy size={16} />}>
              Copy
            </Button>
            <Button size="sm" disabled>
              ✓ Paid
            </Button>
          </div>
          <div className="flex gap-3">
            <IconButton label="Add">
              <Plus size={20} />
            </IconButton>
            <IconButton label="Add" variant="sunken">
              <Plus size={20} />
            </IconButton>
          </div>
        </div>
      </Section>

      <Section title="Segmented controls">
        <div className="flex flex-col gap-3">
          <SegmentedControl
            label="Entry type"
            value={entryType}
            onChange={setEntryType}
            options={[
              { value: 'expense', label: 'Expense' },
              { value: 'deposit', label: 'Deposit' },
              { value: 'pool', label: 'From pool' },
            ]}
          />
          <SegmentedControl
            label="Split mode"
            value={splitMode}
            onChange={setSplitMode}
            options={[
              { value: 'equal', label: 'Equally' },
              { value: 'exact', label: 'Exact amounts' },
              { value: 'shares', label: 'Shares' },
            ]}
          />
        </div>
      </Section>

      <Section title="Chips">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {people.slice(0, 2).map((m) => (
              <Chip
                key={m.id}
                selected={paidBy === m.id}
                onClick={() => setPaidBy(m.id)}
                leading={<Avatar name={m.name} size="sm" />}
              >
                {m.id === sampleViewerId ? 'You' : m.name}
              </Chip>
            ))}
            <Chip selected={paidBy === POOL_ID} onClick={() => setPaidBy(POOL_ID)} leading={<Avatar name="Pool" size="sm" isPool />}>
              Pool
            </Chip>
          </div>
          <div className="flex flex-wrap gap-2">
            {people.map((m) => (
              <Chip
                key={m.id}
                selected={splitWith.includes(m.id)}
                onClick={() => toggleSplit(m.id)}
                leading={<Avatar name={m.name} size="sm" />}
              >
                {m.name}
              </Chip>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Avatars and tags">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Avatar name="Tayyab" isYou />
            <Avatar name="Taha" />
            <Avatar name="Ahmed" />
            <Avatar name="Waiz" />
            <Avatar name="Pool" isPool />
            <Avatar name="Tayyab" size="sm" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PaymentTag status="waiting" />
            <PaymentTag status="received" />
            <SyncTag />
            <Pill tone="negative">you owe 300</Pill>
            <Pill tone="positive">you lent 1,300</Pill>
            <Pill tone="accent">Primary</Pill>
          </div>
        </div>
      </Section>

      <Section title="Amounts">
        <Card className="flex flex-col gap-2 p-4">
          <Amount value={1428000} size="hero" />
          <Amount value={327000} size="lg" />
          <Amount value={754250} kind="balance" />
          <Amount value={-79750} kind="balance" />
          <span className="text-label text-ink-muted tabular-nums">{formatBalance(-79750)}</span>
        </Card>
      </Section>

      <Section title="Bottom sheet">
        <Button variant="primary" fullWidth onClick={() => setSheetOpen(true)}>
          Open sheet
        </Button>
      </Section>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="New entry">
        <SegmentedControl
          label="Entry type"
          value={entryType}
          onChange={setEntryType}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'deposit', label: 'Deposit' },
            { value: 'pool', label: 'From pool' },
          ]}
        />
        <div className="flex items-baseline justify-center gap-2 py-2">
          <span className="text-heading text-ink-subtle">Rs</span>
          <span className="text-[40px] leading-11 font-light tracking-[-0.03em] tabular-nums">3,270</span>
        </div>
        <p className="text-center text-label text-ink-muted">Rs 817.50 each. You lent Rs 2,452.50</p>
        <Button variant="primary" fullWidth onClick={() => setSheetOpen(false)}>
          Save expense
        </Button>
      </Sheet>
    </main>
  )
}
