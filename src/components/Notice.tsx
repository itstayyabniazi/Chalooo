import { X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useStore } from '../data/storeContext'
import { duration, ease } from '../lib/motion'

/** A problem saving something, shown above the bottom bar. Goes away after a while. */
export function Notice() {
  const { notice, dismissNotice } = useStore()

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(dismissNotice, 8000)
    return () => clearTimeout(t)
  }, [notice, dismissNotice])

  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: duration.sheet, ease }}
          className="fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[60] mx-auto flex w-[calc(100%-32px)] max-w-[398px] items-center gap-3 rounded-md bg-ink py-2 pr-2 pl-4 text-label text-canvas shadow-sheet"
        >
          <span className="flex-1">{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={dismissNotice} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
            <X size={18} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
