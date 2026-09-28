import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

/** Label row above a control, with optional text on the right ("4 of 4"). */
export function FieldLabel({ label, aside, htmlFor }: { label: string; aside?: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={htmlFor} className="text-label text-ink-muted">
        {label}
      </label>
      {aside && <span className="text-label text-ink-muted">{aside}</span>}
    </div>
  )
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  aside?: ReactNode
}

export function TextField({ label, aside, id, className, ...rest }: TextFieldProps) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel label={label} aside={aside} htmlFor={inputId} />
      <input
        id={inputId}
        className={cn('h-12 w-full rounded-md bg-sunken px-4 text-body text-ink placeholder:text-ink-subtle', className)}
        {...rest}
      />
    </div>
  )
}

/** A labelled group of controls (chips, segmented controls). */
export function FieldGroup({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <FieldLabel label={label} aside={aside} />
      {children}
    </div>
  )
}
