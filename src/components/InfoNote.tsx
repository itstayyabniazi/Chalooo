import type { ReactNode } from 'react'
import { Avatar } from './Avatar'

/** Quiet accent-soft note, like "Pool goes from Rs 5,800 to Rs 15,800". */
export function InfoNote({ children, pool }: { children: ReactNode; pool?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 rounded-md bg-accent-soft px-3.5 py-3" role="status">
      {pool && <Avatar name="Pool" size="sm" isPool />}
      <span className="text-label text-accent-ink tabular-nums">{children}</span>
    </div>
  )
}
