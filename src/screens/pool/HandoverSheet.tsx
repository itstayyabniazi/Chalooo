import { useState } from 'react'
import { AmountInput } from '../../components/AmountInput'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Chip } from '../../components/Chip'
import { FieldGroup, TextField } from '../../components/Field'
import { InfoNote } from '../../components/InfoNote'
import { Sheet } from '../../components/Sheet'
import { useStore } from '../../data/storeContext'
import type { TripView } from '../../data/tripView'
import { parseRupees } from '../../lib/money'
import { createHandover, paisaToTyped } from '../entry/createEntries'

interface HandoverSheetProps {
  view: TripView
  open: boolean
  onClose: () => void
}

/** Records pool cash moving from the current holder to someone else. Balances don't change. */
export function HandoverSheet({ view, open, onClose }: HandoverSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Hand over pool cash">
      {open && <HandoverForm view={view} onSaved={onClose} />}
    </Sheet>
  )
}

function HandoverForm({ view, onSaved }: { view: TripView; onSaved: () => void }) {
  const { me: user, addEntry } = useStore()
  const { trip, members, me, nameOf, totals } = view
  const holder = totals.pool?.holder ?? trip.createdBy
  const others = members.filter((m) => m.id !== holder)
  const [to, setTo] = useState<string | null>(null)
  const [amountText, setAmountText] = useState(paisaToTyped(totals.pool?.left ?? 0))
  const [note, setNote] = useState('')
  const amount = parseRupees(amountText)
  const holderName = holder === me?.id ? 'You' : nameOf(holder)

  const problem = amount === null ? 'Enter the amount handed over' : to === null ? 'Pick who has the cash now' : null

  function save() {
    if (problem || amount === null || to === null) return
    addEntry(createHandover({ tripId: trip.id, userId: user.id, from: holder, to, amount, note }))
    onSaved()
  }

  return (
    <>
      <InfoNote pool>
        {holderName} {holder === me?.id ? 'are' : 'is'} holding the pool cash now
      </InfoNote>
      <AmountInput value={amountText} onChange={setAmountText} aria-label="Amount handed over, in rupees" />
      <FieldGroup label="Who has the cash now">
        <div className="flex flex-wrap gap-2">
          {others.map((m) => (
            <Chip key={m.id} selected={to === m.id} onClick={() => setTo(m.id)} leading={<Avatar name={m.name} size="sm" />}>
              {m.id === me?.id ? 'You' : m.name}
            </Chip>
          ))}
        </div>
      </FieldGroup>
      <TextField label="Note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
      <p className="mx-1 text-caption text-ink-subtle">This only records who is holding the cash. Nobody's balance changes.</p>
      <Button variant="primary" fullWidth disabled={problem !== null} onClick={save}>
        {problem ?? 'Save handover'}
      </Button>
    </>
  )
}
