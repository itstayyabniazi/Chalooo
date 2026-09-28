import type { InputHTMLAttributes } from 'react'
import { cn } from '../lib/cn'
import { formatTypedAmount } from '../lib/entryForm'

interface AmountInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> {
  value: string
  onChange: (value: string) => void
  /** big: the 40px amount at the top of the entry sheet. small: inside a split row. */
  size?: 'big' | 'small'
}

export function AmountInput({ value, onChange, size = 'big', className, ...rest }: AmountInputProps) {
  const input = (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      size={1}
      value={value}
      onChange={(e) => onChange(formatTypedAmount(e.target.value))}
      className={cn(
        'min-w-0 bg-transparent tabular-nums text-ink placeholder:text-ink-subtle',
        size === 'big'
          ? 'col-start-1 row-start-1 w-full text-[40px] leading-11 font-light tracking-[-0.03em]'
          : 'h-10 w-28 rounded-md bg-surface px-3 text-right text-body',
        className,
      )}
      {...rest}
    />
  )

  if (size === 'small') return input
  // The invisible copy of the text sizes the box, so "Rs" sits right next to the number.
  return (
    <div className="flex items-baseline justify-center gap-2 py-2">
      <span className="text-heading text-ink-subtle" aria-hidden="true">
        Rs
      </span>
      <span className="inline-grid max-w-[80%]">
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre text-[40px] leading-11 font-light tracking-[-0.03em] tabular-nums"
        >
          {value || '0'}{' '}
        </span>
        {input}
      </span>
    </div>
  )
}
