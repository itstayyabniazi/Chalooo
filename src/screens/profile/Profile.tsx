import { Bell, CaretRight, ChatCircle, CreditCard, Export, Heart, ShieldCheck, SlidersHorizontal, Sun } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Card, ListRow, SectionHeader } from '../../components/Card'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { TextField } from '../../components/Field'
import { Screen, ScreenHeader } from '../../components/Screen'
import { SegmentedControl } from '../../components/SegmentedControl'
import { Sheet } from '../../components/Sheet'
import { Switch } from '../../components/Switch'
import { Tile } from '../../components/Tile'
import { useAuth } from '../../auth/authContext'
import { useStore } from '../../data/storeContext'
import { useAllTripViews, type TripView } from '../../data/tripView'
import type { Preferences } from '../../data/types'
import { formatSigned, type Paisa } from '../../lib/money'
import { cn } from '../../lib/cn'

const splitLabels: Record<Preferences['defaultSplit'], string> = { equal: 'Equally', exact: 'Exact amounts', shares: 'Shares' }

/** Profile (13): name, balances across trips, payment details, preferences. */
export default function Profile() {
  const { me, preferences, setPreferences } = useStore()
  const auth = useAuth()
  const email = auth.session?.user.email
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [shared, setShared] = useState(false)
  const views = useAllTripViews()
  const sheet = params.get('sheet')
  const openSheet = (name: string) => setParams({ sheet: name })
  const closeSheet = () => (location.key === 'default' ? setParams({}, { replace: true }) : navigate(-1))

  async function tellAFriend() {
    const url = window.location.origin
    const text = 'Chalooo keeps track of who paid what on trips, with a shared pool. Try it:'
    try {
      if (navigator.share) await navigator.share({ title: 'Chalooo', text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setShared(true)
        setTimeout(() => setShared(false), 1500)
      }
    } catch {
      // Closing the share menu counts as an error; nothing to do.
    }
  }

  return (
    <Screen>
      <ScreenHeader title="Profile" backTo="/" backLabel="Back to your trips" />

      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar name={me.displayName.split(' ')[0]} isYou size="lg" />
        <h2 className="mt-2 text-[22px] leading-7 font-semibold tracking-[-0.02em]">{me.displayName}</h2>
        <span className="text-label text-ink-muted">
          {email ? `Signed in with Google as ${email}` : 'Using sample data on this phone. Google sign-in comes next.'}
        </span>
        <Button size="sm" className="mt-1" onClick={() => openSheet('name')}>
          Edit name
        </Button>
      </div>

      <BalanceSummary views={views} />

      <section>
        <SectionHeader title="How friends pay you" />
        <Card>
          <ListRow onClick={() => navigate('/profile/payments')} leading={<Tile icon={CreditCard} />} trailing={<CaretRight size={18} className="text-ink-muted" />}>
            <span className="text-body font-medium">Payment details</span>
            <span className="text-label text-ink-muted">Add your Easypaisa, wallet or bank account</span>
          </ListRow>
        </Card>
        <p className="mx-1 mt-2 text-caption text-ink-subtle">Shown to friends on Settle up so they know where to send money.</p>
      </section>

      <section>
        <SectionHeader title="Preferences" />
        <Card>
          <ListRow leading={<Tile icon={Sun} />} trailing={<span className="text-label text-ink-muted">Light</span>}>
            <span className="text-body font-medium">Appearance</span>
            <span className="text-label text-ink-muted">Dark mode comes in a later update</span>
          </ListRow>
          <ListRow
            onClick={() => openSheet('split')}
            leading={<Tile icon={SlidersHorizontal} />}
            trailing={<span className="text-label text-ink-muted">{splitLabels[preferences.defaultSplit]}</span>}
          >
            <span className="text-body font-medium">Default split</span>
            <span className="text-label text-ink-muted">For new expenses</span>
          </ListRow>
          <ListRow
            leading={<Tile icon={Bell} />}
            trailing={<Switch checked={preferences.notifications} onChange={(v) => setPreferences({ notifications: v })} label="Notifications" />}
          >
            <span className="text-body font-medium">Notifications</span>
            <span className="text-label text-ink-muted">New entries and payments</span>
          </ListRow>
        </Card>
      </section>

      <section>
        <SectionHeader title="Chalooo" />
        <Card>
          <LinkRow icon={<Tile icon={Export} />} title="Tell a friend about Chalooo" subtitle={shared ? 'Link copied' : 'Share the app link'} onClick={tellAFriend} />
          <LinkRow
            icon={<Tile icon={ChatCircle} />}
            title="Send feedback"
            subtitle="Ideas, bugs, anything"
            onClick={() => (window.location.href = 'mailto:?subject=Chalooo%20feedback')}
          />
          <LinkRow icon={<Tile icon={ShieldCheck} />} title="Privacy" subtitle="What we store and why" onClick={() => navigate('/privacy')} />
        </Card>
      </section>

      <Button variant="destructive" fullWidth onClick={() => openSheet('signout')}>
        Sign out
      </Button>

      <footer className="flex flex-col items-center gap-1 pt-2">
        <span className="inline-flex items-center gap-1.5 text-label text-ink-muted">
          Made with
          <Heart size={14} weight="fill" style={{ color: '#e5484d' }} aria-label="love" />
        </span>
        <span className="text-caption text-ink-subtle">Version {__APP_VERSION__}</span>
      </footer>

      <EditNameSheet open={sheet === 'name'} onClose={closeSheet} />
      <Sheet open={sheet === 'split'} onClose={closeSheet} title="Default split">
        <SegmentedControl
          label="Default split"
          value={preferences.defaultSplit}
          onChange={(v) => setPreferences({ defaultSplit: v })}
          options={[
            { value: 'equal', label: 'Equally' },
            { value: 'exact', label: 'Exact amounts' },
            { value: 'shares', label: 'Shares' },
          ]}
        />
        <p className="text-label text-ink-muted">New expenses start with this. You can still change it on each one.</p>
        <Button variant="primary" fullWidth onClick={closeSheet}>
          Done
        </Button>
      </Sheet>
      <ConfirmSheet
        open={sheet === 'signout'}
        title="Sign out?"
        message={
          auth.enabled
            ? "You'll need to sign in with Google again to see your trips on this phone."
            : "Sign-in isn't set up yet, so this just takes you back to your trips."
        }
        confirmLabel="Sign out"
        onClose={closeSheet}
        onConfirm={async () => {
          navigate('/', { replace: true })
          await auth.signOut()
        }}
      />
    </Screen>
  )
}

function LinkRow({ icon, title, subtitle, onClick }: { icon: ReactNode; title: string; subtitle: string; onClick: () => void }) {
  return (
    <ListRow onClick={onClick} leading={icon} trailing={<CaretRight size={18} className="text-ink-muted" />}>
      <span className="text-body font-medium">{title}</span>
      <span className="text-label text-ink-muted" aria-live="polite">
        {subtitle}
      </span>
    </ListRow>
  )
}

/** "You get back" and "You owe" across all your trips. */
function BalanceSummary({ views }: { views: TripView[] }) {
  const mine = views.map((v) => ({ name: v.trip.name, balance: v.me ? v.totals.members[v.me.id].balance : 0 }))
  const getBack = mine.filter((t) => t.balance > 0)
  const owe = mine.filter((t) => t.balance < 0)
  const sum = (list: typeof mine) => list.reduce((s, t) => s + t.balance, 0)
  const where = (list: typeof mine) => (list.length === 0 ? 'All settled' : list.length === 1 ? list[0].name : `${list.length} trips`)

  return (
    <Card className="grid grid-cols-2">
      <SummaryCell label="You get back" amount={sum(getBack)} caption={where(getBack)} className="border-r border-line" />
      <SummaryCell label="You owe" amount={sum(owe)} caption={where(owe)} />
    </Card>
  )
}

function SummaryCell({ label, amount, caption, className }: { label: string; amount: Paisa; caption: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-0.5 p-4', className)}>
      <span className="text-label text-ink-muted">{label}</span>
      <span className={cn('text-amount tabular-nums', amount > 0 && 'text-positive', amount < 0 && 'text-negative')}>{formatSigned(amount)}</span>
      <span className="text-caption text-ink-subtle">{caption}</span>
    </div>
  )
}

function EditNameSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Your name">
      {open && <EditNameForm onSaved={onClose} />}
    </Sheet>
  )
}

function EditNameForm({ onSaved }: { onSaved: () => void }) {
  const { me, updateDisplayName } = useStore()
  const [name, setName] = useState(me.displayName)
  const cleaned = name.trim().replace(/\s+/g, ' ')
  return (
    <>
      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus autoComplete="name" maxLength={40} />
      <p className="text-label text-ink-muted">Friends see this on trips you create. Your name inside each trip stays as it is.</p>
      <Button
        variant="primary"
        fullWidth
        disabled={!cleaned}
        onClick={async () => {
          const result = await updateDisplayName(cleaned)
          if (result.ok) onSaved()
        }}
      >
        {cleaned ? 'Save name' : 'Enter your name'}
      </Button>
    </>
  )
}
