import { CaretRight, Check, Plus } from '@phosphor-icons/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Amount } from '../components/Amount'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card, ListRow, SectionHeader } from '../components/Card'
import { BottomBar, ButtonBadge, Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { Pill } from '../components/Tag'
import { Tile } from '../components/Tile'
import { useStore } from '../data/storeContext'
import { useAllTripViews, type TripView } from '../data/tripView'
import { categories } from '../lib/categories'
import { lastActivityLabel } from '../lib/dates'
import { formatRs, formatSigned } from '../lib/money'

const myBalance = (v: TripView) => (v.me ? v.totals.members[v.me.id].balance : 0)
const isSettled = (v: TripView) => v.entries.length > 0 && v.settlement.length === 0
const friendsLabel = (v: TripView) => `${v.members.length} friends`

/** "You get back" / "You owe" / "You're settled" for the viewer's balance. */
function balanceWords(balance: number, lower = false): string {
  const words = balance > 0 ? 'You get back' : balance < 0 ? 'You owe' : "You're settled"
  return lower ? words.toLowerCase() : words
}

export default function Home() {
  const { me } = useStore()
  const navigate = useNavigate()
  const views = useAllTripViews()
  const [joinOpen, setJoinOpen] = useState(false)

  // The active trip is the newest one that still has money to settle.
  const byNewest = [...views].sort((a, b) => b.trip.createdAt.localeCompare(a.trip.createdAt))
  const active = byNewest.find((v) => !isSettled(v)) ?? null
  const others = views
    .filter((v) => v !== active)
    .sort((a, b) => (b.lastEntryDay ?? b.trip.createdAt).localeCompare(a.lastEntryDay ?? a.trip.createdAt))

  return (
    <Screen withBottomBar className="pt-8">
      <header className="flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <span className="text-label text-ink-muted">Salam, {me.displayName.split(' ')[0]}</span>
          <h1 className="text-title">Your trips</h1>
        </div>
        <button
          type="button"
          aria-label="Your profile"
          onClick={() => navigate('/profile')}
          className="pressable cursor-pointer rounded-full"
        >
          <Avatar name={me.displayName.split(' ')[0]} isYou />
        </button>
      </header>

      {active && <ActiveTripCard view={active} onOpen={() => navigate(`/trip/${active.trip.id}`)} />}

      {others.length > 0 && (
        <section>
          <SectionHeader title={active ? 'Other groups' : 'Your groups'} />
          <Card>
            {others.map((v) => {
              const balance = myBalance(v)
              return (
                <ListRow
                  key={v.trip.id}
                  onClick={() => navigate(`/trip/${v.trip.id}`)}
                  leading={<Tile icon={categories[v.mainCategory].icon} />}
                  trailing={
                    isSettled(v) ? (
                      <Pill tone="positive">
                        <Check size={14} weight="regular" aria-hidden />
                        Settled
                      </Pill>
                    ) : (
                      <>
                        <Amount value={balance} kind="balance" />
                        <span className="text-caption text-ink-subtle">{balanceWords(balance, true)}</span>
                      </>
                    )
                  }
                >
                  <span className="truncate text-body font-medium">{v.trip.name}</span>
                  <span className="text-label text-ink-muted">
                    {friendsLabel(v)}, {v.lastEntryDay ? lastActivityLabel(v.lastEntryDay) : 'no entries yet'}
                  </span>
                </ListRow>
              )
            })}
          </Card>
        </section>
      )}

      {views.length === 0 && (
        <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
          <h2 className="text-heading">No trips yet</h2>
          <p className="max-w-[260px] text-body text-ink-muted">
            Start a trip and invite your friends, or join one with a link someone sent you.
          </p>
        </Card>
      )}

      <BottomBar bordered={false}>
        <Button className="flex-1" onClick={() => setJoinOpen(true)}>
          Join with a link
        </Button>
        <Button variant="primary" className="flex-1" onClick={() => navigate('/new')}>
          New trip
          <ButtonBadge>
            <Plus size={16} />
          </ButtonBadge>
        </Button>
      </BottomBar>

      <JoinSheet open={joinOpen} onClose={() => setJoinOpen(false)} />
    </Screen>
  )
}

function ActiveTripCard({ view, onOpen }: { view: TripView; onOpen: () => void }) {
  const balance = myBalance(view)
  const pool = view.totals.pool
  return (
    <button
      type="button"
      onClick={onOpen}
      className="pressable block w-full cursor-pointer rounded-xl bg-sunken p-1.5 text-left shadow-pool"
    >
      <div className="flex flex-col gap-4 rounded-[22px] bg-gradient-to-br from-pool-from to-pool-to p-5 text-on-pool">
        <div className="flex items-center justify-between text-label">
          <span className="opacity-86">Active now</span>
          <span className="inline-flex items-center gap-1">
            Open
            <CaretRight size={14} />
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[28px] leading-8 font-semibold tracking-[-0.02em]">{view.trip.name}</span>
          <span className="text-label opacity-86">
            {friendsLabel(view)}
            {pool && `, pool ${formatRs(pool.left)} left`}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-md bg-white/12 p-3">
          <span className="text-label">{balanceWords(balance)}</span>
          <span className="text-amount tabular-nums">{formatSigned(balance)}</span>
        </div>
      </div>
    </button>
  )
}

/** Paste an invite link (or just the code) to open the join page. */
function JoinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const code = link.trim().split('/join/').pop()?.split(/[?#/]/)[0] ?? ''

  return (
    <Sheet open={open} onClose={onClose} title="Join a trip">
      <label className="flex flex-col gap-1.5">
        <span className="text-label text-ink-muted">Invite link</span>
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Paste the link a friend sent you"
          className="h-12 rounded-md bg-sunken px-4 text-body text-ink placeholder:text-ink-subtle"
        />
      </label>
      <Button variant="primary" fullWidth disabled={code.length < 6} onClick={() => navigate(`/join/${code}`)}>
        Continue
      </Button>
    </Sheet>
  )
}
