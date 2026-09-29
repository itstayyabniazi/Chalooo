import { CaretRight, Export, Link as LinkIcon, Plus } from '@phosphor-icons/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { ListRow } from '../../components/Card'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { CopyButton } from '../../components/CopyButton'
import { TextField } from '../../components/Field'
import { ButtonBadge } from '../../components/Screen'
import { SegmentedControl } from '../../components/SegmentedControl'
import { Sheet } from '../../components/Sheet'
import { inviteUrl } from '../../data/invites'
import { useStore } from '../../data/storeContext'
import type { TripView } from '../../data/tripView'
import type { Member } from '../../data/types'
import { shortDate, toDay } from '../../lib/dates'

interface InviteSheetProps {
  view: TripView
  open: boolean
  onClose: () => void
}

const roleLabel = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' } as const

type Confirm = { kind: 'link' } | { kind: 'claim'; member: Member } | { kind: 'delete' }

/** Invite friends (12): the trip's link, who joins as what, who has joined, reset link.
 *  The owner also manages people here: add a friend, change a role, reset a name, delete the trip. */
export function InviteSheet({ view, open, onClose }: InviteSheetProps) {
  const { resetTripInvite, setTripInviteRole, resetMemberClaim, addTripMember, setMemberRole, deleteTrip } = useStore()
  const navigate = useNavigate()
  const { trip, members, me } = view
  const isOwner = me?.role === 'owner'
  const url = inviteUrl(trip.inviteCode)
  const joined = members.filter((m) => m.userId).length
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [managing, setManaging] = useState<Member | null>(null)
  const [adding, setAdding] = useState(false)
  // Owners can change roles and reset names of people who have joined (not their own).
  const manageable = (m: Member) => isOwner && m.userId !== null && m.role !== 'owner'

  async function share() {
    const text = `Join "${trip.name}" on Chalooo so we can track who paid what.`
    try {
      if (navigator.share) await navigator.share({ title: trip.name, text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setMessage('Invite copied. Paste it in your group chat.')
      }
    } catch {
      // Closing the share menu counts as an error; nothing to do.
    }
  }

  const subline = (m: Member) =>
    m.id === trip.createdBy ? 'Created the trip' : m.userId ? `Joined ${m.joinedAt ? shortDate(toDay(new Date(m.joinedAt))) : ''}`.trim() : 'Not joined yet'

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Invite friends">
        <div className="flex h-[52px] items-center gap-2.5 rounded-md bg-sunken pr-1.5 pl-3.5">
          <LinkIcon size={18} className="shrink-0 text-ink-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-body tabular-nums" title={url}>
            {url.replace(/^https?:\/\//, '')}
          </span>
          <CopyButton value={url} label="Copy invite link" variant="raised" />
        </div>

        <Button variant="primary" fullWidth onClick={share}>
          Share invite
          <ButtonBadge>
            <Export size={16} />
          </ButtonBadge>
        </Button>
        {message && (
          <p className="-mt-2 text-center text-label text-ink-muted" role="status">
            {message}
          </p>
        )}

        {isOwner && (
          <div className="flex flex-col gap-2">
            <span className="text-label text-ink-muted">New people join as</span>
            <SegmentedControl
              label="New people join as"
              value={trip.inviteRole}
              onChange={async (role) => {
                const result = await setTripInviteRole(trip.id, role)
                if (!result.ok) setMessage(result.error)
              }}
              options={[
                { value: 'editor', label: 'Editor, can add entries' },
                { value: 'viewer', label: 'Viewer' },
              ]}
            />
          </div>
        )}

        <div>
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-label text-ink-muted">In this trip</span>
            <span className="text-label text-ink-muted tabular-nums">
              {joined} of {members.length} joined
            </span>
          </div>
          <div className="overflow-hidden rounded-lg border border-line">
            {members.map((m) => (
              <ListRow
                key={m.id}
                onClick={manageable(m) ? () => setManaging(m) : undefined}
                aria-label={manageable(m) ? `${m.name}, ${roleLabel[m.role]}. Change role or reset name` : undefined}
                leading={<Avatar name={m.name} isYou={m.id === me?.id} />}
                trailing={
                  <span className="flex items-center gap-1.5">
                    <span className="text-caption text-ink-subtle">{m.userId ? roleLabel[m.role] : 'Waiting'}</span>
                    {manageable(m) && <CaretRight size={14} className="text-ink-subtle" aria-hidden />}
                  </span>
                }
              >
                <span className="text-body font-medium">
                  {m.name}
                  {m.id === me?.id && ' (you)'}
                </span>
                <span className="text-label text-ink-muted">{subline(m)}</span>
              </ListRow>
            ))}
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="hit-area mt-2 inline-flex cursor-pointer items-center gap-1.5 px-1 text-[15px] font-semibold text-accent"
            >
              <Plus size={16} aria-hidden />
              Add a friend
            </button>
          )}
        </div>

        {isOwner && (
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setConfirm({ kind: 'link' })}
              className="pressable h-11 cursor-pointer rounded-full px-5 text-[15px] font-semibold text-negative"
            >
              Reset link
            </button>
            <button
              type="button"
              onClick={() => setConfirm({ kind: 'delete' })}
              className="pressable h-11 cursor-pointer rounded-full px-5 text-[15px] font-semibold text-negative"
            >
              Delete trip
            </button>
          </div>
        )}
      </Sheet>

      <Sheet open={managing !== null} onClose={() => setManaging(null)} title={managing?.name ?? ''}>
        {managing && (
          <>
            <div className="flex flex-col gap-2">
              <span className="text-label text-ink-muted">Can {managing.name} add and edit entries?</span>
              <SegmentedControl
                label={`${managing.name}'s role`}
                value={managing.role === 'viewer' ? 'viewer' : 'editor'}
                onChange={async (role) => {
                  setManaging({ ...managing, role })
                  const result = await setMemberRole(managing.id, role)
                  if (!result.ok) {
                    setManaging(null)
                    setMessage(result.error)
                  }
                }}
                options={[
                  { value: 'editor', label: 'Editor, can add entries' },
                  { value: 'viewer', label: 'Viewer' },
                ]}
              />
            </div>
            <p className="text-label text-ink-muted">If the wrong person picked this name, reset it so the right one can claim it.</p>
            <Button variant="destructive" fullWidth onClick={() => setConfirm({ kind: 'claim', member: managing })}>
              Reset name
            </Button>
          </>
        )}
      </Sheet>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a friend">
        {adding && (
          <AddFriendForm
            onAdd={async (name) => {
              const result = await addTripMember(trip.id, name)
              if (!result.ok) return result.error
              setAdding(false)
              setMessage(`${name} is on the list. Send them the link so they can claim it.`)
              return null
            }}
          />
        )}
      </Sheet>

      <ConfirmSheet
        open={confirm?.kind === 'link'}
        title="Reset the invite link?"
        message="The old link stops working straight away. Anyone who hasn't joined yet will need the new one."
        confirmLabel="Reset link"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          setConfirm(null)
          const result = await resetTripInvite(trip.id)
          setMessage(result.ok ? 'New link ready. Share it with anyone who still needs to join.' : result.error)
        }}
      />
      <ConfirmSheet
        open={confirm?.kind === 'claim'}
        title={confirm?.kind === 'claim' ? `Reset ${confirm.member.name}'s name?` : 'Reset name?'}
        message="Use this if the wrong person picked this name. It becomes free to claim again, and nothing recorded for it is lost."
        confirmLabel="Reset name"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const member = confirm?.kind === 'claim' ? confirm.member : null
          setConfirm(null)
          setManaging(null)
          if (!member) return
          const result = await resetMemberClaim(member.id)
          setMessage(result.ok ? `${member.name} is free to claim again.` : result.error)
        }}
      />
      <ConfirmSheet
        open={confirm?.kind === 'delete'}
        title={`Delete ${trip.name}?`}
        message="This removes the trip and everything recorded in it for everyone. It can't be undone."
        confirmLabel="Delete trip"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          setConfirm(null)
          const result = await deleteTrip(trip.id)
          if (result.ok) navigate('/', { replace: true })
          else setMessage(result.error)
        }}
      />
    </>
  )
}

function AddFriendForm({ onAdd }: { onAdd: (name: string) => Promise<string | null> }) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cleaned = name.trim().replace(/\s+/g, ' ')
  return (
    <>
      <TextField label="Their name" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={40} />
      <p className="text-label text-ink-muted">They show up in the trip straight away. You can add entries for them before they join.</p>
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
          const problem = await onAdd(cleaned)
          setBusy(false)
          setError(problem)
        }}
      >
        {busy ? 'Adding…' : cleaned ? `Add ${cleaned}` : 'Enter a name'}
      </Button>
    </>
  )
}
