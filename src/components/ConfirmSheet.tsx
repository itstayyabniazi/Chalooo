import { Button } from './Button'
import { Sheet } from './Sheet'

interface ConfirmSheetProps {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}

/** "Are you sure?" for destructive actions. The confirm button uses orange text, never the accent. */
export function ConfirmSheet({ open, title, message, confirmLabel, onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-body text-ink-muted">{message}</p>
      <div className="flex gap-3">
        <Button className="flex-1" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" className="flex-1" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  )
}
