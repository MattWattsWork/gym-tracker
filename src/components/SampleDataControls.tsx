import { useLiveQuery } from 'dexie-react-hooks'
import { FlaskConical, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { clearSampleData, hasSampleData, loadSampleData } from '../db/sample'
import { btn, cx } from '../ui'
import { ConfirmDialog } from './ConfirmDialog'
import { useToast } from './Toast'

/** Load or clear the demo workouts. Clearing never touches workouts you logged yourself. */
export function SampleDataControls({ className }: { className?: string }) {
  const toast = useToast()
  const loaded = useLiveQuery(hasSampleData, [])
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  async function run(action: () => Promise<number>, done: (count: number) => string) {
    setBusy(true)
    try {
      toast(done(await action()), 'success')
    } catch {
      toast('Something went wrong. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (loaded === undefined) return null

  return (
    <div className={className}>
      {loaded ? (
        <button
          type="button"
          className={cx(btn('secondary'), 'w-full')}
          disabled={busy}
          onClick={() => setConfirmClear(true)}
        >
          <Trash2 className="size-5" aria-hidden />
          Clear sample data
        </button>
      ) : (
        <button
          type="button"
          className={cx(btn('secondary'), 'w-full')}
          disabled={busy}
          onClick={() => void run(() => loadSampleData(), (n) => `Added ${n} sample workouts`)}
        >
          <FlaskConical className="size-5" aria-hidden />
          Load sample workouts
        </button>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear sample data?"
        message="This removes the sample workouts only. Workouts you logged yourself are kept."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          setConfirmClear(false)
          void run(clearSampleData, (n) => `Removed ${n} sample workouts`)
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  )
}
