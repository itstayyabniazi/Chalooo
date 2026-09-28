import { describe, expect, it } from 'vitest'
import { formatAccountNumber } from './accounts'

describe('formatAccountNumber', () => {
  it('matches the pay sheet design', () => {
    expect(formatAccountNumber({ kind: 'jazzcash', numberOrIban: '03001234567' })).toBe('0300 1234567')
    expect(formatAccountNumber({ kind: 'bank', numberOrIban: 'PK36MEZN0001234567890123' })).toBe('PK36 MEZN 0001 2345 6789 0123')
  })

  it('leaves other numbers alone', () => {
    expect(formatAccountNumber({ kind: 'bank', numberOrIban: '1234-5678' })).toBe('1234-5678')
  })
})
