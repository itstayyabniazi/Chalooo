import { Bank, DeviceMobile, Plus, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Card, ListRow } from '../../components/Card'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { IconButton } from '../../components/IconButton'
import { Screen, ScreenHeader } from '../../components/Screen'
import { Pill } from '../../components/Tag'
import { Tile } from '../../components/Tile'
import { useStore } from '../../data/storeContext'
import type { PaymentAccount } from '../../data/types'
import { accountName, formatAccountNumber } from '../../lib/accounts'
import { AddAccountSheet } from './AddAccountSheet'

/** Payment details (16): your accounts, shown to friends who owe you on Settle up. */
export default function PaymentDetails() {
  const { data, me, deletePaymentAccount } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [deleting, setDeleting] = useState<PaymentAccount | null>(null)
  const accounts = data.paymentAccounts
    .filter((a) => a.userId === me.id)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
  const closeAdd = () => (location.key === 'default' ? setParams({}, { replace: true }) : navigate(-1))

  return (
    <Screen className="gap-5">
      <ScreenHeader title="Payment details" subtitle="How friends pay you" backTo="/profile" />

      {accounts.length > 0 ? (
        <Card>
          {accounts.map((a) => (
            <ListRow
              key={a.id}
              align="start"
              leading={<Tile icon={a.kind === 'bank' ? Bank : DeviceMobile} />}
              trailing={
                <IconButton label={`Delete ${accountName(a)} account`} variant="sunken" className="text-negative" onClick={() => setDeleting(a)}>
                  <Trash size={20} />
                </IconButton>
              }
            >
              <span className="inline-flex items-center gap-2 text-body font-medium">
                {accountName(a)}
                {a.isPrimary && <Pill tone="accent">Primary</Pill>}
              </span>
              <span className="text-label text-ink-muted">{a.accountTitle}</span>
              <span className="text-label tracking-[0.02em] tabular-nums">{formatAccountNumber(a)}</span>
            </ListRow>
          ))}
        </Card>
      ) : (
        <Card className="px-6 py-8 text-center">
          <h2 className="text-heading">No accounts yet</h2>
          <p className="mt-2 text-body text-ink-muted">Add one so friends know where to send money when they owe you.</p>
        </Card>
      )}

      <p className="mx-1 -mt-2 text-caption text-ink-subtle">
        Friends only see these when they owe you money, on the Settle up screen. Delete an account and add the new one to change it.
      </p>

      <button
        type="button"
        onClick={() => setParams({ add: '1' })}
        className="pressable flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong p-4 text-accent"
      >
        <span className="grid size-10 place-items-center rounded-[12px] bg-accent-soft text-accent" aria-hidden="true">
          <Plus size={20} />
        </span>
        <span className="text-body font-semibold">Add payment account</span>
      </button>

      <AddAccountSheet open={params.has('add')} onClose={closeAdd} />
      <ConfirmSheet
        open={deleting !== null}
        title={deleting ? `Delete ${accountName(deleting)}?` : 'Delete account?'}
        message="Friends won't see it on Settle up any more. You can add it again later."
        confirmLabel="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deletePaymentAccount(deleting.id)
          setDeleting(null)
        }}
      />
    </Screen>
  )
}
