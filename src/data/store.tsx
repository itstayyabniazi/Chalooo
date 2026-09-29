import type { ReactNode } from 'react'
import { useAuth } from '../auth/authContext'
import { supabase } from '../lib/supabase'
import { LocalStoreProvider } from './localStore'
import { RemoteStoreProvider } from './remoteStore'

/** Supabase when it's set up and someone is signed in; otherwise sample data in this browser. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  if (supabase && session) {
    return (
      // A fresh store for each person who signs in.
      <RemoteStoreProvider key={session.user.id} sb={supabase} session={session}>
        {children}
      </RemoteStoreProvider>
    )
  }
  return <LocalStoreProvider>{children}</LocalStoreProvider>
}
