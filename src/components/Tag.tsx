import { Check, Clock, CloudSlash } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type Tone = 'positive' | 'negative' | 'accent' | 'neutral'

const tones: Record<Tone, string> = {
  positive: 'bg-positive-soft text-positive',
  negative: 'bg-negative-soft text-negative',
  accent: 'bg-accent-soft text-accent-ink',
  neutral: 'bg-sunken text-ink-muted',
}

/** Small rounded label: "you owe 300", "you lent 1,300", "Primary". */
export function Pill({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-[12px] leading-4 font-medium tabular-nums',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Payment status on Settle up. */
export function PaymentTag({ status }: { status: 'waiting' | 'received' }) {
  if (status === 'waiting') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-sunken px-2.5 py-1.5 text-[12px] leading-4 font-medium text-warning">
        <Clock size={14} weight="regular" aria-hidden />
        Waiting
      </span>
    )
  }
  return (
    <Pill tone="positive">
      <Check size={14} weight="regular" aria-hidden />
      Received
    </Pill>
  )
}

/** Shown on entries saved offline that haven't uploaded yet. */
export function SyncTag() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-caption font-medium text-warning">
      <CloudSlash size={16} weight="regular" aria-hidden />
      Waiting to sync
    </span>
  )
}
