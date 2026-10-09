import { ArrowRight, Check, Clock, Export } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { AvatarStack } from '../../components/AvatarStack'
import { Button } from '../../components/Button'
import { Card, ListRow, SectionHeader } from '../../components/Card'
import { BottomBar, ButtonBadge, Screen, ScreenHeader } from '../../components/Screen'
import { SegmentedControl } from '../../components/SegmentedControl'
import { PaymentTag } from '../../components/Tag'
import { buildSettleRows, payerActor, type SettleRow } from '../../data/settleRows'
import { useStore } from '../../data/storeContext'
import { useTripView, type TripView } from '../../data/tripView'
import { momentLabel, shortDate, toDay } from '../../lib/dates'
import { formatRs, formatSigned, POOL_ID, type SettleMode } from '../../lib/money'
import NotFound from '../NotFound'
import { PaySheet } from './PaySheet'
import { SummaryTable } from './SummaryTable'

/**
 * Settle up (04, 18, 20, 21). One screen; each row shows the payer's view,
 * the receiver's view, or a neutral view depending on who is signed in.
 */
export default function SettleUp() {
  const { tripId } = useParams()
  const view = useTripView(tripId)
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const { setPaymentStatus } = useStore()
  if (!view) return <NotFound />

  const { trip, me, totals, nameOf } = view
  const rows = buildSettleRows(view)
  const meId = me?.id ?? null
  const done = rows.filter((r) => r.status === 'received').length
  const holder = totals.pool?.holder ?? trip.createdBy

  // The pay sheet lives in the URL (?pay=taha->tayyab) so the back button closes it.
  const payRow = rows.find((r) => r.key === params.get('pay')) ?? null
  const openPay = (row: SettleRow) => {
    // Opening Pay now records a pending payment, which is what lets the payer see the receiver's accounts.
    if (row.status === 'pending' && !row.record) setPaymentStatus(trip.id, row, 'pending')
    setParams({ pay: row.key })
  }
  const closePay = () => (location.key === 'default' ? setParams({}, { replace: true }) : navigate(-1))

  const save = (row: SettleRow, status: 'sent' | 'received') => setPaymentStatus(trip.id, row, status)

  function markSent(row: SettleRow) {
    save(row, 'sent')
    closePay()
  }

  const iPay = rows.some((r) => payerActor(r, view) === meId && r.from !== POOL_ID)
  const mySent = rows.find((r) => r.status === 'sent' && payerActor(r, view) === meId)

  return (
    <Screen withBottomBar={!iPay}>
      <ScreenHeader title="Settle up" subtitle={trip.name} backTo={`/trip/${trip.id}`} backLabel={`Back to ${trip.name}`} />

      <Headline view={view} rows={rows} />

      {rows.length > 0 ? (
        <section>
          <SectionHeader title="Payments" aside={`${done} of ${rows.length} done`} />
          <SettleModeChoice view={view} />
          <Card>
            {rows.map((row) => (
              <PaymentRow
                key={row.key}
                row={row}
                view={view}
                holderName={holder === meId ? 'You' : nameOf(holder)}
                onPay={() => openPay(row)}
                onReceived={() => save(row, 'received')}
              />
            ))}
          </Card>
          {iPay && (
          <p className="mx-1 mt-2 text-caption text-ink-subtle">
            {mySent ? (
              <>
                {nameOf(mySent.to)} got a notification. It shows as Paid once {nameOf(mySent.to)} marks it as received.{' '}
                <button type="button" className="cursor-pointer text-accent underline-offset-2 hover:underline" onClick={() => openPay(mySent)}>
                  See the account details again
                </button>
              </>
            ) : iPay && rows.some((r) => r.status === 'received' && payerActor(r, view) === meId) ? (
              'The person receiving the money confirms each payment. Paid stays locked once they do.'
            ) : (
              'A payment shows as Paid once the person receiving it marks it as received.'
            )}
          </p>
          )}
        </section>
      ) : (
        <Card className="px-6 py-8 text-center text-body text-ink-muted">Nothing to settle yet.</Card>
      )}

      {!iPay && totals.totalShares > 0 && <SummaryTable view={view} />}

      {!iPay && totals.totalShares > 0 && (
        <BottomBar>
          <ShareSummaryButton view={view} rows={rows} />
        </BottomBar>
      )}

      <PaySheet view={view} row={payRow} onClose={closePay} onSent={markSent} />
    </Screen>
  )
}

