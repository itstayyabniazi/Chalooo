// Edit history lines for the entry details screen:
// "Taha changed the amount" / "Rs 3,200 to Rs 3,270, Fri 25 Sep, 10:05 pm".

import type { ActivityLogRow, Entry } from '../data/types'
import { categories } from './categories'
import { momentLabel } from './dates'
import { formatRs } from './money'

export interface HistoryLine {
  id: string
  actorUserId: string
  /** "changed the amount", "edited this", "added this", "deleted this". */
  what: string
  detail: string
}

function changes(before: Partial<Entry>, after: Partial<Entry>, nameOf: (id: string) => string) {
  const list: { what: string; detail: string }[] = []
  if (before.amount !== undefined && after.amount !== undefined && before.amount !== after.amount) {
    list.push({ what: 'the amount', detail: `${formatRs(before.amount)} to ${formatRs(after.amount)}` })
  }
  if (before.title !== undefined && after.title !== undefined && before.title !== after.title) {
    list.push({ what: 'the name', detail: `"${before.title}" to "${after.title}"` })
  }
  if (before.category && after.category && before.category !== after.category) {
    list.push({ what: 'the category', detail: `${categories[before.category].label} to ${categories[after.category].label}` })
  }
  if (before.paidBy !== undefined && after.paidBy !== undefined && before.paidBy !== after.paidBy) {
    list.push({ what: 'who paid', detail: `${nameOf(before.paidBy ?? '')} to ${nameOf(after.paidBy ?? '')}` })
  }
  if (before.spentBy !== undefined && after.spentBy !== undefined && before.spentBy !== after.spentBy) {
    list.push({ what: 'who spent it', detail: `${nameOf(before.spentBy ?? '')} to ${nameOf(after.spentBy ?? '')}` })
  }
  if (before.shares && after.shares && JSON.stringify(before.shares) !== JSON.stringify(after.shares) && before.amount === after.amount) {
    list.push({ what: 'the split', detail: 'New split' })
  }
  if (before.note !== undefined && after.note !== undefined && before.note !== after.note) {
    list.push({ what: 'the note', detail: after.note ? `"${after.note}"` : 'Removed the note' })
  }
  return list
}

/** Newest first, ending with who added the entry. */
export function entryHistory(
  entry: Entry,
  log: ActivityLogRow[],
  nameOf: (memberId: string) => string,
  now: Date = new Date(),
): HistoryLine[] {
  const lines: HistoryLine[] = log
    .filter((row) => row.entryId === entry.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((row) => {
      const when = momentLabel(row.createdAt, now)
      if (row.action === 'delete') return { id: row.id, actorUserId: row.actorUserId, what: 'deleted this', detail: when }
      const list = changes(row.before ?? {}, row.after ?? {}, nameOf)
      if (list.length === 1) return { id: row.id, actorUserId: row.actorUserId, what: `changed ${list[0].what}`, detail: `${list[0].detail}, ${when}` }
      const summary = list.map((c) => c.what.replace(/^the /, '')).join(', ')
      return {
        id: row.id,
        actorUserId: row.actorUserId,
        what: 'edited this',
        detail: list.length ? `Changed ${summary}, ${when}` : when,
      }
    })
  lines.push({ id: `${entry.id}-created`, actorUserId: entry.createdBy, what: 'added this', detail: momentLabel(entry.createdAt, now) })
  return lines
}
