import { CloudSlash } from '@phosphor-icons/react'

/** Top of the trip dashboard while there's no signal (11). */
export function OfflineBanner({ unsynced }: { unsynced: number }) {
  const saved =
    unsynced === 0
      ? 'Anything you add is saved on your phone and syncs as soon as you have signal.'
      : unsynced === 1
        ? "1 new entry is saved on your phone. It'll sync as soon as you have signal."
        : `${unsynced} new entries are saved on your phone. They'll sync as soon as you have signal.`
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-warning bg-surface px-4 py-3.5 shadow-card">
      <CloudSlash size={16} weight="regular" className="mt-0.5 shrink-0 text-warning" aria-hidden />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-body font-medium">You're offline</span>
        <span className="text-label text-ink-muted">{saved}</span>
      </span>
    </div>
  )
}
