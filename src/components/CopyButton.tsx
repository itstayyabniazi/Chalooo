import { Check, Copy } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Button } from './Button'

interface CopyButtonProps {
  value: string
  /** Spoken name, e.g. "Copy Easypaisa number". */
  label: string
  variant?: 'secondary' | 'raised'
}

/** Copies text and says "Copied" for a moment. */
export function CopyButton({ value, label, variant = 'secondary' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      // Clipboard can be blocked (old browsers, insecure pages); nothing else to do.
    }
  }

  return (
    <Button
      size="sm"
      variant={variant}
      aria-label={copied ? 'Copied' : label}
      icon={copied ? <Check size={16} /> : <Copy size={16} />}
      onClick={copy}
    >
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </Button>
  )
}
