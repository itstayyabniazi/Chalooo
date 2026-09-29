import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from './authContext'
import SignIn from './SignIn'

// Pages anyone can read without signing in.
const PUBLIC_PATHS = ['/privacy']

/** Asks for Google sign-in before showing the app (only once Supabase is set up). */
export function AuthGate({ children }: { children: ReactNode }) {
  const { enabled, loading, session } = useAuth()
  const { pathname } = useLocation()
  if (!enabled || PUBLIC_PATHS.includes(pathname)) return children
  if (loading) return <div className="min-h-dvh bg-canvas" aria-busy="true" />
  if (!session) return <SignIn />
  return children
}
