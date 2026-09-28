// Developer-only address settings, read once when the app starts and then
// removed from the address so a refresh doesn't repeat them:
//   ?reset=1  go back to the sample data
//   ?as=taha  see the app as Taha (remembered for this tab)

export const STORAGE_KEY = 'chalooo-local-data-v1'
export const VIEW_AS_KEY = 'chalooo-as'

export function consumeDevParams(): void {
  try {
    const url = new URL(window.location.href)
    const reset = url.searchParams.has('reset')
    const as = url.searchParams.get('as')
    if (!reset && !as) return
    if (reset) localStorage.removeItem(STORAGE_KEY)
    if (as && import.meta.env.DEV) sessionStorage.setItem(VIEW_AS_KEY, as)
    url.searchParams.delete('reset')
    url.searchParams.delete('as')
    window.history.replaceState(window.history.state, '', url)
  } catch {
    // Storage blocked: the settings just don't apply.
  }
}
