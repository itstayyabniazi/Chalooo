// App data shapes. They mirror the Supabase tables planned in CLAUDE.md, so
// switching from local sample data to Supabase (Step 6) doesn't touch screens.

import type { Category } from '../lib/categories'
import type { Paisa, PaymentStatus, SettleMode, Share, Split } from '../lib/money'

export type Role = 'owner' | 'editor' | 'viewer'

export interface Profile {
  /** Supabase auth user id. */
  id: string
  displayName: string
}

export interface Trip {
  id: string
  name: string
  poolEnabled: boolean
  inviteCode: string
  inviteRole: 'editor' | 'viewer'
  /** How Settle up plans payments; missing means 'direct'. See lib/money/settle.ts. */
  settleMode?: SettleMode
  /** Member id of the creator; holds the pool cash until the first handover. */
  createdBy: string
  createdAt: string
  /**
   * The database's row id for the hidden pool member. The app calls the pool
   * 'pool'; this lets writes translate back. Null in sample data.
   */
  poolMemberId?: string | null
}

export interface Member {
  id: string
  tripId: string
  name: string
  /** Null until a friend joins and claims this name. */
  userId: string | null
  role: Role
  /** When the friend claimed this name. Null until they join. */
  joinedAt: string | null
}

export type EntryType = 'expense' | 'deposit' | 'pool_spend' | 'handover'

export interface Entry {
  /** Client-generated UUID, so offline entries sync without duplicates. */
  id: string
  tripId: string
  type: EntryType
  amount: Paisa
  title: string
  category: Category
  /** Calendar day of the entry, YYYY-MM-DD. */
  date: string
  /** expense: who paid. deposit: who put money in. */
  paidBy: string | null
  /** pool_spend: who physically paid from the pool (display only). */
  spentBy: string | null
  /** handover: pool cash moved from → to. */
  fromMember: string | null
  toMember: string | null
  note: string
  /** How the split was chosen, so editing can show the same controls. */
  split: Split | null
  /** Resolved paisa per member (entry_splits). Empty for deposits and handovers. */
  shares: Share[]
  createdBy: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export interface PaymentRecord {
  id: string
  tripId: string
  from: string
  to: string
  amount: Paisa
  status: PaymentStatus
  sentAt: string | null
  receivedAt: string | null
}

export interface PaymentAccount {
  id: string
  userId: string
  /** 'wallet' is any other mobile wallet (JazzCash, SadaPay, NayaPay…). */
  kind: 'easypaisa' | 'wallet' | 'bank'
  accountTitle: string
  numberOrIban: string
  /** The bank's name, or a wallet's name when known ("JazzCash"). */
  bankName: string | null
  isPrimary: boolean
}

export interface Preferences {
  /** Split mode new expenses start with. */
  defaultSplit: 'equal' | 'exact' | 'shares'
  /** In-app notifications for new entries and payments (push comes after Phase 1). */
  notifications: boolean
}

export const defaultPreferences: Preferences = { defaultSplit: 'equal', notifications: true }

export interface ActivityLogRow {
  id: string
  tripId: string
  entryId: string
  actorUserId: string
  action: 'create' | 'update' | 'delete'
  before: Partial<Entry> | null
  after: Partial<Entry> | null
  createdAt: string
}
