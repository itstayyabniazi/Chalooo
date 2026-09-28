import { describe, expect, it } from 'vitest'
import { formatTypedAmount } from './entryForm'

describe('formatTypedAmount', () => {
  it.each([
    ['3270', '3,270'],
    ['1000000', '1,000,000'],
    ['817.5', '817.5'],
    ['817.555', '817.55'],
    ['.5', '0.5'],
    ['0012', '12'],
    ['12a3', '123'],
    ['1.2.3', '1.23'],
    ['', ''],
  ])('%s → %s', (typed, shown) => {
    expect(formatTypedAmount(typed)).toBe(shown)
  })
})
