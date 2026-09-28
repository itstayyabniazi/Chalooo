// All money in Chalooo is an integer number of paisa (1 rupee = 100 paisa).
// Never use floating point for money.

export type Paisa = number

const MINUS = '−' // real minus sign, never a hyphen

export function assertPaisa(value: number, what = 'Amount'): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${what} must be a whole number of paisa, got ${value}`)
  }
}

/**
 * Parses what someone types into an amount field ("3270", "817.5", "1,000.50")
 * into paisa. Returns null for anything that is not a valid positive amount
 * with at most two decimals.
 */
export function parseRupees(input: string): Paisa | null {
  const cleaned = input.trim().replace(/,/g, '')
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned)
  if (!match) return null
  const rupees = Number(match[1])
  const paisa = Number((match[2] ?? '').padEnd(2, '0'))
  const total = rupees * 100 + paisa
  return Number.isSafeInteger(total) && total > 0 ? total : null
}

/** "3,270" or "817.50": decimals only when there are paisa. */
function formatDigits(absPaisa: Paisa): string {
  const rupees = Math.floor(absPaisa / 100)
  const paisa = absPaisa % 100
  const grouped = String(rupees).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return paisa === 0 ? grouped : `${grouped}.${String(paisa).padStart(2, '0')}`
}

/**
 * The number without "Rs", for secondary lines like "Paid 31,170, share 16,617.50"
 * or "you owe 300". Always unsigned; the words around it give the direction.
 */
export function formatNumber(amount: Paisa): string {
  assertPaisa(amount)
  return formatDigits(Math.abs(amount))
}

/** "Rs 3,270", "Rs 817.50", "− Rs 450". */
export function formatRs(amount: Paisa): string {
  assertPaisa(amount)
  const text = `Rs ${formatDigits(Math.abs(amount))}`
  return amount < 0 ? `${MINUS} ${text}` : text
}

/** Always shows a sign: "+ Rs 7,542.50", "− Rs 797.50". Zero is plain "Rs 0". */
export function formatSigned(amount: Paisa): string {
  assertPaisa(amount)
  if (amount === 0) return 'Rs 0'
  return `${amount > 0 ? '+' : MINUS} Rs ${formatDigits(Math.abs(amount))}`
}

export type BalanceDirection = 'gets_back' | 'owes' | 'settled'

export function balanceDirection(balance: Paisa): BalanceDirection {
  if (balance > 0) return 'gets_back'
  if (balance < 0) return 'owes'
  return 'settled'
}

const directionWord: Record<BalanceDirection, string> = {
  gets_back: 'gets back',
  owes: 'owes',
  settled: 'settled',
}

/** Sign and word together, never color alone: "+ Rs 7,542.50 gets back". */
export function formatBalance(balance: Paisa): string {
  return `${formatSigned(balance)} ${directionWord[balanceDirection(balance)]}`
}
