import { Bank, DeviceMobile } from '@phosphor-icons/react'
import { Button } from '../../components/Button'
import { ListRow } from '../../components/Card'
import { CopyButton } from '../../components/CopyButton'
import { Sheet } from '../../components/Sheet'
import { Pill } from '../../components/Tag'
import { Tile } from '../../components/Tile'
import { receiverActor, type SettleRow } from '../../data/settleRows'
import { useStore } from '../../data/storeContext'
import type { TripView } from '../../data/tripView'
import { accountName, formatAccountNumber } from '../../lib/accounts'
import { formatRs } from '../../lib/money'

interface PaySheetProps {
  view: TripView
  row: SettleRow | null
  onClose: () => void
  onSent: (row: SettleRow) => void
}

/** Pay now (19): the amount and the receiver's accounts, each with Copy. */
export function PaySheet({ view, row, onClose, onSent }: PaySheetProps) {
  const { data } = useStore()
  // Money for the pool goes to whoever is holding the pool cash.
  const receiver = row ? view.members.find((m) => m.id === receiverActor(row, view)) : undefined
  const name = receiver?.name ?? 'them'
  const accounts = data.paymentAccounts
    .filter((a) => receiver?.userId && a.userId === receiver.userId)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
  const alreadySent = row?.status === 'sent'

  return (
    <Sheet open={row !== null} onClose={onClose} title={`Pay ${name}`}>
      {row && (
        <>
          <div className="flex items-center justify-between gap-3 rounded-md bg-sunken px-4 py-3">
            <div className="flex flex-col">
              <span className="text-label text-ink-muted">Amount to send</span>
              <span className="text-amount-lg tabular-nums">{formatRs(row.amount)}</span>
            </div>
            <CopyButton value={(row.amount / 100).toFixed(row.amount % 100 ? 2 : 0)} label="Copy amount" variant="raised" />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-label text-ink-muted">
              {accounts.length > 0 ? `Send to any of ${name}'s accounts` : `${name} hasn't added a payment account yet`}
            </span>
            {accounts.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-line">
                {accounts.map((a) => (
                  <ListRow
                    key={a.id}
                    align="start"
                    leading={<Tile icon={a.kind === 'bank' ? Bank : DeviceMobile} />}
                    trailing={<CopyButton value={a.numberOrIban} label={`Copy ${accountName(a)} number`} />}
                  >
                    <span className="inline-flex items-center gap-2 text-body font-medium">
                      {accountName(a)}
                      {a.isPrimary && <Pill tone="accent">Primary</Pill>}
                    </span>
                    <span className="text-label text-ink-muted">{a.accountTitle}</span>
                    <span className="text-label tracking-[0.02em] tabular-nums">{formatAccountNumber(a)}</span>
                  </ListRow>
                ))}
              </div>
            ) : (
              <p className="text-caption text-ink-subtle">Ask how they'd like to be paid, or hand it over in cash.</p>
            )}
          </div>

          <p className="mx-1 text-caption text-ink-subtle">
            Send the money from your own Easypaisa, wallet or bank app, then tap I've sent it. {name} gets a
            notification to check, and it shows as Paid once they mark it as received.
          </p>

          <div className="flex gap-3">
            {alreadySent ? (
              <Button fullWidth onClick={onClose}>
                Close
              </Button>
            ) : (
              <>
                <Button className="flex-1" onClick={onClose}>
                  Not yet
                </Button>
                <Button variant="primary" className="flex-[1.4]" onClick={() => onSent(row)}>
                  I've sent it
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </Sheet>
  )
}
