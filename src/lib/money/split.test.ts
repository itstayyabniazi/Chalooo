import { describe, expect, it } from 'vitest'
import { exactDifference, splitByShares, splitEqual, splitExact } from './split'

const sum = (shares: { share: number }[]) => shares.reduce((s, x) => s + x.share, 0)

describe('splitEqual', () => {
  it('gives leftover paisa one each in split order', () => {
    expect(splitEqual(100000, ['a', 'b', 'c'])).toEqual([
      { memberId: 'a', share: 33334 },
      { memberId: 'b', share: 33333 },
      { memberId: 'c', share: 33333 },
    ])
  })

  it('follows the order of the split, not alphabetical order', () => {
    const shares = splitEqual(100000, ['waiz', 'ahmed', 'taha'])
    expect(shares[0]).toEqual({ memberId: 'waiz', share: 33334 })
  })

  it('handles two leftover paisa', () => {
    expect(splitEqual(11, ['a', 'b', 'c']).map((s) => s.share)).toEqual([4, 4, 3])
  })

  it('splits evenly when it divides', () => {
    expect(splitEqual(327000, ['a', 'b', 'c', 'd']).map((s) => s.share)).toEqual([81750, 81750, 81750, 81750])
  })

  it('works with a single member', () => {
    expect(splitEqual(999, ['a'])).toEqual([{ memberId: 'a', share: 999 }])
  })

  it('rejects empty or duplicate members', () => {
    expect(() => splitEqual(100, [])).toThrow()
    expect(() => splitEqual(100, ['a', 'a'])).toThrow()
  })

  it('always adds up to the total', () => {
    for (let total = 1; total < 2000; total += 7) {
      for (let n = 1; n <= 7; n++) {
        const ids = Array.from({ length: n }, (_, i) => `m${i}`)
        expect(sum(splitEqual(total, ids))).toBe(total)
      }
    }
  })
})

describe('splitByShares', () => {
  it('weights members', () => {
    // Taha counts as 2: Rs 1,000 = 500 + 250 + 250
    expect(splitByShares(100000, [
      { memberId: 'taha', weight: 2 },
      { memberId: 'ahmed', weight: 1 },
      { memberId: 'waiz', weight: 1 },
    ])).toEqual([
      { memberId: 'taha', share: 50000 },
      { memberId: 'ahmed', share: 25000 },
      { memberId: 'waiz', share: 25000 },
    ])
  })

  it('gives leftover paisa one each in split order', () => {
    // 100 paisa, weights 2:1:1:1:1 (sum 6): floors 33,16,16,16,16 = 97, leftover 3
    expect(splitByShares(100, [
      { memberId: 'a', weight: 2 },
      { memberId: 'b', weight: 1 },
      { memberId: 'c', weight: 1 },
      { memberId: 'd', weight: 1 },
      { memberId: 'e', weight: 1 },
    ]).map((s) => s.share)).toEqual([34, 17, 17, 16, 16])
  })

  it('rejects zero, negative or fractional weights', () => {
    expect(() => splitByShares(100, [{ memberId: 'a', weight: 0 }])).toThrow()
    expect(() => splitByShares(100, [{ memberId: 'a', weight: -1 }])).toThrow()
    expect(() => splitByShares(100, [{ memberId: 'a', weight: 1.5 }])).toThrow()
  })

  it('always adds up to the total', () => {
    for (let total = 1; total < 5000; total += 13) {
      const weights = [3, 1, 2, 5, 1].map((weight, i) => ({ memberId: `m${i}`, weight }))
      expect(sum(splitByShares(total, weights))).toBe(total)
    }
  })
})

describe('exact splits', () => {
  it('reports the difference from the total', () => {
    expect(exactDifference(1000, [{ amount: 600 }, { amount: 300 }])).toBe(100)
    expect(exactDifference(1000, [{ amount: 600 }, { amount: 500 }])).toBe(-100)
    expect(exactDifference(1000, [{ amount: 600 }, { amount: 400 }])).toBe(0)
  })

  it('accepts amounts that match the total', () => {
    expect(splitExact(260000, [
      { memberId: 'tayyab', amount: 130000 },
      { memberId: 'taha', amount: 130000 },
    ])).toEqual([
      { memberId: 'tayyab', share: 130000 },
      { memberId: 'taha', share: 130000 },
    ])
  })

  it('rejects amounts that do not match the total', () => {
    expect(() => splitExact(1000, [{ memberId: 'a', amount: 999 }])).toThrow()
  })

  it('rejects negative or fractional amounts', () => {
    expect(() => splitExact(1000, [{ memberId: 'a', amount: 1100 }, { memberId: 'b', amount: -100 }])).toThrow()
    expect(() => splitExact(1000, [{ memberId: 'a', amount: 999.5 }, { memberId: 'b', amount: 0.5 }])).toThrow()
  })
})
