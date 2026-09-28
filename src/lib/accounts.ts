import type { PaymentAccount } from '../data/types'

export const accountKindLabel: Record<PaymentAccount['kind'], string> = {
  jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa',
  bank: 'Bank account',
}

/** The account's display name: "JazzCash", "Easypaisa", or the bank's name. */
export function accountName(a: PaymentAccount): string {
  return a.kind === 'bank' ? (a.bankName ?? accountKindLabel.bank) : accountKindLabel[a.kind]
}

/** "03001234567" → "0300 1234567"; IBANs in groups of four. Copy buttons copy the raw value. */
export function formatAccountNumber(a: Pick<PaymentAccount, 'kind' | 'numberOrIban'>): string {
  const raw = a.numberOrIban.replace(/\s+/g, '')
  if (a.kind !== 'bank' && /^\d{11}$/.test(raw)) return `${raw.slice(0, 4)} ${raw.slice(4)}`
  if (/^[A-Z]{2}\d{2}/i.test(raw)) return raw.toUpperCase().replace(/(.{4})(?=.)/g, '$1 ')
  return raw
}

export type AccountFields = { kind: PaymentAccount['kind']; accountTitle: string; number: string; bankName: string }

export type AccountCheck =
  | { ok: true; accountTitle: string; numberOrIban: string; bankName: string | null }
  | { ok: false; reason: string }

/**
 * Checks a new payment account. Mobile wallets need a Pakistani mobile number
 * (03XX XXXXXXX); banks need a bank name and a Pakistani IBAN (PK + 22 characters).
 */
export function checkAccount(f: AccountFields): AccountCheck {
  const accountTitle = f.accountTitle.trim().replace(/\s+/g, ' ')
  if (!accountTitle) return { ok: false, reason: 'Enter the account title' }

  if (f.kind === 'bank') {
    const bankName = f.bankName.trim()
    if (!bankName) return { ok: false, reason: 'Enter the bank name' }
    const iban = f.number.replace(/[\s-]/g, '').toUpperCase()
    if (!iban) return { ok: false, reason: 'Enter the IBAN' }
    if (!/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(iban)) return { ok: false, reason: 'IBAN should be PK followed by 22 letters and numbers' }
    return { ok: true, accountTitle, numberOrIban: iban, bankName }
  }

  let digits = f.number.replace(/[\s-]/g, '')
  if (digits.startsWith('+92')) digits = `0${digits.slice(3)}`
  else if (digits.startsWith('92') && digits.length === 12) digits = `0${digits.slice(2)}`
  if (!digits) return { ok: false, reason: 'Enter the mobile number' }
  if (!/^03\d{9}$/.test(digits)) return { ok: false, reason: 'Mobile number should look like 0300 1234567' }
  return { ok: true, accountTitle, numberOrIban: digits, bankName: null }
}
