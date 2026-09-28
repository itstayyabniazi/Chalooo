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
