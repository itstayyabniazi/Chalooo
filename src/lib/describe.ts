// The words under each entry: "Waiz paid, 4 ways", "Pool, spent by you",
// and what it means for the viewer: "you owe 300", "you lent 1,300".

import type { Entry } from '../data/types'
import type { Paisa } from './money'

export interface EntryContext {
  viewerId: string | null
  nameOf: (memberId: string) => string
}

export type ViewerEffect =
  | { kind: 'owe'; amount: Paisa }
  | { kind: 'lent'; amount: Paisa }
  | { kind: 'pool' }
  | { kind: 'handover' }
  | { kind: 'deposit'; amount: Paisa }
  | { kind: 'none' }

/** "you" for the viewer, their name for everyone else. */
function who(id: string | null, ctx: EntryContext, capital = false): string {
  if (id && id === ctx.viewerId) return capital ? 'You' : 'you'
  return id ? ctx.nameOf(id) : 'Someone'
}

/** "you and Taha", "4 ways", "for Waiz". */
function splitWords(entry: Entry, ctx: EntryContext): string {
  const ids = entry.shares.map((s) => s.memberId)
  if (ids.length === 1) return `for ${who(ids[0], ctx)}`
  if (ids.length === 2) {
    // The viewer comes first: "you and Taha".
    const [a, b] = ids[1] === ctx.viewerId ? [ids[1], ids[0]] : ids
    return `${who(a, ctx)} and ${who(b, ctx)}`
  }
  return `${ids.length} ways`
}

/** Row title. Handovers are named after where the cash went. */
export function entryTitle(entry: Entry, ctx: EntryContext): string {
  if (entry.type === 'handover') return `Cash handed to ${who(entry.toMember, ctx)}`
  if (entry.type === 'deposit') return `Deposit from ${who(entry.paidBy, ctx)}`
  return entry.title
}

export function entrySubtitle(entry: Entry, ctx: EntryContext): string {
  switch (entry.type) {
    case 'expense':
      return `${who(entry.paidBy, ctx, true)} paid, ${splitWords(entry, ctx)}`
    case 'pool_spend':
      return `Pool, spent by ${who(entry.spentBy, ctx)}`
    case 'deposit':
      return 'Into the pool'
    case 'handover':
      return `Pool cash, from ${who(entry.fromMember, ctx)}`
  }
}

export function viewerEffect(entry: Entry, viewerId: string | null): ViewerEffect {
  switch (entry.type) {
    case 'pool_spend':
      return { kind: 'pool' }
    case 'handover':
      return { kind: 'handover' }
    case 'deposit':
      return { kind: 'deposit', amount: entry.amount }
    case 'expense': {
      if (!viewerId) return { kind: 'none' }
      const yourShare = entry.shares.find((s) => s.memberId === viewerId)?.share ?? 0
      if (entry.paidBy === viewerId) {
        const lent = entry.amount - yourShare
        return lent > 0 ? { kind: 'lent', amount: lent } : { kind: 'none' }
      }
      return yourShare > 0 ? { kind: 'owe', amount: yourShare } : { kind: 'none' }
    }
  }
}
