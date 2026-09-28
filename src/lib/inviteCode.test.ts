import { describe, expect, it } from 'vitest'
import { newInviteCode } from './inviteCode'

describe('newInviteCode', () => {
  it('is 22 characters from the safe alphabet', () => {
    for (let i = 0; i < 200; i++) expect(newInviteCode()).toMatch(/^[A-HJ-NP-Za-km-z2-9]{22}$/)
  })

  it('is different every time', () => {
    const codes = new Set(Array.from({ length: 1000 }, () => newInviteCode()))
    expect(codes.size).toBe(1000)
  })
})
