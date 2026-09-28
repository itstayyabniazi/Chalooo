// The Swat Trip from design/sample-trip.json, converted to the money core's
// shapes. Used by the tests and by screens until Supabase is connected.

import sample from '../../design/sample-trip.json'
import type { Category } from '../lib/categories'
import { resolveSplit, type LedgerEntry, type Split, type TripInput } from '../lib/money'

type SampleEntry = (typeof sample.entries)[number]
type SampleSplit = { mode: 'equal'; members: string[] } | { mode: 'exact'; amounts: Record<string, number> }

export interface SampleEntryView {
  entry: LedgerEntry
  title: string
  date: string
  category: Category
}

function toSplit(split: SampleSplit): Split {
  if (split.mode === 'equal') return split
  return {
    mode: 'exact',
    amounts: Object.entries(split.amounts).map(([memberId, amount]) => ({ memberId, amount })),
  }
}

function toEntry(e: SampleEntry): LedgerEntry {
  const split = 'split' in e ? toSplit(e.split as SampleSplit) : null
  switch (e.type) {
    case 'expense':
      return { type: 'expense', amount: e.amount, paidBy: e.paid_by!, shares: resolveSplit(e.amount, split!) }
    case 'deposit':
      return { type: 'deposit', amount: e.amount, member: e.member! }
    case 'pool_spend':
      return { type: 'pool_spend', amount: e.amount, spentBy: e.spent_by, shares: resolveSplit(e.amount, split!) }
    case 'handover':
      return { type: 'handover', amount: e.amount, from: e.from!, to: e.to! }
    default:
      throw new Error(`Unknown entry type ${e.type}`)
  }
}

// The sample file has no categories; these match the icons in the design screens.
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

export const sampleMembers = sample.trip.members.map((m) => ({ id: m.id, name: m.name }))
export const sampleViewerId = sample.trip.members.find((m) => 'is_viewer' in m && m.is_viewer)!.id
export const sampleTripName = sample.trip.name

export const sampleTripInput: TripInput = {
  memberIds: sample.trip.members.map((m) => m.id),
  poolEnabled: sample.trip.pool_enabled,
  creatorId: sample.trip.members[0].id,
  entries: sample.entries.map(toEntry),
}

export const sampleEntries: SampleEntryView[] = sample.entries.map((e) => ({
  entry: toEntry(e),
  title: 'title' in e && e.title ? e.title : '',
  date: e.date,
  category: ('title' in e && e.title && categoryByTitle[e.title]) || 'other',
}))

export const sampleExpected = sample.expected
