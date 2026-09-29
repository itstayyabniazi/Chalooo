import { useState } from 'react'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { SegmentedControl } from '../../components/SegmentedControl'
import { Sheet } from '../../components/Sheet'
import { Switch } from '../../components/Switch'
import { useStore } from '../../data/storeContext'
import type { PaymentAccount } from '../../data/types'
import { checkAccount } from '../../lib/accounts'

type Kind = PaymentAccount['kind']

/** Add payment account (17): Easypaisa, another mobile wallet, or a bank. */
export function AddAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Add payment account">
      {open && <AddAccountForm onSaved={onClose} />}
    </Sheet>
  )
}

function AddAccountForm({ onSaved }: { onSaved: () => void }) {
  const { me, data, addPaymentAccount } = useStore()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const hasAccounts = data.paymentAccounts.some((a) => a.userId === me.id)
  const [kind, setKind] = useState<Kind>('easypaisa')
  const [accountTitle, setAccountTitle] = useState(me.displayName)
  const [number, setNumber] = useState('')
  const [bankName, setBankName] = useState('')
  // Your first account is primary automatically.
  const [isPrimary, setIsPrimary] = useState(!hasAccounts)
  const [showErrors, setShowErrors] = useState(false)

  const check = checkAccount({ kind, accountTitle, number, bankName })

  async function save() {
    if (!check.ok) {
      setShowErrors(true)
      return
    }
    setSaving(true)
    const result = await addPaymentAccount({
      kind,
      accountTitle: check.accountTitle,
      numberOrIban: check.numberOrIban,
      bankName: check.bankName,
      isPrimary: isPrimary || !hasAccounts,
    })
    setSaving(false)
    if (result.ok) onSaved()
    else setSaveError(result.error)
  }

  return (
    <>
      <SegmentedControl
        label="Account type"
        value={kind}
        onChange={(k) => {
          setKind(k)
          setBankName('') // bank and wallet names share this field; start fresh
        }}
        options={[
          { value: 'easypaisa', label: 'Easypaisa' },
          { value: 'wallet', label: 'Other wallet' },
          { value: 'bank', label: 'Bank' },
        ]}
      />
      {kind === 'wallet' && (
        <TextField
          label="Wallet name"
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
          placeholder="JazzCash, SadaPay, NayaPay…"
          autoCapitalize="words"
        />
      )}
      <TextField label="Account title" value={accountTitle} onChange={(e) => setAccountTitle(e.target.value)} autoComplete="name" />
      {kind === 'bank' ? (
        <>
          <TextField label="Bank name" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Meezan Bank" />
          <TextField
            label="Account number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="At least 13 digits"
            inputMode="numeric"
            className="tracking-[0.02em] tabular-nums"
          />
        </>
      ) : (
        <>
          <TextField
            label="Mobile number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="03XX XXXXXXX"
            inputMode="tel"
            autoComplete="tel"
            className="tracking-[0.02em] tabular-nums"
          />
          <p className="mx-1 -mt-2 text-caption text-ink-subtle">For a bank, you'll enter the bank name and account number instead.</p>
        </>
      )}
      <div className="flex items-center justify-between gap-3 py-1">
        <div className="flex flex-col gap-0.5">
          <span className="text-body font-medium">Make this my primary account</span>
          <span className="text-label text-ink-muted">{hasAccounts ? 'Shown first to friends' : 'Your first account is always primary'}</span>
        </div>
        <Switch checked={isPrimary || !hasAccounts} onChange={setIsPrimary} label="Make primary" disabled={!hasAccounts} />
      </div>
      {((showErrors && !check.ok) || saveError) && (
        <p role="alert" className="text-center text-label text-negative">
          {showErrors && !check.ok ? check.reason : saveError}
        </p>
      )}
      <Button variant="primary" fullWidth disabled={saving} onClick={save}>
        {saving ? 'Saving…' : 'Save account'}
      </Button>
    </>
  )
}
