import { describe, expect, it } from 'vitest'
import { formatBalance, formatNumber, formatRs, formatSigned, parseRupees } from './paisa'

describe('formatRs', () => {
  it('shows whole rupees without decimals', () => {
    expect(formatRs(327000)).toBe('Rs 3,270')
    expect(formatRs(0)).toBe('Rs 0')
    expect(formatRs(100)).toBe('Rs 1')
  })

  it('shows two decimals only when there are paisa', () => {
    expect(formatRs(81750)).toBe('Rs 817.50')
    expect(formatRs(5)).toBe('Rs 0.05')
    expect(formatRs(33334)).toBe('Rs 333.34')
  })

  it('adds thousands separators', () => {
    expect(formatRs(1428000)).toBe('Rs 14,280')
    expect(formatRs(123456789)).toBe('Rs 1,234,567.89')
    expect(formatRs(100000000)).toBe('Rs 1,000,000')
  })

  it('uses a real minus sign for negatives', () => {
    expect(formatRs(-45000)).toBe('− Rs 450')
    expect(formatRs(-45000)).not.toContain('-')
  })

  it('never says PKR', () => {
    expect(formatRs(1000)).not.toContain('PKR')
  })

  it('rejects non-integer amounts', () => {
    expect(() => formatRs(10.5)).toThrow()
  })
})

describe('formatSigned and formatBalance', () => {
  it('always shows a sign', () => {
    expect(formatSigned(754250)).toBe('+ Rs 7,542.50')
    expect(formatSigned(-79750)).toBe('− Rs 797.50')
    expect(formatSigned(0)).toBe('Rs 0')
  })

  it('pairs the sign with a word', () => {
    expect(formatBalance(754250)).toBe('+ Rs 7,542.50 gets back')
    expect(formatBalance(-79750)).toBe('− Rs 797.50 owes')
    expect(formatBalance(0)).toBe('Rs 0 settled')
  })
})

describe('parseRupees', () => {
  it('reads whole and decimal rupees into paisa', () => {
    expect(parseRupees('3270')).toBe(327000)
    expect(parseRupees('817.5')).toBe(81750)
    expect(parseRupees('817.50')).toBe(81750)
    expect(parseRupees('0.05')).toBe(5)
    expect(parseRupees('12.')).toBe(1200)
  })

  it('accepts commas and spaces around the number', () => {
    expect(parseRupees(' 1,000.25 ')).toBe(100025)
  })

  it('avoids floating point errors', () => {
    // 0.1 + 0.2 style bugs: 1.15 * 100 is 114.99999999999999 in floating point.
    expect(parseRupees('1.15')).toBe(115)
    expect(parseRupees('4.35')).toBe(435)
  })

  it('rejects invalid input', () => {
    for (const bad of ['', 'abc', '-50', '1.234', '1e5', '.5', '0', '0.00', '12.3.4']) {
      expect(parseRupees(bad), bad).toBeNull()
    }
  })
})

describe('formatNumber', () => {
  it('shows the number without Rs or sign', () => {
    expect(formatNumber(3117000)).toBe('31,170')
    expect(formatNumber(1661750)).toBe('16,617.50')
    expect(formatNumber(-30000)).toBe('300')
  })
})
