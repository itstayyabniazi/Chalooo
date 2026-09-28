import { CaretLeft } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { cn } from '../lib/cn'
import { IconButton } from './IconButton'

/** Phone-width column. Leaves room at the bottom when a BottomBar is shown. */
export function Screen({ children, withBottomBar, className }: { children: ReactNode; withBottomBar?: boolean; className?: string }) {
  return (
    <main
      className={cn(
        'mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-6 px-4 pt-6',
        withBottomBar ? 'pb-[calc(120px+env(safe-area-inset-bottom))]' : 'pb-12',
        className,
      )}
    >
      {children}
    </main>
  )
}

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  /** Where the back button goes. Omit (and onBack) for no back button. */
  backTo?: string
  /** Custom back behaviour, e.g. going back in history. */
  onBack?: () => void
  backLabel?: string
  action?: ReactNode
}

export function ScreenHeader({ title, subtitle, backTo, onBack, backLabel = 'Back', action }: ScreenHeaderProps) {
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-3">
      {(backTo || onBack) && (
        <IconButton label={backLabel} onClick={() => (onBack ? onBack() : navigate(backTo!))}>
          <CaretLeft size={20} />
        </IconButton>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <h1 className="truncate text-title">{title}</h1>
        {subtitle && <span className="text-label text-ink-muted">{subtitle}</span>}
      </div>
      {action}
    </header>
  )
}

/** Fixed action bar at the bottom of the screen. */
export function BottomBar({ children, bordered = true }: { children: ReactNode; bordered?: boolean }) {
  return (
    <div className={cn('fixed inset-x-0 bottom-0 z-40 bg-canvas', bordered && 'border-t border-line')}>
      <div className="mx-auto flex max-w-[430px] gap-3 px-4 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">{children}</div>
    </div>
  )
}

/** The small translucent circle holding an icon at the end of a primary button. */
export function ButtonBadge({ children }: { children: ReactNode }) {
  return <span className="-mr-2 grid size-7 place-items-center rounded-full bg-white/18">{children}</span>
}
