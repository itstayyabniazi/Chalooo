import { useCallback, useState } from 'react'
import { defaultPreferences, type Preferences } from './types'

const KEY = 'chalooo-preferences'

/** Preferences live on this phone only (per signed-in person). */
export function usePhonePreferences(userId: string): [Preferences, (p: Partial<Preferences>) => void] {
  const read = (): Preferences => {
    try {
      const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<Preferences>>
      return { ...defaultPreferences, ...all[userId] }
    } catch {
      return defaultPreferences
    }
  }
  const [prefs, setPrefs] = useState(read)
  const update = useCallback(
    (p: Partial<Preferences>) => {
      setPrefs((current) => {
        const next = { ...current, ...p }
        try {
          const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<Preferences>>
          localStorage.setItem(KEY, JSON.stringify({ ...all, [userId]: next }))
        } catch {
          // Storage blocked: the preference just won't be remembered.
        }
        return next
      })
    },
    [userId],
  )
  return [prefs, update]
}
