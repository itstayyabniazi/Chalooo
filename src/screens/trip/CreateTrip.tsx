import { X } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { BottomBar, Screen, ScreenHeader } from '../../components/Screen'
import { Switch } from '../../components/Switch'
import { Tile } from '../../components/Tile'
import { useStore } from '../../data/storeContext'
import { suggestedFriends } from './newTrip'

/** New trip (09): name, who's coming, pool on or off. */
export default function CreateTrip() {
  const { data, me, createTrip } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  // Start with the friends from your latest trip; remove anyone who isn't coming.
  const [friends, setFriends] = useState<string[]>(() => suggestedFriends(data, me.id))
  const [newFriend, setNewFriend] = useState('')
  const [poolEnabled, setPoolEnabled] = useState(true)

  const myName = me.displayName.split(' ')[0]
  const cleaned = newFriend.trim().replace(/\s+/g, ' ')
  const duplicate = [myName, ...friends].some((n) => n.toLowerCase() === cleaned.toLowerCase())
  const addProblem = !cleaned ? null : duplicate ? `${cleaned} is already on the list` : null

  function addFriend(e?: FormEvent) {
    e?.preventDefault()
    if (!cleaned || duplicate) return
    setFriends((f) => [...f, cleaned])
    setNewFriend('')
  }

  const problem = !name.trim() ? 'Give the trip a name' : null

  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  async function create() {
    if (problem || creating) return
    setCreating(true)
    setCreateError(null)
    const result = await createTrip({ name: name.trim().replace(/\s+/g, ' '), poolEnabled, friends })
    setCreating(false)
    if (result.ok) navigate(`/trip/${result.value}`, { replace: true })
    else setCreateError(result.error)
  }

  return (
    <Screen withBottomBar>
      <ScreenHeader title="New trip" backTo="/" backLabel="Cancel" />

      <label className="flex flex-col gap-1.5">
        <span className="text-label text-ink-muted">Trip name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Swat Trip"
          autoFocus
          autoCapitalize="words"
          maxLength={60}
          className="h-14 rounded-md bg-surface px-4 text-[20px] font-semibold tracking-[-0.01em] text-ink shadow-card placeholder:font-normal placeholder:text-ink-subtle"
        />
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-label text-ink-muted">Who's coming</span>
        <Card className="flex flex-col gap-3 p-4">
          <ul className="flex flex-wrap gap-2" aria-label="People on this trip">
            <li className="inline-flex h-9 items-center gap-2 rounded-full border border-accent bg-accent pr-3 pl-1 text-label text-on-accent">
              <Avatar name={myName} size="sm" />
              You
            </li>
            {friends.map((f) => (
              <li key={f} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-surface pr-1.5 pl-1 text-label text-ink">
                <Avatar name={f} size="sm" />
                {f}
                <button
                  type="button"
                  aria-label={`Remove ${f}`}
                  onClick={() => setFriends((list) => list.filter((x) => x !== f))}
                  className="hit-area grid size-6 cursor-pointer place-items-center rounded-full text-ink-muted"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={addFriend} className="flex gap-2">
            <input
              value={newFriend}
              onChange={(e) => setNewFriend(e.target.value)}
              placeholder="Add a friend's name"
              aria-label="Add a friend"
              autoCapitalize="words"
              maxLength={40}
              className="h-11 min-w-0 flex-1 rounded-md bg-sunken px-3.5 text-body text-ink placeholder:text-ink-subtle"
            />
            <Button type="submit" className="h-11" disabled={!cleaned || duplicate}>
              Add
            </Button>
          </form>
          <span className="px-1 text-caption text-ink-subtle" aria-live="polite">
            {addProblem ?? "Friends don't need the app. You can add their expenses for them, and they can claim their name later."}
          </span>
        </Card>
      </div>

      <Card className="flex items-start gap-3 p-4">
        <Tile pool />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-body font-medium">Use a shared pool</span>
          <span className="text-label text-ink-muted">
            Everyone deposits money up front, and you spend from it as you go. Leftover cash is returned when you settle.
          </span>
        </div>
        <div className="mt-1">
          <Switch checked={poolEnabled} onChange={setPoolEnabled} label="Use a shared pool" />
        </div>
      </Card>

      <Card className="flex items-center justify-between p-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-body font-medium">Currency</span>
          <span className="text-label text-ink-muted">Pakistani rupee</span>
        </div>
        <span className="text-amount">Rs</span>
      </Card>

      <BottomBar>
        <div className="flex w-full flex-col gap-2">
          <Button variant="primary" fullWidth disabled={problem !== null || creating} onClick={create}>
            {problem ?? (creating ? 'Creating…' : 'Create trip')}
          </Button>
          <span className={createError ? 'text-center text-caption text-negative' : 'text-center text-caption text-ink-subtle'} role={createError ? 'alert' : undefined}>
            {createError ?? "Next, you'll get an invite link to share with your friends."}
          </span>
        </div>
      </BottomBar>
    </Screen>
  )
}
