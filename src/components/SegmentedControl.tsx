import { motion } from 'framer-motion'
import { useId, useRef, type KeyboardEvent } from 'react'
import { cn } from '../lib/cn'
import { duration, ease } from '../lib/motion'

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** Spoken name for the group, e.g. "Entry type". */
  label: string
  className?: string
}

/** Grey track with a white thumb that slides to the selected option. */
export function SegmentedControl<T extends string>({ options, value, onChange, label, className }: SegmentedControlProps<T>) {
  const thumbId = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  // Arrow keys move between options, like a native radio group.
  function onKeyDown(e: KeyboardEvent, index: number) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div role="radiogroup" aria-label={label} className={cn('flex gap-1 rounded-md bg-sunken p-1', className)}>
      {options.map((option, i) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'hit-area relative h-8 flex-1 cursor-pointer rounded-[10px] text-label transition-colors duration-160 ease-app',
              selected ? 'text-ink' : 'text-ink-muted',
            )}
          >
            {selected && (
              <motion.span
                layoutId={thumbId}
                transition={{ duration: duration.sheet, ease }}
                className="absolute inset-0 rounded-[10px] bg-surface shadow-card"
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
