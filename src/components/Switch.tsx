import { motion } from 'framer-motion'
import { cn } from '../lib/cn'
import { duration, ease } from '../lib/motion'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Spoken name, e.g. "Use a shared pool". */
  label: string
  disabled?: boolean
}

/** 52 × 32 on/off switch: accent when on. */
export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'hit-area relative h-8 w-[52px] shrink-0 cursor-pointer rounded-full transition-colors duration-160 ease-app disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-accent' : 'bg-line-strong',
      )}
    >
      <motion.span
        className="absolute top-1 left-1 size-6 rounded-full bg-on-accent shadow-card"
        animate={{ x: checked ? 20 : 0 }}
        transition={{ duration: duration.press, ease }}
      />
    </button>
  )
}
