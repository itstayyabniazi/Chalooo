// The Supabase store: loads everything the signed-in person can see, applies
// changes to the screen straight away, saves them to the server, and reloads
// when anyone in their trips changes something (Supabase Realtime).

import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PaymentStatus } from '../lib/money'
import * as ops from './ops'
import { usePhonePreferences } from './preferences'
import * as api from './remote/api'
import { rowsToAppData } from './remote/mapping'
import type { AppData } from './seed'
import type { SettleRow } from './settleRows'
import { fail, ok, StoreContext, type NewTrip, type Result, type Store } from './storeContext'
import type { Entry, PaymentAccount, Profile } from './types'

const empty: AppData = { profiles: [], trips: [], members: [], entries: [], payments: [], paymentAccounts: [], activityLog: [] }
const TABLES = ['trips', 'members', 'entries', 'entry_splits', 'payments', 'payment_accounts', 'activity_log'] as const

type Status = 'loading' | 'ready' | 'error'

export function RemoteStoreProvider({ sb, session, children }: { sb: SupabaseClient; session: Session; children: ReactNode }) {
  const userId = session.user.id
  const [data, setData] = useState<AppData>(empty)
  const [status, setStatus] = useState<Status>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [preferences, setPreferences] = usePhonePreferences(userId)
  // The latest data, for actions that run after a render (not used for drawing).
  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])

  const reload = useCallback(async () => {
    try {
      const next = rowsToAppData(await api.loadAll(sb))
      setData(next)
      setStatus('ready')
      setLoadError(null)
    } catch (e) {
      setLoadError(fail(e).error)
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [sb])

  // First load, then live updates: any change in a table we can see triggers a
  // (debounced) reload. Row Level Security filters what each person receives.
  useEffect(() => {
    // reload() waits for the network before setting any state.
    // eslint-disable-next-line react/set-state-in-effect
    void reload()
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void reload(), 250)
    }
    const channel = sb.channel(`chalooo-${userId}`)
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, soon)
    channel.subscribe()
    // Catch up when the phone comes back to the app.
    const onVisible = () => document.visibilityState === 'visible' && soon()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      void sb.removeChannel(channel)
    }
  }, [sb, userId, reload])

  const me: Profile = useMemo(() => {
    const meta = session.user.user_metadata as { full_name?: string; name?: string }
    return (
      data.profiles.find((p) => p.id === userId) ?? {
        id: userId,
        displayName: meta.full_name ?? meta.name ?? session.user.email?.split('@')[0] ?? 'You',
      }
    )
  }, [data.profiles, session.user, userId])

  /** Shows the change now, saves it, and on failure says so and reloads the truth. */
  const optimistic = useCallback(
    (change: (d: AppData) => AppData, save: () => Promise<void>) => {
      setData(change)
      save()
        .then(() => reload())
        .catch((e) => {
          setNotice(`Couldn't save: ${fail(e).error}`)
          void reload()
        })
    },
    [reload],
  )

  /** Waits for the server, then reloads. */
  const run = useCallback(
    async <T,>(work: () => Promise<T>): Promise<Result<T>> => {
      try {
        const value = await work()
        await reload()
        return ok(value)
      } catch (e) {
        return fail(e)
      }
    },
    [reload],
  )

  const store = useMemo<Store>(() => {
    const tripOf = (tripId: string) => {
      const trip = dataRef.current.trips.find((t) => t.id === tripId)
      if (!trip) throw new Error('That trip is no longer available')
      return trip
    }
    return {
      data,
      me,
      mode: 'remote',
      notice,
      dismissNotice: () => setNotice(null),
      preferences,
      setPreferences,

      addEntry: (entry: Entry) => optimistic((d) => ops.addEntry(d, entry), () => api.saveEntry(sb, entry)),
      updateEntry: (entry: Entry) => optimistic((d) => ops.updateEntry(d, entry, userId), () => api.saveEntry(sb, entry)),
      deleteEntry: (entryId: string) =>
        optimistic((d) => ops.deleteEntry(d, entryId, userId, new Date().toISOString()), () => api.deleteEntry(sb, entryId)),
      setPaymentStatus: (tripId: string, row: SettleRow, next: PaymentStatus) =>
        optimistic(
          (d) => ops.setPaymentStatus(d, tripId, row, next, new Date()),
          () => api.setPaymentStatus(sb, tripOf(tripId), row, next),
        ),

      createTrip: (trip: NewTrip) => run(() => api.createTrip(sb, trip, me.displayName.split(' ')[0])),
      updateDisplayName: (name: string) => run(() => api.updateDisplayName(sb, userId, name)),
      addPaymentAccount: (account: Omit<PaymentAccount, 'id' | 'userId'>) => run(() => api.addPaymentAccount(sb, userId, account)),
      deletePaymentAccount: (accountId: string) =>
        run(async () => {
          const mine = dataRef.current.paymentAccounts.filter((a) => a.userId === userId)
          const account = mine.find((a) => a.id === accountId)
          if (!account) return
          await api.deletePaymentAccount(sb, account, mine.find((a) => a.id !== accountId)?.id ?? null)
        }),

      previewJoin: (code: string) => api.previewJoin(sb, code),
      claimName: (code: string, memberId: string) => run(() => api.claimName(sb, code, memberId)),
      joinAsNewMember: (code: string, name: string) => run(() => api.joinAsNew(sb, code, name)),
      resetMemberClaim: (memberId: string) => run(() => api.resetClaim(sb, memberId)),
      resetTripInvite: (tripId: string) => run(() => api.resetInvite(sb, tripId)),
      setTripInviteRole: (tripId: string, role: 'editor' | 'viewer') => run(() => api.setInviteRole(sb, tripId, role)),
      addTripMember: (tripId: string, name: string) => run(() => api.addMember(sb, tripId, name)),
      setMemberRole: (memberId: string, role: 'editor' | 'viewer') => run(() => api.setMemberRole(sb, memberId, role)),
      deleteTrip: (tripId: string) => run(() => api.deleteTrip(sb, tripId)),
    }
  }, [data, me, notice, preferences, setPreferences, optimistic, run, sb, userId])

  if (status === 'loading') return <div className="min-h-dvh bg-canvas" aria-busy="true" />
  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col justify-center gap-3 px-6 text-center">
        <h1 className="text-heading">Couldn't load your trips</h1>
        <p className="text-body text-ink-muted">Check your connection and try again.</p>
        {loadError && <p className="text-caption text-ink-subtle">{loadError}</p>}
        <button
          type="button"
          onClick={() => {
            setStatus('loading')
            void reload()
          }}
          className="pressable mx-auto h-12 cursor-pointer rounded-full bg-accent px-6 text-[15px] font-semibold text-on-accent"
        >
          Try again
        </button>
      </main>
    )
  }
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}
