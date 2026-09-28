import { Wallet } from '@phosphor-icons/react'

// Temporary page for Step 1: proves the font, tokens and icons are wired up.
// It will be replaced by the real home screen in Step 4.

const colors = [
  'canvas', 'surface', 'sunken', 'line', 'line-strong', 'ink', 'ink-muted', 'ink-subtle',
  'accent', 'accent-soft', 'accent-ink', 'positive', 'positive-soft', 'negative',
  'negative-soft', 'warning', 'pool-from', 'pool-to',
]

export default function StyleCheck() {
  return (
    <main className="mx-auto max-w-[430px] px-4 pb-12 pt-8">
      <h1 className="text-title">Chalooo</h1>
      <p className="mt-1 text-label text-ink-muted">Step 1: project setup check</p>

      <section className="mt-6 rounded-xl bg-gradient-to-br from-pool-from to-pool-to p-5 text-on-pool shadow-pool">
        <div className="flex items-center gap-2 text-label">
          <Wallet size={18} weight="light" />
          Pool left
        </div>
        <div className="mt-2 text-amount-hero tabular-nums">Rs 14,280</div>
        <div className="mt-1 text-caption opacity-80">Ahmed is holding the cash</div>
      </section>

      <section className="mt-6 rounded-lg bg-surface p-4 shadow-card">
        <h2 className="text-heading">Type scale</h2>
        <div className="mt-3 space-y-2">
          <div className="text-amount-lg tabular-nums">Rs 3,270</div>
          <div className="text-amount tabular-nums text-positive">+ Rs 7,542.50 gets back</div>
          <div className="text-amount tabular-nums text-negative">− Rs 797.50 owes</div>
          <div className="text-body">Dinner at Marghazar</div>
          <div className="text-label text-ink-muted">Paid by Tayyab</div>
          <div className="text-caption text-ink-subtle">Today, 9:40 pm</div>
        </div>
      </section>

      <section className="mt-6 rounded-lg bg-surface p-4 shadow-card">
        <h2 className="text-heading">Colors</h2>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {colors.map((c) => (
            <div key={c}>
              <div
                className="h-10 rounded-md border border-line"
                style={{ background: `var(--c-${c})` }}
              />
              <div className="mt-1 text-caption text-ink-muted">{c}</div>
            </div>
          ))}
        </div>
      </section>

      <button className="mt-8 h-12 w-full rounded-full bg-accent text-label text-on-accent transition-transform duration-160 ease-app active:scale-[0.98]">
        Primary button
      </button>
    </main>
  )
}
