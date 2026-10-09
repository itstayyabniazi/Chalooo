// Local sample data used until Supabase is connected (Step 6).
// The Swat Trip comes straight from design/sample-trip.json.

import sample from '../../design/sample-trip.json'
import type { Category } from '../lib/categories'
import { resolveSplit, splitEqual, type Split } from '../lib/money'
import type { ActivityLogRow, Entry, Member, PaymentAccount, PaymentRecord, Profile, Trip } from './types'

export const currentUser: Profile = { id: 'user-tayyab', displayName: 'Tayyab Niazi' }

const friends = [
  { key: 'tayyab', name: 'Tayyab', userId: 'user-tayyab' },
  { key: 'taha', name: 'Taha', userId: 'user-taha' },
  { key: 'ahmed', name: 'Ahmed', userId: 'user-ahmed' },
  { key: 'waiz', name: 'Waiz', userId: 'user-waiz' },
]

function makeMembers(
  tripId: string,
  prefix: string,
  joinedAt: string,
  extra: { key: string; name: string; userId: string | null }[] = [],
) {
  return [...friends, ...extra].map<Member>((f, i) => ({
    id: `${prefix}${f.key}`,
    tripId,
    name: f.name,
    userId: f.userId,
    role: i === 0 ? 'owner' : 'editor',
    joinedAt: f.userId ? joinedAt : null,
  }))
}

function entry(partial: Partial<Entry> & Pick<Entry, 'id' | 'tripId' | 'type' | 'amount' | 'date' | 'createdAt'>): Entry {
  return {
    title: '',
    category: 'other',
    paidBy: null,
    spentBy: null,
    fromMember: null,
    toMember: null,
    note: '',
    split: null,
    shares: [],
    createdBy: currentUser.id,
    updatedAt: partial.createdAt,
    deletedAt: null,
    ...partial,
  }
}

// ---- Swat Trip (from the design sample) ----

const swat: Trip = {
  id: 'swat',
  name: sample.trip.name,
  poolEnabled: sample.trip.pool_enabled,
  inviteCode: 'k7Fq9xLm2Rt8',
  inviteRole: 'editor',
  // Drawn with fewest payments in the design screens.
  settleMode: 'fewest',
  createdBy: 'tayyab',
  createdAt: '2026-09-22T18:00:00+05:00',
}

// Swat members keep the sample's ids (tayyab, taha, …) so the numbers line up with the design.
const swatMembers = makeMembers(swat.id, '', swat.createdAt)

const categoryByTitle: Record<string, Category> = {
  'Hotel, Kalam': 'stay',
  'Petrol, Mingora': 'petrol',
  'Guest house, Malam Jabba': 'stay',
  'Dinner at Marghazar': 'food',
  Petrol: 'petrol',
  'Jeep to Mahodand': 'transport',
  Peaches: 'snacks',
  'Meals, day 2 and 3': 'food',
  Snacks: 'snacks',
}

// The sample has dates only; these times match the design screens.
const timeByIndex = ['10:05', '10:06', '10:08', '10:12', '14:30', '11:15', '13:20', '21:40', '17:05', '10:00', '09:30', '16:45', '13:00', '18:30']

type SampleSplit = { mode: 'equal'; members: string[] } | { mode: 'exact'; amounts: Record<string, number> }
function toSplit(s: SampleSplit): Split {
  return s.mode === 'equal'
    ? s
    : { mode: 'exact', amounts: Object.entries(s.amounts).map(([memberId, amount]) => ({ memberId, amount })) }
}

const swatEntries: Entry[] = sample.entries.map((e, i) => {
  const createdAt = `${e.date}T${timeByIndex[i]}:00+05:00`
  const split = 'split' in e ? toSplit(e.split as SampleSplit) : null
  const title = 'title' in e && e.title ? e.title : ''
  const base = { id: `swat-${i + 1}`, tripId: swat.id, amount: e.amount, date: e.date, createdAt, title }
  switch (e.type) {
    case 'deposit':
      return entry({ ...base, type: 'deposit', paidBy: e.member!, title: 'Deposit' })
    case 'handover':
      return entry({ ...base, type: 'handover', fromMember: e.from!, toMember: e.to!, title: 'Cash handover' })
    case 'pool_spend':
      return entry({
        ...base,
        type: 'pool_spend',
        spentBy: e.spent_by!,
        category: categoryByTitle[title] ?? 'other',
        split,
        shares: resolveSplit(e.amount, split!),
      })
    default:
      return entry({
        ...base,
        type: 'expense',
        paidBy: e.paid_by!,
        category: categoryByTitle[title] ?? 'other',
        split,
        shares: resolveSplit(e.amount, split!),
      })
  }
})

// Dinner was edited once, as shown on the entry details screen.
const dinner = swatEntries.find((e) => e.title === 'Dinner at Marghazar')!
dinner.updatedAt = '2026-09-25T22:05:00+05:00'

// ---- Café Fridays (no pool, you owe Rs 450) ----

