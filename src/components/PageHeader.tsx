import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { cx, iconBtn, muted } from '../ui'

interface PageHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  back?: boolean
  actions?: ReactNode
}

export function PageHeader({ title, subtitle, back, actions }: PageHeaderProps) {
  const navigate = useNavigate()

  // Go back within the app if there is somewhere to go back to; otherwise go home.
  const goBack = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) navigate(-1)
    else navigate('/', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 -mx-4 mb-4 bg-zinc-100/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md dark:bg-zinc-950/90">
      <div className="flex min-h-16 items-center gap-1">
        {back && (
          <button type="button" onClick={goBack} className={cx(iconBtn, '-ml-3')} aria-label="Back">
            <ChevronLeft className="size-7" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{title}</h1>
          {subtitle && <p className={cx('truncate text-sm', muted)}>{subtitle}</p>}
        </div>
        {actions}
      </div>
    </header>
  )
}
