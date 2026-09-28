// Logic behind the New entry sheet: turning what's typed into a valid split,
// the live summary line, and a category guess from the title.

import type { Category } from './categories'
import { exactDifference, formatRs, parseRupees, resolveSplit, type Paisa, type Share, type Split } from './money'

export type SplitMode = 'equal' | 'exact' | 'shares'

export interface SplitDraft {
  mode: SplitMode
  /** equal: who is in the split. */
  selected: string[]
  /** exact: typed rupee amounts per member ('' means not in the split). */
  exact: Record<string, string>
  /** shares: weight per member (0 means not in the split). */
  weights: Record<string, number>
}

export type SplitResult = { ok: true; split: Split; shares: Share[] } | { ok: false; reason: string }

/** Rupee text to paisa, where empty or zero means 0. Null when it isn't a valid amount. */
function parseOptional(text: string): Paisa | null {
  const t = text.trim()
  if (t === '' || /^0*\.?0*$/.test(t)) return 0
  return parseRupees(t)
}

/**
 * Builds the split for `amount` from the draft. `memberOrder` is the trip's
 * member order, which also decides who gets leftover paisa.
 */
export function buildSplit(
  amount: Paisa | null,
  draft: SplitDraft,
  memberOrder: string[],
  nameOf: (id: string) => string,
): SplitResult {
  if (amount === null) return { ok: false, reason: 'Enter an amount' }

  let split: Split
  switch (draft.mode) {
    case 'equal': {
      const members = memberOrder.filter((id) => draft.selected.includes(id))
      if (members.length === 0) return { ok: false, reason: 'Pick who to split with' }
      split = { mode: 'equal', members }
      break
    }
    case 'exact': {
      const amounts: { memberId: string; amount: Paisa }[] = []
      for (const id of memberOrder) {
        const value = parseOptional(draft.exact[id] ?? '')
        if (value === null) return { ok: false, reason: `Check the amount for ${nameOf(id)}` }
        if (value > 0) amounts.push({ memberId: id, amount: value })
      }
      if (amounts.length === 0) return { ok: false, reason: 'Enter who owes what' }
      const diff = exactDifference(amount, amounts)
      if (diff > 0) return { ok: false, reason: `${formatRs(diff)} left to assign` }
      if (diff < 0) return { ok: false, reason: `${formatRs(-diff)} more than the total` }
      split = { mode: 'exact', amounts }
      break
    }
    case 'shares': {
      const weights = memberOrder
        .filter((id) => (draft.weights[id] ?? 0) > 0)
        .map((id) => ({ memberId: id, weight: draft.weights[id] }))
      if (weights.length === 0) return { ok: false, reason: 'Give at least one person a share' }
      split = { mode: 'shares', weights }
      break
    }
  }
  return { ok: true, split, shares: resolveSplit(amount, split) }
}

/** "Rs 817.50 each" or "Rs 333.33 to Rs 333.34 each". Null if shares differ a lot (exact / weighted). */
export function eachLabel(shares: Share[]): string | null {
  const values = shares.map((s) => s.share)
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (min === max) return `${formatRs(min)} each`
  if (max - min === 1) return `${formatRs(min)} to ${formatRs(max)} each`
  return null
}

/** The line under an expense: "Rs 817.50 each. You lent Rs 2,452.50". */
export function expenseSummary(
  amount: Paisa,
  shares: Share[],
  paidBy: string,
  viewerId: string | null,
  nameOf: (id: string) => string,
): string {
  const parts: string[] = []
  const each = eachLabel(shares)
  if (each) parts.push(each)

  const yourShare = shares.find((s) => s.memberId === viewerId)?.share ?? 0
  if (viewerId && paidBy === viewerId) {
    const lent = amount - yourShare
    parts.push(lent > 0 ? `You lent ${formatRs(lent)}` : 'Just for you')
  } else if (yourShare > 0) {
    parts.push(`You owe ${nameOf(paidBy)} ${formatRs(yourShare)}`)
  } else if (viewerId) {
    parts.push("You're not in this one")
  }
  return parts.join('. ')
}

/** The line under a pool spend: "Rs 400 each. Pool left after this: Rs 4,200". */
export function poolSpendSummary(amount: Paisa, shares: Share[], poolLeft: Paisa): string {
  const after = poolLeft - amount
  const pool = after >= 0 ? `Pool left after this: ${formatRs(after)}` : `Pool will be short by ${formatRs(-after)}`
  const each = eachLabel(shares)
  return each ? `${each}. ${pool}` : pool
}

const keywords: [Category, RegExp][] = [
  ['petrol', /\b(petrol|fuel|diesel|cng|gas station)\b/i],
  ['stay', /\b(hotel|guest ?house|room|stay|hostel|resort|airbnb|hut|camp(ing)?)\b/i],
  ['transport', /\b(jeep|taxi|cab|car|bus|van|rickshaw|uber|careem|indrive|ride|ticket|toll|chairlift|parking|fare|train|flight|boat)\b/i],
  ['snacks', /\b(snacks?|chips|fruit|peach(es)?|apples?|ice ?cream|juice|biscuits?|corn|chocolate)\b/i],
  ['food', /\b(dinner|lunch|breakfast|meal|meals|food|chai|tea|coffee|café|cafe|restaurant|bbq|karahi|biryani|pizza|burger|dhaba)\b/i],
  ['shopping', /\b(shop|shopping|market|bazaar|clothes|shawl|souvenir|grocer(y|ies)|mart)\b/i],
]

/** Best guess at a category from the title; "other" when nothing matches. */
export function guessCategory(title: string): Category {
  return keywords.find(([, re]) => re.test(title))?.[0] ?? 'other'
}

/**
 * Keeps typed text to a valid rupee amount with thousands separators:
 * "3270" → "3,270", "817.5" stays, a third decimal is dropped.
 */
export function formatTypedAmount(text: string): string {
  const cleaned = text.replace(/[^\d.]/g, '')
  const [whole, ...rest] = cleaned.split('.')
  const digits = whole.replace(/^0+(?=\d)/, '')
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return rest.length > 0 ? `${grouped || '0'}.${rest.join('').slice(0, 2)}` : grouped
}