const modeWords: Record<SettleMode, string> = {
  direct: 'Everyone pays back whoever paid for them. If two people paid for each other, only the difference changes hands.',
  fewest: 'The fewest payments that settle everything. Everyone ends up with the same totals either way.',
}

/** How payments are planned. The owner can switch until someone has paid. */
function SettleModeChoice({ view }: { view: TripView }) {
  const { setSettleMode } = useStore()
  const [error, setError] = useState<string | null>(null)
  const mode: SettleMode = view.trip.settleMode ?? 'direct'
  const isOwner = view.me?.role === 'owner'
  const started = view.payments.some((p) => p.status !== 'pending')
  return (
    <div className="mb-3 flex flex-col gap-2">
      {isOwner && !started && (
        <SegmentedControl
          label="How to settle"
          value={mode}
          onChange={async (next) => {
            setError(null)
            const result = await setSettleMode(view.trip.id, next)
            if (!result.ok) setError(result.error)
          }}
          options={[
            { value: 'direct', label: 'Pay back who paid' },
            { value: 'fewest', label: 'Fewest payments' },
          ]}
        />
      )}
      <p className="mx-1 text-caption text-ink-subtle">{modeWords[mode]}</p>
      {error && (
        <p role="alert" className="mx-1 text-label text-negative">
          {error}
        </p>
      )}
    </div>
  )
}

/** The big number at the top: what settling means for you. */
function Headline({ view, rows }: { view: TripView; rows: SettleRow[] }) {
  const { me, totals } = view
  if (!me) return null
  const t = totals.members[me.id]
  const planned = t.paid - t.share // before any settlement payments
  const now = t.balance
  const mySent = rows.some((r) => r.status === 'sent' && r.from === me.id)
  const allDone = rows.length > 0 && rows.every((r) => r.status === 'received')
  // Paying back who paid, you can owe some people and be owed by others.
  const open = rows.filter((r) => r.status !== 'received')
  const iOwe = open.filter((r) => r.from === me.id).reduce((s, r) => s + r.amount, 0)
  const owedToMe = open.filter((r) => r.to === me.id).reduce((s, r) => s + r.amount, 0)
  if (iOwe > 0 && owedToMe > 0) {
    return (
      <div className="flex flex-col gap-1 px-1 pt-1">
        <span className="text-label text-ink-muted">{mySent ? 'Sent, waiting for confirmation' : 'Your part'}</span>
        <span className="text-amount-hero tabular-nums">{formatRs(iOwe)}</span>
        <span className="text-label text-negative">you pay to settle this trip</span>
        <span className="text-label text-positive">and get {formatRs(owedToMe)} back</span>
      </div>
    )
  }

  let label: string
  let amount: string
  let words: string
  let tone: 'positive' | 'negative' | 'muted'

  if (planned > 0) {
    label = allDone ? 'Everything is settled' : `${rows.length} ${rows.length === 1 ? 'payment settles' : 'payments settle'} everything`
    amount = formatSigned(planned)
    words = now === 0 ? 'came back to you' : 'comes back to you'
    tone = 'positive'
  } else if (planned < 0 && now < 0) {
    label = mySent ? 'Sent, waiting for confirmation' : 'Your part'
    amount = formatRs(-now)
    words = 'you pay to settle this trip'
    tone = 'negative'
  } else {
    label = planned < 0 ? 'Your part is done' : 'Your part'
    amount = 'Rs 0'
    words = "You're all settled"
    tone = planned < 0 ? 'positive' : 'muted'
  }

  return (
    <div className="flex flex-col gap-1 px-1 pt-1">
      <span className="text-label text-ink-muted">{label}</span>
      <span className="text-amount-hero tabular-nums">{amount}</span>
      <span
        className={
          tone === 'positive' ? 'text-label text-positive' : tone === 'negative' ? 'text-label text-negative' : 'text-label text-ink-muted'
        }
      >
        {words}
      </span>
    </div>
  )
}

interface PaymentRowProps {
  row: SettleRow
  view: TripView
  holderName: string
  onPay: () => void
  onReceived: () => void
}

