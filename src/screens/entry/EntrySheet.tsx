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
import type { Entry } from '../../data/types'
import { buildSplit, expenseSummary, poolSpendSummary, type SplitDraft } from '../../lib/entryForm'
import { formatRs, parseRupees, POOL_ID } from '../../lib/money'
import { createEntries, editedEntry, paisaToTyped } from './createEntries'
import { SplitEditor } from './SplitEditor'

interface EntrySheetProps {
  view: TripView
  open: boolean
  tab: EntryTab
  onTabChange: (tab: EntryTab) => void
  onClose: () => void
  /** Editing an existing entry instead of adding one. */
  editing?: Entry | null
}

const tabOf = (e: Entry): EntryTab => (e.type === 'deposit' ? 'deposit' : e.type === 'pool_spend' ? 'pool' : 'expense')
const editTitles: Record<EntryTab, string> = { expense: 'Edit expense', deposit: 'Edit deposit', pool: 'Edit pool spend' }

/** "New entry" sheet: Expense (03), Deposit (14) and From pool (15). Also used to edit an entry. */
export function EntrySheet({ view, open, tab, onTabChange, onClose, editing = null }: EntrySheetProps) {
  const poolEnabled = view.trip.poolEnabled
  // A new form each time the sheet opens, but kept while it slides away.
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSession((n) => n + 1)
  }
  return (
    <Sheet open={open} onClose={onClose} title={editing ? editTitles[tabOf(editing)] : poolEnabled ? 'New entry' : 'New expense'}>
      <EntryForm
        key={session}
        view={view}
        tab={editing ? tabOf(editing) : poolEnabled ? tab : 'expense'}
        onTabChange={onTabChange}
        onSaved={onClose}
        editing={editing}
      />
    </Sheet>
  )
}

interface EntryFormProps {
  view: TripView
  tab: EntryTab
  onTabChange: (tab: EntryTab) => void
  onSaved: () => void
  editing: Entry | null
}

/** The split controls' starting state: everyone equally, or the entry being edited. */
function initialDraft(memberOrder: string[], editing: Entry | null, defaultMode: SplitDraft['mode']): SplitDraft {
  const draft: SplitDraft = {
    mode: editing ? 'equal' : defaultMode,
    selected: memberOrder,
    exact: {},
    weights: Object.fromEntries(memberOrder.map((id) => [id, 1])),
  }
  const split = editing?.split
  if (!split) return draft
  if (split.mode === 'equal') return { ...draft, selected: split.members }
  if (split.mode === 'exact') {
    return { ...draft, mode: 'exact', exact: Object.fromEntries(split.amounts.map((a) => [a.memberId, paisaToTyped(a.amount)])) }
  }
  return {
    ...draft,
    mode: 'shares',
    weights: Object.fromEntries(memberOrder.map((id) => [id, split.weights.find((w) => w.memberId === id)?.weight ?? 0])),
  }
}

function EntryForm({ view, tab, onTabChange, onSaved, editing }: EntryFormProps) {
  const { me: user, addEntry, updateEntry, preferences } = useStore()
  const { trip, members, me, nameOf, totals } = view
  const pool = totals.pool
  const people = members.map((m) => ({ id: m.id, name: m.name, isYou: m.id === me?.id }))
  const memberOrder = people.map((p) => p.id)
  const holder = pool?.holder ?? trip.createdBy

  // Shared by all tabs, so switching tabs keeps what was typed.
  const [amountText, setAmountText] = useState(editing ? paisaToTyped(editing.amount) : '')
  const [title, setTitle] = useState(editing?.type === 'deposit' ? '' : (editing?.title ?? ''))
  const [note, setNote] = useState(editing?.note ?? '')
  const [paidBy, setPaidBy] = useState(editing?.paidBy ?? me?.id ?? memberOrder[0])
  const [depositor, setDepositor] = useState(editing?.paidBy ?? me?.id ?? memberOrder[0])
  const [cashWith, setCashWith] = useState(holder)
  const [spentBy, setSpentBy] = useState(editing?.spentBy ?? holder)
  const [draft, setDraft] = useState<SplitDraft>(() => initialDraft(memberOrder, editing, preferences.defaultSplit))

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

  const saveLabel = editing ? 'Save changes' : { expense: 'Save expense', deposit: 'Save deposit', pool: 'Save pool spend' }[tab]

  function save() {
    if (problem || amount === null) return
    const form = {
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
      handover: !editing && tab === 'deposit' && cashWith !== holder ? { from: holder, to: cashWith, poolLeft: pool?.left ?? 0 } : null,
    }
    if (editing) updateEntry(editedEntry(editing, form))
    else createEntries(form).forEach(addEntry)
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
      {trip.poolEnabled && !editing && (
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
          {!editing && (
          <FieldGroup
            label="Who has the cash now"
            aside={<span className="text-caption text-ink-subtle">{holder === me?.id ? "You're" : `${nameOf(holder)} is`} holding the pool</span>}
          >
            {personChips(cashWith, setCashWith)}
          </FieldGroup>
          )}
          <TextField
            label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder='Optional, like "Top-up for day 4"'
          />
          {pool && amount !== null && !editing && (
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
