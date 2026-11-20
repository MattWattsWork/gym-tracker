import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { cx } from '../ui'

export type ToastTone = 'info' | 'success' | 'error' | 'highlight'

type ShowToast = (message: string, tone?: ToastTone) => void

const ToastContext = createContext<ShowToast>(() => {})

const toneClasses: Record<ToastTone, string> = {
  info: 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
  success: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950',
  error: 'bg-red-600 text-white',
  highlight: 'bg-amber-400 text-zinc-950',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; tone: ToastTone } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback<ShowToast>((message, tone = 'info') => {
    window.clearTimeout(timer.current)
    setToast({ id: Date.now(), message, tone })
    timer.current = window.setTimeout(() => setToast(null), 2800)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            className={cx('rounded-xl px-4 py-3 text-sm font-semibold shadow-lg', toneClasses[toast.tone])}
          >
            {toast.message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
