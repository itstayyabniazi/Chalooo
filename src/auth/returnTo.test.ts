import { describe, expect, it } from 'vitest'
import { rememberPage, takeRememberedPage } from './returnTo'

function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (k) => items.get(k) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (k) => void items.delete(k),
    setItem: (k, v) => void items.set(k, v),
  }
}

describe('return to page after sign-in', () => {
  it('gives back the invite page once', () => {
    const s = memoryStorage()
    rememberPage('/join/abc123', s)
    expect(takeRememberedPage(s)).toBe('/join/abc123')
    expect(takeRememberedPage(s)).toBeNull()
  })

  it('ignores the home page and anything outside the app', () => {
    const s = memoryStorage()
    rememberPage('/', s)
    expect(takeRememberedPage(s)).toBeNull()
    s.setItem('chalooo.returnTo', '//evil.example/join')
    expect(takeRememberedPage(s)).toBeNull()
  })
})
