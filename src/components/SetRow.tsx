import { Pencil, Trophy } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { WorkoutSet } from '../db/db'
import { deleteSet, updateSet } from '../db/repo'
import { estimateOneRepMax } from '../lib/calc'
import { parseReps, parseWeight } from '../lib/parse'
import { PR_LABELS, type PrKind } from '../lib/prs'
import { displayToKg, formatWeight, kgToDisplay, type WeightUnit } from '../lib/units'
import { btn, cx, fieldLabel, textInput } from '../ui'
import { useToast } from './Toast'

export function weightText(weightKg: number, unit: WeightUnit): string {
  return weightKg === 0 ? 'Bodyweight' : formatWeight(weightKg, unit)
}

interface SetRowProps {
  set: WorkoutSet
  unit: WeightUnit
  /** When false the row is plain text (read view). */
  editable?: boolean
  /** Personal records this set achieved when it was logged. */
  prKinds?: readonly PrKind[]
}

function PrBadge({ kinds }: { kinds: readonly PrKind[] }) {
  const label = kinds.map((k) => PR_LABELS[k]).join(', ')
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
      title={label}
      aria-label={label}
    >
      <Trophy className="size-3" aria-hidden />
      PR
    </span>
  )
}

/** One logged set. Tap to edit or delete it. */
export function SetRow({ set, unit, editable = true, prKinds }: SetRowProps) {
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [error, setError] = useState<string | null>(null)

  const startEditing = () => {
    setWeight(String(kgToDisplay(set.weightKg, unit)))
    setReps(String(set.reps))
    setError(null)
    setEditing(true)
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    const parsedWeight = parseWeight(weight)
    const parsedReps = parseReps(reps)
    if (parsedWeight === null || parsedReps === null) {
      setError('Enter a weight (0 for bodyweight) and whole-number reps.')
      return
    }
    try {
      // Keep the stored kg exactly as it was if the shown value was not changed.
      const weightKg =
        parsedWeight === kgToDisplay(set.weightKg, unit) ? set.weightKg : displayToKg(parsedWeight, unit)
      await updateSet(set.id, { weightKg, reps: parsedReps })
      setEditing(false)
    } catch {
      toast('Could not save the change.', 'error')
    }
  }

  async function onDelete() {
    try {
      await deleteSet(set.id)
      toast(`Set ${set.setNumber} deleted`)
    } catch {
      toast('Could not delete the set.', 'error')
    }
  }

  if (!editing || !editable) {
    const estimate = estimateOneRepMax(set.weightKg, set.reps)
    const content = (
      <>
        <span className="w-5 text-sm font-semibold tabular-nums text-zinc-400">{set.setNumber}</span>
        <span className="flex flex-1 flex-wrap items-center gap-x-2 text-lg font-semibold tabular-nums">
          <span>
            {weightText(set.weightKg, unit)} <span className="text-zinc-400">×</span> {set.reps}
          </span>
          {prKinds && prKinds.length > 0 && <PrBadge kinds={prKinds} />}
        </span>
        {estimate > 0 && (
          <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
            e1RM {Math.round(kgToDisplay(estimate, unit))}
          </span>
        )}
        {editable && <Pencil className="size-4 text-zinc-400" aria-hidden />}
      </>
    )
    return (
      <li>
        {editable ? (
          <button
            type="button"
            onClick={startEditing}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left active:bg-zinc-100 dark:active:bg-zinc-800"
            aria-label={`Edit set ${set.setNumber}: ${weightText(set.weightKg, unit)} × ${set.reps}`}
          >
            {content}
          </button>
        ) : (
          <div className="flex min-h-11 items-center gap-3 px-2">{content}</div>
        )}
      </li>
    )
  }

  return (
    <li className="rounded-xl bg-zinc-100 p-3 dark:bg-zinc-800/60">
      <form onSubmit={onSave} noValidate>
        <p className="mb-2 text-sm font-semibold">Edit set {set.setNumber}</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={fieldLabel}>Weight ({unit})</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className={cx(textInput, 'mt-1 text-center text-lg font-semibold tabular-nums')}
            />
          </label>
          <label className="block">
            <span className={fieldLabel}>Reps</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={reps}
              onChange={(e) => setReps(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className={cx(textInput, 'mt-1 text-center text-lg font-semibold tabular-nums')}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" className={btn('ghostDanger', 'md')} onClick={() => void onDelete()}>
            Delete
          </button>
          <button type="button" className={btn('secondary', 'md')} onClick={() => setEditing(false)}>
            Cancel
          </button>
          <button type="submit" className={btn('primary', 'md')}>
            Save
          </button>
        </div>
      </form>
    </li>
  )
}