const cafe: Trip = {
  id: 'cafe',
  name: 'Café Fridays',
  poolEnabled: false,
  inviteCode: 'Qm3zP8vT1xYw',
  inviteRole: 'editor',
  createdBy: 'cafe-taha',
  createdAt: '2026-08-01T20:00:00+05:00',
}
const cafeMembers = makeMembers(cafe.id, 'cafe-', cafe.createdAt, [{ key: 'hamza', name: 'Hamza', userId: null }])
cafeMembers[0].role = 'editor'
cafeMembers[1].role = 'owner'
const cafeIds = cafeMembers.map((m) => m.id)

const cafeEntries: Entry[] = [
  entry({
    id: 'cafe-1',
    tripId: cafe.id,
    type: 'expense',
    amount: 225000,
    title: 'Coffee at Gloria Jeans',
    category: 'food',
    date: '2026-09-27',
    createdAt: '2026-09-27T19:30:00+05:00',
    paidBy: 'cafe-taha',
    split: { mode: 'equal', members: cafeIds },
    shares: splitEqual(225000, cafeIds),
  }),
]

// ---- Murree weekend (settled in July) ----

const murree: Trip = {
  id: 'murree',
  name: 'Murree weekend',
  poolEnabled: false,
  inviteCode: 'Hs5bN2kLq9Ze',
  inviteRole: 'editor',
  // Drawn with fewest payments in the design screens.
  settleMode: 'fewest',
  createdBy: 'murree-tayyab',
  createdAt: '2026-07-10T09:00:00+05:00',
}
const murreeMembers = makeMembers(murree.id, 'murree-', murree.createdAt)
const murreeIds = murreeMembers.map((m) => m.id)

const murreeEntries: Entry[] = [
  entry({
    id: 'murree-1',
    tripId: murree.id,
    type: 'expense',
    amount: 1600000,
    title: 'Car rental',
    category: 'transport',
    date: '2026-07-11',
    createdAt: '2026-07-11T08:30:00+05:00',
    paidBy: 'murree-tayyab',
    split: { mode: 'equal', members: murreeIds },
    shares: splitEqual(1600000, murreeIds),
  }),
  entry({
    id: 'murree-2',
    tripId: murree.id,
    type: 'expense',
    amount: 480000,
    title: 'Dinner at Mall Road',
    category: 'food',
    date: '2026-07-11',
    createdAt: '2026-07-11T21:00:00+05:00',
    paidBy: 'murree-taha',
    split: { mode: 'equal', members: murreeIds },
    shares: splitEqual(480000, murreeIds),
  }),
]

// Everyone paid back in July, so Murree shows as settled.
const murreePayments: PaymentRecord[] = [
  { from: 'murree-ahmed', to: 'murree-tayyab', amount: 520000 },
  { from: 'murree-waiz', to: 'murree-tayyab', amount: 520000 },
  { from: 'murree-taha', to: 'murree-tayyab', amount: 40000 },
].map((p, i) => ({
  ...p,
  id: `murree-pay-${i + 1}`,
  tripId: murree.id,
  status: 'received',
  sentAt: '2026-07-14T12:00:00+05:00',
  receivedAt: '2026-07-14T18:00:00+05:00',
}))

// ---- Payment accounts ----

const paymentAccounts: PaymentAccount[] = [
  { id: 'acc-1', userId: 'user-tayyab', kind: 'easypaisa', accountTitle: 'Tayyab Niazi', numberOrIban: '03457654321', bankName: null, isPrimary: true },
  { id: 'acc-2', userId: 'user-tayyab', kind: 'wallet', accountTitle: 'Tayyab Niazi', numberOrIban: '03001234567', bankName: 'JazzCash', isPrimary: false },
  { id: 'acc-3', userId: 'user-tayyab', kind: 'bank', accountTitle: 'Tayyab Niazi', numberOrIban: '01234567890123', bankName: 'Meezan Bank', isPrimary: false },
  { id: 'acc-4', userId: 'user-waiz', kind: 'easypaisa', accountTitle: 'Waiz Ahmed', numberOrIban: '03331122334', bankName: null, isPrimary: true },
]

const activityLog: ActivityLogRow[] = [
  {
    id: 'log-1',
    tripId: swat.id,
    entryId: dinner.id,
    actorUserId: 'user-taha',
    action: 'update',
    before: { amount: 320000 },
    after: { amount: 327000 },
    createdAt: '2026-09-25T22:05:00+05:00',
  },
]

export interface AppData {
  profiles: Profile[]
  trips: Trip[]
  members: Member[]
  entries: Entry[]
  payments: PaymentRecord[]
  paymentAccounts: PaymentAccount[]
  activityLog: ActivityLogRow[]
}

export function seedData(): AppData {
  return structuredClone({
    profiles: friends.map((f) => (f.userId === currentUser.id ? currentUser : { id: f.userId, displayName: f.name })),
    trips: [swat, cafe, murree],
    members: [...swatMembers, ...cafeMembers, ...murreeMembers],
    entries: [...swatEntries, ...cafeEntries, ...murreeEntries],
    payments: murreePayments,
    paymentAccounts,
    activityLog,
  })
}
