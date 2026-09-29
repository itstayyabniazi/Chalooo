import { useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CopyButton } from '../components/CopyButton'
import { Screen } from '../components/Screen'
import { useAuth } from './authContext'
import { chromeIntentUrl, isAndroid, isInAppBrowser } from './inAppBrowser'

/** Google's "G" mark, as their sign-in button guidelines ask for. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** Shown when someone isn't signed in. After Google, they come back to the page they opened. */
export default function SignIn() {
  const { signInWithGoogle } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inApp = isInAppBrowser()
  const joining = window.location.pathname.startsWith('/join/')

  async function signIn() {
    setBusy(true)
    setError(null)
    const problem = await signInWithGoogle()
    // On success the browser leaves for Google, so we only get here on a problem.
    if (problem) {
      setError(problem)
      setBusy(false)
    }
  }

  return (
    <Screen className="justify-between pt-16 pb-10">
      <div className="flex flex-col gap-4">
        <span aria-hidden="true" className="grid size-14 place-items-center rounded-[18px] bg-accent text-[26px] font-semibold text-on-accent">
          C
        </span>
        <h1 className="text-[32px] leading-9 font-semibold tracking-[-0.03em]">Chalooo</h1>
        <p className="max-w-[300px] text-body text-ink-muted">
          {joining
            ? 'Sign in to join your friends’ trip. Everything already recorded for you will be there.'
            : 'Track who paid what on trips, with a shared pool that settles itself.'}
        </p>
      </div>

      {inApp ? (
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="text-heading">Open in Chrome to sign in</h2>
          <p className="text-body text-ink-muted">
            Google doesn't allow signing in inside this app's browser. Open the link in Chrome or Safari instead.
          </p>
          {isAndroid() ? (
            <Button variant="primary" fullWidth onClick={() => (window.location.href = chromeIntentUrl())}>
              Open in Chrome
            </Button>
          ) : (
            <p className="text-label text-ink-muted">Tap the ••• menu and choose Open in browser, or copy the link:</p>
          )}
          <div className="flex items-center justify-between gap-3 rounded-md bg-sunken py-1.5 pr-1.5 pl-3.5">
            <span className="min-w-0 truncate text-label text-ink-muted">{window.location.href}</span>
            <CopyButton value={window.location.href} label="Copy link" variant="raised" />
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Button variant="raised" fullWidth disabled={busy} onClick={signIn} icon={<GoogleMark />}>
            {busy ? 'Opening Google…' : 'Continue with Google'}
          </Button>
          {error && (
            <p role="alert" className="text-center text-label text-negative">
              {error}
            </p>
          )}
          <p className="text-center text-caption text-ink-subtle">We only use your name and email, so friends can recognise you.</p>
        </div>
      )}
    </Screen>
  )
}
