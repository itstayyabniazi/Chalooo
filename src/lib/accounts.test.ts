import { describe, expect, it } from 'vitest'
import { accountName, checkAccount, formatAccountNumber, migrateAccount } from './accounts'

describe('formatAccountNumber', () => {
  it('matches the pay sheet design', () => {
    expect(formatAccountNumber({ kind: 'easypaisa', numberOrIban: '03001234567' })).toBe('0300 1234567')
    expect(formatAccountNumber({ kind: 'wallet', numberOrIban: '03326743474' })).toBe('0332 6743474')
    expect(formatAccountNumber({ kind: 'bank', numberOrIban: '01234567890123' })).toBe('0123 4567 8901 23')
  })

  it('names accounts', () => {
    const base = { id: 'a', userId: 'u', accountTitle: 'T', numberOrIban: '0', isPrimary: false }
    expect(accountName({ ...base, kind: 'easypaisa', bankName: null })).toBe('Easypaisa')
    expect(accountName({ ...base, kind: 'wallet', bankName: null })).toBe('Mobile wallet')
    expect(accountName({ ...base, kind: 'wallet', bankName: 'JazzCash' })).toBe('JazzCash')
    expect(accountName({ ...base, kind: 'bank', bankName: 'Meezan Bank' })).toBe('Meezan Bank')
  })

  it('turns old JazzCash accounts into named wallets', () => {
    const old = { id: 'a', userId: 'u', kind: 'jazzcash', accountTitle: 'T', numberOrIban: '03001234567', bankName: null, isPrimary: true }
    expect(migrateAccount(old)).toMatchObject({ kind: 'wallet', bankName: 'JazzCash', isPrimary: true })
  })
})

describe('checkAccount', () => {
  const wallet = { kind: 'wallet' as const, accountTitle: 'Tayyab Niazi', number: '', bankName: 'JazzCash' }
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

  it('needs a bank account number of at least 13 digits', () => {
    expect(checkAccount({ ...bank, number: '0123 4567 8901 23' })).toEqual({
      ok: true, accountTitle: 'Tayyab Niazi', numberOrIban: '01234567890123', bankName: 'Meezan Bank',
    })
    expect(checkAccount({ ...bank, number: '1234567890123' })).toMatchObject({ ok: true })
    expect(checkAccount({ ...bank, number: '123456789012' })).toEqual({ ok: false, reason: 'Account number should be at least 13 digits' })
    expect(checkAccount({ ...bank, number: 'PK36MEZN0001234567890123' })).toEqual({ ok: false, reason: 'Account number should be digits only' })
    expect(checkAccount({ ...bank, number: '' })).toEqual({ ok: false, reason: 'Enter the account number' })
    expect(checkAccount({ ...bank, bankName: ' ', number: '01234567890123' })).toEqual({ ok: false, reason: 'Enter the bank name' })
  })

  it('needs a wallet name for other wallets, and keeps it', () => {
    expect(checkAccount({ ...wallet, bankName: '  ', number: '03001234567' })).toEqual({ ok: false, reason: 'Enter the wallet name' })
    expect(checkAccount({ ...wallet, bankName: ' Sada  Pay ', number: '03001234567' })).toMatchObject({ ok: true, bankName: 'Sada Pay' })
    expect(checkAccount({ ...wallet, kind: 'easypaisa', bankName: '', number: '03001234567' })).toMatchObject({ ok: true, bankName: null })
  })

  it('needs an account title', () => {
    expect(checkAccount({ ...wallet, accountTitle: '  ', number: '03001234567' })).toEqual({ ok: false, reason: 'Enter the account title' })
  })
})
