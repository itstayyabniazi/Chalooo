import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export interface Auth {
  /** False when .env.local has no Supabase keys yet: the app runs on sample data. */
  enabled: boolean
  /** True until we know whether someone is signed in. */
  loading: boolean
  session: Session | null
  signInWithGoogle: () => Promise<string | null>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
