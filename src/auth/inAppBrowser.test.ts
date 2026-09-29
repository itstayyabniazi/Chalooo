import { describe, expect, it } from 'vitest'
import { chromeIntentUrl, isInAppBrowser } from './inAppBrowser'

describe('in-app browsers', () => {
  it('spots Instagram and Facebook, not Chrome or Safari', () => {
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) ... Instagram 312.0.0.34.111 Android')).toBe(true)
    expect(isInAppBrowser('Mozilla/5.0 (iPhone; ...) [FBAN/FBIOS;FBAV/450.0]')).toBe(true)
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/129.0 Mobile Safari/537.36')).toBe(false)
    expect(isInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1')).toBe(false)
  })

  it('builds an Android link that opens the same page in Chrome', () => {
    expect(chromeIntentUrl('https://chalooo.app/join/abc?x=1')).toBe(
      'intent://chalooo.app/join/abc?x=1#Intent;scheme=https;package=com.android.chrome;end',
    )
  })
})
