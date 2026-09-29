// Remembers which page someone was on (usually an invite link) while they sign
// in with Google, so they land back on it even if Supabase sends them to the
// home page instead (it does when the page isn't on its list of allowed URLs).

const KEY = 'chalooo.returnTo'

export function rememberPage(path: string, storage: Storage | undefined = globalThis.sessionStorage) {
  try {
    if (path !== '/') storage?.setItem(KEY, path)
  } catch {
    // Private mode or blocked storage: Supabase's own redirect still usually works.
  }
}

/** The remembered page, once. Only paths inside the app. */
export function takeRememberedPage(storage: Storage | undefined = globalThis.sessionStorage): string | null {
  try {
    const path = storage?.getItem(KEY) ?? null
    storage?.removeItem(KEY)
    return path && path.startsWith('/') && !path.startsWith('//') ? path : null
  } catch {
    return null
  }
}
