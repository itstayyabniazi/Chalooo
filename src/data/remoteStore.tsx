// The Supabase store: loads everything the signed-in person can see, and
// reloads when anyone in their trips changes something (Supabase Realtime).
//
// Works offline: entry saves, deletes and payment taps go into the phone's
// outbox first (see offline/outbox.ts) and upload in order whenever there's
// signal. The last data from the server is kept on the phone too, so the app
// opens with no signal.

import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PaymentStatus, SettleMode } from '../lib/money'
import * as phone from './offline/db'
import { applyOutbox, classifyError, unsyncedEntryIds, type OutboxItem, type OutboxOp } from './offline/outbox'
import { useOnline } from './offline/useOnline'
import { usePhonePreferences } from './preferences'
import * as api from './remote/api'
import { rowsToAppData } from './remote/mapping'
import type { AppData } from './seed'
import type { SettleRow } from './settleRows'
import { fail, ok, StoreContext, type NewTrip, type Result, type Store } from './storeContext'
import type { Entry, PaymentAccount, Profile } from './types'

const empty: AppData = { profiles: [], trips: [], members: [], entries: [], payments: [], paymentAccounts: [], activityLog: [] }
const TABLES = ['trips', 'members', 'entries', 'entry_splits', 'payments', 'payment_accounts', 'activity_log'] as const
const OFFLINE = "You're offline. Try again when you have signal."
/** How often to retry uploading while changes are waiting. */
const RETRY_MS = 20_000

type Status = 'loading' | 'ready' | 'error'

