import { Check } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Card, SectionHeader } from '../../components/Card'
import { TextField } from '../../components/Field'
import { BottomBar, Screen } from '../../components/Screen'
import { Sheet } from '../../components/Sheet'
import { useStore, type JoinPreview } from '../../data/storeContext'
import { cn } from '../../lib/cn'

type Loaded = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; preview: JoinPreview }

/** Join a trip (05): pick your name from the unclaimed ones, or join as someone new. */
export default function JoinTrip() {
  const { code = '' } = useParams()
  const { me, previewJoin, claimName, joinAsNewMember } = useStore()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [picked, setPicked] = useState<string | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    previewJoin(code)
      .then((preview) => !cancelled && setLoaded(preview ? { status: 'ready', preview } : { status: 'invalid' }))
      .catch(() => !cancelled && setLoaded({ status: 'invalid' }))
    return () => {
      cancelled = true
    }
    // Only when the code changes; previewJoin changes identity whenever data reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  if (loaded.status === 'loading') return <div className="min-h-dvh bg-canvas" aria-busy="true" />

  if (loaded.status === 'invalid') {
    return (
      <Screen className="justify-center">
        <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
          <h1 className="text-heading">This invite link doesn't work</h1>
          <p className="text-body text-ink-muted">It may have been reset by the trip owner. Ask them to send you the new link.</p>
          <Button variant="primary" onClick={() => navigate('/')}>
            Go to your trips
          </Button>
        </Card>
      </Screen>
    )
  }

  const { preview } = loaded
  const openTrip = () => navigate(`/trip/${preview.tripId}`, { replace: true })

  if (preview.myMemberId) {
    const mine = preview.members.find((m) => m.id === preview.myMemberId)
    return (
      <Screen className="justify-center">
        <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
          <h1 className="text-heading">You're already in {preview.name}</h1>
          {mine && <p className="text-body text-ink-muted">You joined as {mine.name}.</p>}
          <Button variant="primary" onClick={openTrip}>
            Open the trip
          </Button>
        </Card>
      </Screen>
    )
  }

  const pickedMember = preview.members.find((m) => m.id === picked)

  async function join() {
    if (!picked || joining) return
    setJoining(true)
    const result = await claimName(code, picked)
    setJoining(false)
    if (result.ok) navigate(`/trip/${result.value}`, { replace: true })
    else setError(result.error)
  }

  return (
    <Screen withBottomBar className="pt-12">
      <div className="flex flex-col items-start gap-3">
        <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-pool-from to-pool-to text-[20px] font-semibold text-on-pool">
          {preview.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="text-label text-ink-muted">{preview.inviter} invited you to</span>
        <h1 className="text-[32px] leading-9 font-semibold tracking-[-0.03em]">{preview.name}</h1>
        <span className="text-label text-ink-muted">Joining as {me.displayName}</span>
      </div>

      <section>
        <SectionHeader title="Which one are you?" />
        <Card role="radiogroup" aria-label="Which one are you?">
          {preview.members.map((m) => {
            const selected = picked === m.id
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={m.claimed}
                onClick={() => {
                  setPicked(m.id)
                  setError(null)
                }}
                className={cn(
                  'flex min-h-16 w-full items-center gap-3 border-t border-line px-4 py-3 text-left first:border-t-0',
                  m.claimed ? 'cursor-not-allowed opacity-55' : 'cursor-pointer',
                  selected && 'bg-accent-soft',
                )}
              >
                <Avatar name={m.name} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-body font-medium">{m.name}</span>
                  {m.claimed && <span className="text-label text-ink-muted">Already joined</span>}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-5 place-items-center rounded-full border-2',
                    selected ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
                  )}
                >
                  {selected && <Check size={12} weight="bold" />}
                </span>
              </button>
            )
          })}
        </Card>
        <p className="mx-1 mt-2 text-caption text-ink-subtle">You will see everything already recorded for this name.</p>
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="hit-area mt-2 cursor-pointer px-1 text-[15px] font-semibold text-accent"
        >
          I'm not on this list
        </button>
      </section>

      {error && (
        <p role="alert" className="text-center text-label text-negative">
          {error}
        </p>
      )}

      <BottomBar>
        <Button variant="primary" fullWidth disabled={!pickedMember || joining} onClick={join}>
          {joining ? 'Joining…' : pickedMember ? `Join as ${pickedMember.name}` : 'Pick your name'}
        </Button>
      </BottomBar>

      <Sheet open={newOpen} onClose={() => setNewOpen(false)} title="Join as someone new">
        {newOpen && (
          <NewMemberForm
            defaultName={me.displayName.split(' ')[0]}
            onJoin={async (name) => {
              const result = await joinAsNewMember(code, name)
              if (!result.ok) return result.error
              navigate(`/trip/${result.value}`, { replace: true })
              return null
            }}
          />
        )}
      </Sheet>
    </Screen>
  )
}

function NewMemberForm({ defaultName, onJoin }: { defaultName: string; onJoin: (name: string) => Promise<string | null> }) {
  const [name, setName] = useState(defaultName)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cleaned = name.trim()
  return (
    <>
      <TextField label="Your name in this trip" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={40} />
      <p className="text-label text-ink-muted">Pick this only if your name isn't in the list. Otherwise choose it there.</p>
      {error && (
        <p role="alert" className="text-label text-negative">
          {error}
        </p>
      )}
      <Button
        variant="primary"
        fullWidth
        disabled={!cleaned || busy}
        onClick={async () => {
          setBusy(true)
          const problem = await onJoin(cleaned)
          setBusy(false)
          setError(problem)
        }}
      >
        {busy ? 'Joining…' : cleaned ? `Join as ${cleaned}` : 'Enter your name'}
      </Button>
    </>
  )
}
