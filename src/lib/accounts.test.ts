import { describe, expect, it } from 'vitest'
import { checkAccount, formatAccountNumber } from './accounts'

describe('formatAccountNumber', () => {
  it('matches the pay sheet design', () => {
    expect(formatAccountNumber({ kind: 'jazzcash', numberOrIban: '03001234567' })).toBe('0300 1234567')
    expect(formatAccountNumber({ kind: 'bank', numberOrIban: 'PK36MEZN0001234567890123' })).toBe('PK36 MEZN 0001 2345 6789 0123')
  })

  it('leaves other numbers alone', () => {
    expect(formatAccountNumber({ kind: 'bank', numberOrIban: '1234-5678' })).toBe('1234-5678')
  })
})

describe('checkAccount', () => {
  const wallet = { kind: 'jazzcash' as const, accountTitle: 'Tayyab Niazi', number: '', bankName: '' }
  const bank = { kind: 'bank' as const, accountTitle: 'Tayyab Niazi', number: '', bankName: 'Meezan Bank' }

  it('accepts mobile numbers in the usual ways people type them', () => {
    for (const n of ['03001234567', '0300 1234567', '0300-1234567', '+923001234567', '923001234567']) {
      expect(checkAccount({ ...wallet, number: n }), n).toMatchObject({ ok: true, numberOrIban: '03001234567' })
    }
  })

  it('rejects numbers that are not Pakistani mobiles', () => {
    expect(checkAccount({ ...wallet, number: '0421234567' })).toMatchObject({ ok: false })
    expect(checkAccount({ ...wallet, number: '030012345' })).toMatchObject({ ok: false })
    expect(checkAccount({ ...wallet, number: '' })).toEqual({ ok: false, reason: 'Enter the mobile number' })
  })

  it('checks IBANs and bank names', () => {
    expect(checkAccount({ ...bank, number: 'pk36 mezn 0001 2345 6789 0123' })).toEqual({
      ok: true, accountTitle: 'Tayyab Niazi', numberOrIban: 'PK36MEZN0001234567890123', bankName: 'Meezan Bank',
    })
    expect(checkAccount({ ...bank, number: 'PK36MEZN00012345' })).toMatchObject({ ok: false })
    expect(checkAccount({ ...bank, bankName: ' ', number: 'PK36MEZN0001234567890123' })).toEqual({ ok: false, reason: 'Enter the bank name' })
  })

  it('needs an account title', () => {
    expect(checkAccount({ ...wallet, accountTitle: '  ', number: '03001234567' })).toEqual({ ok: false, reason: 'Enter the account title' })
  })
})
