import { Download, Share, SquarePlus, X } from 'lucide-react'
import { isIos, isStandalone, promptInstall, useCanPromptInstall } from '../pwa'
import { btn, card, cx, iconBtn, muted } from '../ui'

interface InstallHintProps {
  /** Show a close button (used on Home). */
  onDismiss?: () => void
}

/** How to install the app. Hidden once it is running from the home screen. */
export function InstallHint({ onDismiss }: InstallHintProps) {
  const canPrompt = useCanPromptInstall()
  if (isStandalone()) return null
  const ios = isIos()
  if (!ios && !canPrompt) return null

  return (
    <section className={cx(card, 'relative')} aria-labelledby="install-heading">
      {onDismiss && (
        <button
          type="button"
          className={cx(iconBtn, 'absolute right-1 top-1')}
          onClick={onDismiss}
          aria-label="Hide install tip"
        >
          <X className="size-5" />
        </button>
      )}
      <h2 id="install-heading" className="pr-10 font-semibold">
        Add Gym Tracker to your home screen
      </h2>
      {ios ? (
        <>
          <ol className="mt-2 space-y-1.5 text-sm">
            <li className="flex items-center gap-2">
              <span className="font-semibold">1.</span> Tap Share <Share className="size-4" aria-label="(the square with an arrow)" /> in Safari.
            </li>
            <li className="flex items-center gap-2">
              <span className="font-semibold">2.</span> Choose Add to Home Screen{' '}
              <SquarePlus className="size-4" aria-hidden />, then Add.
            </li>
            <li className="flex items-center gap-2">
              <span className="font-semibold">3.</span> Open Gym Tracker from the new icon.
            </li>
          </ol>
          <p className={cx('mt-3 text-sm', muted)}>
            The home-screen app keeps its own data, separate from this Safari tab. If you have logged
            workouts here, export a backup in Settings and import it in the app.
          </p>
        </>
      ) : (
        <>
          <p className={cx('mt-1 text-sm', muted)}>
            It opens full screen and works offline, like a normal app.
          </p>
          <button
            type="button"
            className={cx(btn('primary', 'md'), 'mt-3 w-full')}
            onClick={() => void promptInstall()}
          >
            <Download className="size-5" aria-hidden />
            Install app
          </button>
        </>
      )}
    </section>
  )
}
