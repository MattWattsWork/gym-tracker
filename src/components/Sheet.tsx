import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { cx, iconBtn } from '../ui'

interface SheetProps {
  open: boolean
  title: string
  onClose: () => void
  /** Nearly full height, so a search box stays at the top while the keyboard is open. */
  tall?: boolean
  children: ReactNode
}

/** Panel that slides up from the bottom of the screen. */
export function Sheet({ open, title, onClose, tall, children }: SheetProps) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current()
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'mx-auto mt-auto flex w-full max-w-lg flex-col rounded-t-2xl bg-zinc-50 shadow-xl dark:bg-zinc-900',
          tall ? 'h-[92dvh]' : 'max-h-[92dvh]',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pl-4 pr-2 pt-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className={iconBtn} aria-label="Close">
            <X className="size-6" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2">
          {children}
        </div>
      </div>
    </div>
  )
}