function PaymentRow({ row, view, holderName, onPay, onReceived }: PaymentRowProps) {
  const { me, nameOf } = view
  const meId = me?.id ?? null
  const isPool = row.from === POOL_ID
  const iAmPayer = payerActor(row, view) === meId
  const iAmReceiver = row.to === meId
  const who = (id: string) => (id === POOL_ID ? 'Pool cash' : id === meId ? 'You' : nameOf(id))
  const actorName = isPool ? holderName : who(row.from)

  let caption: ReactNode = null
  let trailing: ReactNode = null

  if (row.status === 'received') {
    const when = row.record?.receivedAt ? shortDate(toDay(new Date(row.record.receivedAt))) : ''
    if (isPool) caption = `${holderName} handed over the leftover cash`
    if (iAmPayer && !isPool) {
      caption = `${who(row.to)} confirmed on ${when}`
      trailing = (
        <Button size="sm" disabled icon={<Check size={16} />}>
          Paid
        </Button>
      )
    } else {
      trailing = <PaymentTag status="received" />
    }
  } else if (row.status === 'sent') {
    const when = row.record?.sentAt ? momentLabel(row.record.sentAt) : ''
    if (iAmPayer) {
      caption = `You said you sent it ${when}. Waiting for ${who(row.to)} to confirm.`
      trailing = <PaymentTag status="waiting" />
    } else if (iAmReceiver) {
      caption = (
        <span className="inline-flex items-center gap-1 font-medium text-warning">
          <Clock size={14} weight="regular" aria-hidden />
          {actorName} says it's sent {when}
        </span>
      )
      trailing = (
        <Button size="sm" onClick={onReceived}>
          Mark as received
        </Button>
      )
    } else {
      trailing = <PaymentTag status="waiting" />
    }
  } else {
    if (isPool) caption = `${holderName} ${holderName === 'You' ? 'hand' : 'hands'} over the leftover pool cash`
    if (iAmPayer) {
      if (!isPool) caption = 'Tap Pay now to see where to send it'
      trailing = (
        <Button size="sm" variant="primary" onClick={onPay}>
          Pay now
        </Button>
      )
    } else if (iAmReceiver) {
      trailing = (
        <Button size="sm" onClick={onReceived}>
          Mark as received
        </Button>
      )
    } else {
      if (!isPool) caption = 'Between them'
      trailing = <span className="text-caption text-ink-subtle">Not yet</span>
    }
  }

  return (
    <ListRow
      leading={
        <AvatarStack
          people={[
            { name: nameOf(row.from), isPool, isYou: row.from === meId },
            { name: nameOf(row.to), isYou: row.to === meId },
          ]}
        />
      }
      trailing={trailing}
    >
      <span className="inline-flex flex-wrap items-center gap-x-1.5 text-label">
        <span className="whitespace-nowrap">{who(row.from)}</span>
        <ArrowRight size={16} aria-label="pays" />
        <span className="whitespace-nowrap">{who(row.to)}</span>
      </span>
      <span className="text-amount tabular-nums">{formatRs(row.amount)}</span>
      {caption && <span className="text-caption text-ink-subtle">{caption}</span>}
    </ListRow>
  )
}

/** Shares the settle-up plan through the phone's share menu, or copies it. */
function ShareSummaryButton({ view, rows }: { view: TripView; rows: SettleRow[] }) {
  const [copied, setCopied] = useState(false)
  const { trip, nameOf, totals } = view
  const holder = totals.pool?.holder ?? trip.createdBy

  const lines = rows.map((r) => {
    const from = r.from === POOL_ID ? 'Pool cash' : nameOf(r.from)
    const done = r.status === 'received' ? ' (done)' : ''
    const note = r.from === POOL_ID ? ` (${nameOf(holder)} hands over the leftover pool cash)` : ''
    return `${from} → ${nameOf(r.to)}: ${formatRs(r.amount)}${note}${done}`
  })
  const text = [`${trip.name}: settle up`, ...lines, '', `Trip total ${formatRs(totals.totalShares)}`].join('\n')

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${trip.name}: settle up`, text })
      } else {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }
    } catch {
      // Closing the share menu counts as an error; nothing to do.
    }
  }

  return (
    <Button variant="primary" fullWidth onClick={share}>
      <span aria-live="polite">{copied ? 'Summary copied' : 'Share summary'}</span>
      <ButtonBadge>
        <Export size={16} />
      </ButtonBadge>
    </Button>
  )
}
