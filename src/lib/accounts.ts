import type { PaymentAccount } from '../data/types'

export const accountKindLabel: Record<PaymentAccount['kind'], string> = {
  easypaisa: 'Easypaisa',
  wallet: 'Mobile wallet',
  bank: 'Bank account',
}

/** The account's display name: "Easypaisa", the wallet's or bank's name, or a generic label. */
export function accountName(a: PaymentAccount): string {
  return a.kind === 'easypaisa' ? accountKindLabel.easypaisa : (a.bankName ?? accountKindLabel[a.kind])
}

/** "03001234567" → "0300 1234567"; bank account numbers in groups of four. Copy buttons copy the raw value. */
export function formatAccountNumber(a: Pick<PaymentAccount, 'kind' | 'numberOrIban'>): string {
  const raw = a.numberOrIban.replace(/\s+/g, '')
  if (a.kind !== 'bank' && /^\d{11}$/.test(raw)) return `${raw.slice(0, 4)} ${raw.slice(4)}`
  if (a.kind === 'bank') return raw.toUpperCase().replace(/(.{4})(?=.)/g, '$1 ')
  return raw
}

/** Accounts saved before the change to Easypaisa / Other wallet / Bank: JazzCash becomes a named wallet. */
export function migrateAccount(a: PaymentAccount | (Omit<PaymentAccount, 'kind'> & { kind: string })): PaymentAccount {
  if (a.kind === 'jazzcash') return { ...a, kind: 'wallet', bankName: 'JazzCash' }
  return a as PaymentAccount
}

export type AccountFields = { kind: PaymentAccount['kind']; accountTitle: string; number: string; bankName: string }

export type AccountCheck =
  | { ok: true; accountTitle: string; numberOrIban: string; bankName: string | null }
  | { ok: false; reason: string }

/**
 * Checks a new payment account. Easypaisa needs a Pakistani mobile number
 * (03XX XXXXXXX); other wallets also need the wallet's name ("JazzCash");
 * banks need a bank name and an account number of 13 to 24 digits.
 * `bankName` holds the bank's or the wallet's name.
 */
export function checkAccount(f: AccountFields): AccountCheck {
  const walletName = f.bankName.trim().replace(/\s+/g, ' ')
  if (f.kind === 'wallet' && !walletName) return { ok: false, reason: 'Enter the wallet name' }
  const accountTitle = f.accountTitle.trim().replace(/\s+/g, ' ')
  if (!accountTitle) return { ok: false, reason: 'Enter the account title' }

  if (f.kind === 'bank') {
    const bankName = f.bankName.trim()
    if (!bankName) return { ok: false, reason: 'Enter the bank name' }
    const digits = f.number.replace(/[\s-]/g, '')
    if (!digits) return { ok: false, reason: 'Enter the account number' }
    if (!/^\d+$/.test(digits)) return { ok: false, reason: 'Account number should be digits only' }
    if (digits.length < 13) return { ok: false, reason: 'Account number should be at least 13 digits' }
    if (digits.length > 24) return { ok: false, reason: 'Account number should be at most 24 digits' }
    return { ok: true, accountTitle, numberOrIban: digits, bankName }
  }

  let digits = f.number.replace(/[\s-]/g, '')
  if (digits.startsWith('+92')) digits = `0${digits.slice(3)}`
  else if (digits.startsWith('92') && digits.length === 12) digits = `0${digits.slice(2)}`
  if (!digits) return { ok: false, reason: 'Enter the mobile number' }
  if (!/^03\d{9}$/.test(digits)) return { ok: false, reason: 'Mobile number should look like 0300 1234567' }
  return { ok: true, accountTitle, numberOrIban: digits, bankName: f.kind === 'wallet' ? walletName : null }
}
