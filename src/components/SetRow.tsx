import { Pencil, Trophy } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { Measure, WorkoutSet } from '../db/db'
import { deleteSet, updateSet } from '../db/repo'
import { estimateOneRepMax } from '../lib/calc'
import { parseMetres, parseReps, parseSeconds, parseWeight } from '../lib/parse'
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
  measure?: Measure
}

const AMOUNT = {
  weight_reps: { label: 'Reps', parse: parseReps, error: 'Enter a weight (0 for bodyweight) and whole-number reps.' },
  time: { label: 'Seconds', parse: parseSeconds, error: 'Enter the time held in whole seconds.' },
  distance: { label: 'Metres', parse: parseMetres, error: 'Enter a weight per hand and whole metres.' },
} as const

/** The set as read aloud and shown: "60 kg × 8", "45 s", "40 m · 32 kg". */
function describeSet(set: WorkoutSet, unit: WeightUnit, measure: Measure): string {
  if (measure === 'time') return `${set.durationSec ?? 0} s`
  if (measure === 'distance') return `${set.distanceM ?? 0} m · ${weightText(set.weightKg, unit)}`
  return `${weightText(set.weightKg, unit)} × ${set.reps}`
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
export function SetRow({ set, unit, editable = true, prKinds, measure = 'weight_reps' }: SetRowProps) {
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [weight, setWeight] = useState('')
  // Reps, seconds or metres, depending on the measure.
  const [reps, setReps] = useState('')
  const [error, setError] = useState<string | null>(null)
  const amount = AMOUNT[measure]

  const startEditing = () => {
    setWeight(String(kgToDisplay(set.weightKg, unit)))
    setReps(String(measure === 'time' ? (set.durationSec ?? '') : measure === 'distance' ? (set.distanceM ?? '') : set.reps))
    setError(null)
    setEditing(true)
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    const parsedWeight = measure === 'time' ? kgToDisplay(set.weightKg, unit) : parseWeight(weight)
    const parsedAmount = amount.parse(reps)
    if (parsedWeight === null || parsedAmount === null) {
      setError(amount.error)
      return
    }
    try {
      // Keep the stored kg exactly as it was if the shown value was not changed.
      const weightKg =
        parsedWeight === kgToDisplay(set.weightKg, unit) ? set.weightKg : displayToKg(parsedWeight, unit)
      const changes =
        measure === 'time'
          ? { durationSec: parsedAmount }
          : measure === 'distance'
            ? { weightKg, distanceM: parsedAmount }
            : { weightKg, reps: parsedAmount }
      await updateSet(set.id, changes)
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
    const estimate = measure === 'weight_reps' ? estimateOneRepMax(set.weightKg, set.reps) : 0
    const content = (
      <>
        <span className="w-5 text-sm font-semibold tabular-nums text-zinc-400">{set.setNumber}</span>
        <span className="flex flex-1 flex-wrap items-center gap-x-2 text-lg font-semibold tabular-nums">
          <span>{describeSet(set, unit, measure)}</span>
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
            aria-label={`Edit set ${set.setNumber}: ${describeSet(set, unit, measure)}`}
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
        <div className={cx('grid gap-2', measure === 'time' ? 'grid-cols-1' : 'grid-cols-2')}>
          <label className={cx('block', measure === 'time' && 'hidden')}>
            <span className={fieldLabel}>{measure === 'distance' ? 'Per hand' : 'Weight'} ({unit})</span>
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
            <span className={fieldLabel}>{amount.label}</span>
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