export function RemoteStoreProvider({ sb, session, children }: { sb: SupabaseClient; session: Session; children: ReactNode }) {
  const userId = session.user.id
  // The server's data as last loaded, and the changes still waiting to upload.
  const [server, setServer] = useState<AppData>(empty)
  const [outbox, setOutbox] = useState<OutboxItem[]>([])
  const [syncedAt, setSyncedAt] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [preferences, setPreferences] = usePhonePreferences(userId)
  const online = useOnline()

  // What the screens show: the server's data with waiting changes on top.
  const data = useMemo(() => applyOutbox(server, outbox, userId), [server, outbox, userId])
  const unsynced = useMemo(() => unsyncedEntryIds(outbox), [outbox])

  // The latest values, for work that runs after a render (not used for drawing).
  const serverRef = useRef(server)
  const outboxRef = useRef(outbox)
  const syncedAtRef = useRef(syncedAt)
  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])

  const commitServer = useCallback((next: AppData) => {
    serverRef.current = next
    setServer(next)
  }, [])
  const commitOutbox = useCallback((next: OutboxItem[]) => {
    outboxRef.current = next
    setOutbox(next)
  }, [])

  const reload = useCallback(async () => {
    try {
      const next = rowsToAppData(await api.loadAll(sb))
      const at = new Date().toISOString()
      commitServer(next)
      syncedAtRef.current = at
      setSyncedAt(at)
      setStatus('ready')
      setLoadError(null)
      void phone.writeCache(userId, next, at).catch(() => {})
    } catch (e) {
      setLoadError(fail(e).error)
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [sb, userId, commitServer])

  const upload = useCallback(
    async (op: OutboxOp) => {
      switch (op.kind) {
        case 'save':
          return api.saveEntry(sb, op.entry)
        case 'delete':
          return api.deleteEntry(sb, op.entryId)
        case 'payment': {
          const trip = serverRef.current.trips.find((t) => t.id === op.tripId)
          if (!trip) throw new Error('That trip is no longer available')
          return api.setPaymentStatus(sb, trip, op.row, op.status)
        }
      }
    },
    [sb],
  )

  // Uploads waiting changes in order, then reloads. Stops at the first one that
  // fails for lack of signal; drops (and reports) one the server refuses.
  const flushing = useRef(false)
  const flushAgain = useRef(false)
  const flush = useCallback(async () => {
    if (flushing.current) {
      flushAgain.current = true
      return
    }
    flushing.current = true
    try {
      do {
        flushAgain.current = false
        let changed = false
        for (const item of [...outboxRef.current]) {
          try {
            await upload(item.op)
            // The server has it now: fold it into our copy of the server's data.
            commitServer(applyOutbox(serverRef.current, [item], userId))
          } catch (e) {
            if (classifyError(e, navigator.onLine) === 'retry') break
            setNotice(`Couldn't save: ${fail(e).error}`)
          }
          changed = true
          commitOutbox(outboxRef.current.filter((i) => i.seq !== item.seq))
          await phone.removeFromOutbox(item.seq).catch(() => {})
        }
        if (changed && syncedAtRef.current) void phone.writeCache(userId, serverRef.current, syncedAtRef.current).catch(() => {})
        if (navigator.onLine) await reload()
      } while (flushAgain.current)
    } finally {
      flushing.current = false
    }
  }, [upload, reload, commitServer, commitOutbox, userId])

  /** Puts a change in the outbox (shown straight away) and tries to upload it. */
  const enqueue = useCallback(
    (op: OutboxOp) => {
      void phone
        .queue(userId, op)
        // No phone storage (some private windows): keep it in memory only.
        .catch((): OutboxItem => ({ seq: -Date.now() - Math.random(), userId, op, queuedAt: new Date().toISOString() }))
        .then((item) => {
          commitOutbox([...outboxRef.current, item])
          void flush()
        })
    },
    [userId, commitOutbox, flush],
  )

  // Start: show what's saved on the phone, then catch up with the server.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [cached, waiting] = await Promise.all([
        phone.readCache(userId).catch(() => undefined),
        phone.readOutbox(userId).catch(() => [] as OutboxItem[]),
      ])
      if (cancelled) return
      commitOutbox(waiting)
      if (cached) {
        commitServer(cached.data)
        syncedAtRef.current = cached.syncedAt
        setSyncedAt(cached.syncedAt)
        setStatus('ready')
      }
      if (navigator.onLine) await flush()
      else if (!cached) setStatus('error')
    })()
    return () => {
      cancelled = true
    }
  }, [userId, flush, commitOutbox, commitServer])

  // Live updates: any change in a table we can see triggers a (debounced)
  // reload. Row Level Security filters what each person receives.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void reload(), 250)
    }
    const channel = sb.channel(`chalooo-${userId}`)
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, soon)
    channel.subscribe()
    // Catch up when the phone comes back to the app.
    const onVisible = () => document.visibilityState === 'visible' && void flush()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      void sb.removeChannel(channel)
    }
  }, [sb, userId, reload, flush])

  // Signal is back: upload. While changes wait, keep trying now and then too,
  // since phones don't always notice the connection returning.
  useEffect(() => {
    if (online) void flush()
  }, [online, flush])
  const waiting = outbox.length > 0
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => void flush(), RETRY_MS)
    return () => clearInterval(timer)
  }, [waiting, flush])

  const me: Profile = useMemo(() => {
    const meta = session.user.user_metadata as { full_name?: string; name?: string }
    return (
      data.profiles.find((p) => p.id === userId) ?? {
        id: userId,
        displayName: meta.full_name ?? meta.name ?? session.user.email?.split('@')[0] ?? 'You',
      }
    )
  }, [data.profiles, session.user, userId])

  /** For things that need the server right away (creating a trip, joining): waits, then reloads. */
  const run = useCallback(
    async <T,>(work: () => Promise<T>): Promise<Result<T>> => {
      if (!navigator.onLine) return { ok: false, error: OFFLINE }
      try {
        const value = await work()
        await reload()
        return ok(value)
      } catch (e) {
        return classifyError(e, navigator.onLine) === 'retry' ? { ok: false, error: OFFLINE } : fail(e)
      }
    },
    [reload],
  )

  const store = useMemo<Store>(() => {
    return {
      data,
      me,
      mode: 'remote',
      sync: { online, unsynced, syncedAt },
      notice,
      dismissNotice: () => setNotice(null),
      preferences,
      setPreferences,

      addEntry: (entry: Entry) => enqueue({ kind: 'save', entry, isNew: true }),
      updateEntry: (entry: Entry) => enqueue({ kind: 'save', entry, isNew: false }),
      deleteEntry: (entryId: string) => enqueue({ kind: 'delete', entryId, at: new Date().toISOString() }),
      setPaymentStatus: (tripId: string, row: SettleRow, next: PaymentStatus) =>
        enqueue({ kind: 'payment', tripId, row, status: next, at: new Date().toISOString() }),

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
      setSettleMode: (tripId: string, mode: SettleMode) => run(() => api.setSettleMode(sb, tripId, mode)),
    }
  }, [data, me, online, unsynced, syncedAt, notice, preferences, setPreferences, enqueue, run, sb, userId])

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
