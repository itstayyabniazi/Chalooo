import { describe, expect, it } from 'vitest'
import { dayLabel, lastActivityLabel, momentLabel, shortDate, timeLabel } from './dates'

const now = new Date(2026, 8, 27, 15, 0) // Sun 27 Sep 2026, 3 pm local

describe('dates', () => {
  it('labels days like the activity screen', () => {
    expect(dayLabel('2026-09-27', now)).toBe('Today')
    expect(dayLabel('2026-09-26', now)).toBe('Yesterday')
    expect(dayLabel('2026-09-25', now)).toBe('Fri 25 Sep')
    expect(dayLabel('2026-09-23', now)).toBe('Wed 23 Sep')
  })

  it('adds the year only for other years', () => {
    expect(shortDate('2025-12-31', now)).toBe('Wed 31 Dec 2025')
  })

  it('formats times with lowercase am/pm', () => {
    expect(timeLabel(new Date(2026, 8, 25, 21, 40).toISOString())).toBe('9:40 pm')
    expect(timeLabel(new Date(2026, 8, 25, 0, 5).toISOString())).toBe('12:05 am')
    expect(timeLabel(new Date(2026, 8, 25, 12, 0).toISOString())).toBe('12:00 pm')
  })

  it('combines day and time', () => {
    expect(momentLabel(new Date(2026, 8, 27, 15, 20).toISOString(), now)).toBe('today, 3:20 pm')
    expect(momentLabel(new Date(2026, 8, 25, 21, 40).toISOString(), now)).toBe('Fri 25 Sep, 9:40 pm')
  })

  it('describes when a trip was last active', () => {
    expect(lastActivityLabel('2026-09-27', now)).toBe('last entry today')
    expect(lastActivityLabel('2026-09-25', now)).toBe('last entry 2 days ago')
    expect(lastActivityLabel('2026-07-11', now)).toBe('July')
    expect(lastActivityLabel('2025-07-11', now)).toBe('July 2025')
  })
})
