import { useEffect, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from './authContext'
import { takeRememberedPage } from './returnTo'
import SignIn from './SignIn'

// Pages anyone can read without signing in.
const PUBLIC_PATHS = ['/privacy']

/** Asks for Google sign-in before showing the app (only once Supabase is set up). */
export function AuthGate({ children }: { children: ReactNode }) {
  const { enabled, loading, session } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const signedIn = session !== null

  // Just back from Google: return to the page they signed in from (an invite link).
  useEffect(() => {
    if (!signedIn) return
    const page = takeRememberedPage()
    if (page && page !== pathname) navigate(page, { replace: true })
    // Only when sign-in state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn])

  if (!enabled || PUBLIC_PATHS.includes(pathname)) return children
  if (loading) return <div className="min-h-dvh bg-canvas" aria-busy="true" />
  if (!session) return <SignIn />
  return children
}
