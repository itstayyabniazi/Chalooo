// Turns a split (equal, exact or shares) into exact paisa per member.
// Every result adds up to the total, to the paisa.

import { assertPaisa, type Paisa } from './paisa'

export type MemberId = string

export interface Share {
  memberId: MemberId
  share: Paisa
}

export type Split =
  | { mode: 'equal'; members: MemberId[] }
  | { mode: 'exact'; amounts: { memberId: MemberId; amount: Paisa }[] }
  | { mode: 'shares'; weights: { memberId: MemberId; weight: number }[] }

function assertUnique(ids: MemberId[]): void {
  if (new Set(ids).size !== ids.length) throw new Error('A member appears twice in the split')
}

/**
 * Divides `total` by weight. Each member first gets the whole-paisa part of
 * their portion; the leftover paisa go one each to members in split order.
 * Rs 1,000 three ways = 333.34 + 333.33 + 333.33.
 */
function divide(total: Paisa, weights: { memberId: MemberId; weight: number }[]): Share[] {
  assertPaisa(total, 'Total')
  if (total < 0) throw new Error('Total cannot be negative')
  if (weights.length === 0) throw new Error('A split needs at least one member')
  assertUnique(weights.map((w) => w.memberId))
  for (const w of weights) {
    if (!Number.isSafeInteger(w.weight) || w.weight <= 0) {
      throw new Error(`Weight for ${w.memberId} must be a whole number above 0`)
    }
  }

  const weightSum = weights.reduce((sum, w) => sum + w.weight, 0)
  // Integer division without floats: (a - a % b) / b is exact.
  const shares = weights.map((w) => {
    const portion = total * w.weight
    if (!Number.isSafeInteger(portion)) throw new Error('Amount is too large to split')
    return { memberId: w.memberId, share: (portion - (portion % weightSum)) / weightSum }
  })

  let leftover = total - shares.reduce((sum, s) => sum + s.share, 0)
  for (let i = 0; leftover > 0; i = (i + 1) % shares.length, leftover--) {
    shares[i].share += 1
  }
  return shares
}

export function splitEqual(total: Paisa, members: MemberId[]): Share[] {
  return divide(total, members.map((memberId) => ({ memberId, weight: 1 })))
}

export function splitByShares(
  total: Paisa,
  weights: { memberId: MemberId; weight: number }[],
): Share[] {
  return divide(total, weights)
}

/**
 * How far exact amounts are from the total. 0 means they match.
 * Positive: still Rs X left to assign. Negative: Rs X too much.
 */
export function exactDifference(total: Paisa, amounts: { amount: Paisa }[]): Paisa {
  return total - amounts.reduce((sum, a) => sum + a.amount, 0)
}

export function splitExact(
  total: Paisa,
  amounts: { memberId: MemberId; amount: Paisa }[],
): Share[] {
  assertPaisa(total, 'Total')
  assertUnique(amounts.map((a) => a.memberId))
  for (const a of amounts) {
    assertPaisa(a.amount, `Amount for ${a.memberId}`)
    if (a.amount < 0) throw new Error(`Amount for ${a.memberId} cannot be negative`)
  }
  const diff = exactDifference(total, amounts)
  if (diff !== 0) throw new Error(`Exact amounts are off by ${diff} paisa`)
  return amounts.map((a) => ({ memberId: a.memberId, share: a.amount }))
}

export function resolveSplit(total: Paisa, split: Split): Share[] {
  switch (split.mode) {
    case 'equal':
      return splitEqual(total, split.members)
    case 'exact':
      return splitExact(total, split.amounts)
    case 'shares':
      return splitByShares(total, split.weights)
  }
}
