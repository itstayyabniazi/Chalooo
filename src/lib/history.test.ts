import { describe, expect, it } from 'vitest'
import { seedData } from '../data/seed'
import type { ActivityLogRow } from '../data/types'
import { entryHistory } from './history'

const data = seedData()
const dinner = data.entries.find((e) => e.title === 'Dinner at Marghazar')!
const nameOf = (id: string) => ({ tayyab: 'Tayyab', taha: 'Taha' })[id] ?? id
const now = new Date(2026, 8, 29, 12, 0)

describe('entryHistory', () => {
  it('matches the entry details design', () => {
    const lines = entryHistory(dinner, data.activityLog, nameOf, now)
    expect(lines).toEqual([
      { id: 'log-1', actorUserId: 'user-taha', what: 'changed the amount', detail: 'Rs 3,200 to Rs 3,270, Fri 25 Sep, 10:05 pm' },
      { id: `${dinner.id}-created`, actorUserId: 'user-tayyab', what: 'added this', detail: 'Fri 25 Sep, 9:40 pm' },
    ])
  })

  it('summarises several changes in one edit', () => {
    const row: ActivityLogRow = {
      id: 'log-2', tripId: 'swat', entryId: dinner.id, actorUserId: 'user-tayyab', action: 'update',
      before: { ...dinner }, after: { ...dinner, amount: 330000, category: 'stay' }, createdAt: '2026-09-28T09:00:00+05:00',
    }
    const [line] = entryHistory(dinner, [row], nameOf, now)
    expect(line.what).toBe('edited this')
    expect(line.detail).toBe('Changed amount, category, yesterday, 9:00 am')
  })
})
