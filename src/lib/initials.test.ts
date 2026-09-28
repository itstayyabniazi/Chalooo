import { describe, expect, it } from 'vitest'
import { initials } from './initials'

describe('initials', () => {
  it('matches the names in the design', () => {
    expect(initials('Tayyab')).toBe('TY')
    expect(initials('Taha')).toBe('TH')
    expect(initials('Ahmed')).toBe('AH')
    expect(initials('Waiz')).toBe('WZ')
  })

  it('handles two-word, short and odd names', () => {
    expect(initials('Ali Khan')).toBe('AK')
    expect(initials('  sara  ')).toBe('SR')
    expect(initials('Aoi')).toBe('AO')
    expect(initials('M')).toBe('M')
    expect(initials('')).toBe('?')
  })
})
