import { useState } from 'react'
import { AmountInput } from '../../components/AmountInput'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Chip } from '../../components/Chip'
import { FieldGroup, TextField } from '../../components/Field'
import { InfoNote } from '../../components/InfoNote'
import { SegmentedControl } from '../../components/SegmentedControl'
import type { EntryTab } from './createEntries'
import { Sheet } from '../../components/Sheet'
import { useStore } from '../../data/storeContext'
import type { TripView } from '../../data/tripView'
import { buildSplit, expenseSummary, poolSpendSummary, type SplitDraft } from '../../lib/entryForm'
import { formatRs, parseRupees, POOL_ID } from '../../lib/money'
import { createEntries } from './createEntries'
import { SplitEditor } from './SplitEditor'

interface EntrySheetProps {
  view: TripView
  open: boolean
  tab: EntryTab
  onTabChange: (tab: EntryTab) => void
  onClose: () => void
}

/** "New entry" sheet: Expense (03), Deposit (14) and From pool (15). */
export function EntrySheet({ view, open, tab, onTabChange, onClose }: EntrySheetProps) {
  const poolEnabled = view.trip.poolEnabled
  // A new form each time the sheet opens, but kept while it slides away.
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSession((n) => n + 1)
  }
  return (
    <Sheet open={open} onClose={onClose} title={poolEnabled ? 'New entry' : 'New expense'}>
      <EntryForm key={session} view={view} tab={poolEnabled ? tab : 'expense'} onTabChange={onTabChange} onSaved={onClose} />
    </Sheet>
  )
}

interface EntryFormProps {
  view: TripView
  tab: EntryTab
  onTabChange: (tab: EntryTab) => void
  onSaved: () => void
}

function EntryForm({ view, tab, onTabChange, onSaved }: EntryFormProps) {
  const { me: user, addEntry } = useStore()
  const { trip, members, me, nameOf, totals } = view
  const pool = totals.pool
  const people = members.map((m) => ({ id: m.id, name: m.name, isYou: m.id === me?.id }))
  const memberOrder = people.map((p) => p.id)
  const holder = pool?.holder ?? trip.createdBy

  // Shared by all tabs, so switching tabs keeps what was typed.
  const [amountText, setAmountText] = useState('')
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [paidBy, setPaidBy] = useState(me?.id ?? memberOrder[0])
  const [depositor, setDepositor] = useState(me?.id ?? memberOrder[0])
  const [cashWith, setCashWith] = useState(holder)
  const [spentBy, setSpentBy] = useState(holder)
  const [draft, setDraft] = useState<SplitDraft>({
    mode: 'equal',
    selected: memberOrder,
    exact: {},
    weights: Object.fromEntries(memberOrder.map((id) => [id, 1])),
  })

  const amount = parseRupees(amountText)
  const needsSplit = tab !== 'deposit'
  const split = buildSplit(amount, draft, memberOrder, nameOf)

  // What stops saving, in the order someone fills the form.
  const problem =
    amount === null
      ? 'Enter an amount'
      : needsSplit && title.trim() === ''
        ? 'Add what it was for'
        : needsSplit && !split.ok
          ? split.reason
          : null

  const saveLabel = { expense: 'Save expense', deposit: 'Save deposit', pool: 'Save pool spend' }[tab]

  function save() {
    if (problem || amount === null) return
    const entries = createEntries({
      tab,
      tripId: trip.id,
      userId: user.id,
      amount,
      title,
      note,
      paidBy,
      depositor,
      spentBy,
      split: split.ok ? split : null,
      handover: tab === 'deposit' && cashWith !== holder ? { from: holder, to: cashWith, poolLeft: pool?.left ?? 0 } : null,
    })
    entries.forEach(addEntry)
    onSaved()
  }

  const personChips = (selected: string, onPick: (id: string) => void, extraPool = false) => (
    <div className="flex flex-wrap gap-2">
      {people.map((p) => (
        <Chip key={p.id} selected={selected === p.id} onClick={() => onPick(p.id)} leading={<Avatar name={p.name} size="sm" />}>
          {p.isYou ? 'You' : p.name}
        </Chip>
      ))}
      {extraPool && (
        <Chip selected={false} onClick={() => onPick(POOL_ID)} leading={<Avatar name="Pool" size="sm" isPool />}>
          Pool
        </Chip>
      )}
    </div>
  )

  return (
    <>
      {trip.poolEnabled && (
        <SegmentedControl
          label="Entry type"
          value={tab}
          onChange={onTabChange}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'deposit', label: 'Deposit' },
            { value: 'pool', label: 'From pool' },
          ]}
        />
      )}

      <AmountInput value={amountText} onChange={setAmountText} aria-label="Amount in rupees" autoFocus />

      {tab === 'deposit' ? (
        <>
          <FieldGroup label="Who put money in">{personChips(depositor, setDepositor)}</FieldGroup>
          <FieldGroup
            label="Who has the cash now"
            aside={<span className="text-caption text-ink-subtle">{holder === me?.id ? "You're" : `${nameOf(holder)} is`} holding the pool</span>}
          >
            {personChips(cashWith, setCashWith)}
          </FieldGroup>
          <TextField
            label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder='Optional, like "Top-up for day 4"'
          />
          {pool && amount !== null && (
            <InfoNote pool>
              Pool goes from {formatRs(pool.left)} to {formatRs(pool.left + amount)}
            </InfoNote>
          )}
        </>
      ) : (
        <>
          <TextField
            label="What for"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={tab === 'pool' ? 'Chairlift, Malam Jabba' : 'Dinner at Marghazar'}
            autoCapitalize="sentences"
          />
          {tab === 'expense' ? (
            <FieldGroup label="Paid by">
              {/* Picking Pool means the money came from the pool: switch tabs. */}
              {personChips(paidBy, (id) => (id === POOL_ID ? onTabChange('pool') : setPaidBy(id)), trip.poolEnabled)}
            </FieldGroup>
          ) : (
            <FieldGroup label="Who spent it">{personChips(spentBy, setSpentBy)}</FieldGroup>
          )}
          <SplitEditor people={people} draft={draft} onChange={setDraft} />
          {amount !== null && split.ok &&
            (tab === 'pool' && pool ? (
              <InfoNote pool>{poolSpendSummary(amount, split.shares, pool.left)}</InfoNote>
            ) : (
              <p className="text-center text-label text-ink-muted tabular-nums">
                {expenseSummary(amount, split.shares, paidBy, me?.id ?? null, nameOf)}
              </p>
            ))}
        </>
      )}

      <Button variant="primary" fullWidth disabled={problem !== null} onClick={save}>
        {problem ?? saveLabel}
      </Button>
    </>
  )
}
