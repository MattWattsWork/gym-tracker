import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Repeat } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { db, type WorkoutSet } from '../db/db'
import { addSet, getPrefill, getSetPrs, repeatLastSet } from '../db/repo'
import { parseReps, parseWeight } from '../lib/parse'
import { describePr } from '../lib/prs'
import { displayToKg, kgToDisplay, weightStep, type WeightUnit } from '../lib/units'
import { btn } from '../ui'
import { NumberField } from './NumberField'
import { useToast } from './Toast'

interface SetEntryProps {
  workoutId: number
  exerciseId: number
  /** Last set logged for this exercise in this workout, for "Repeat last set". */
  lastSet?: WorkoutSet
  unit: WeightUnit
}

/** Weight and reps fields for the next set, pre-filled from last time. */
export function SetEntry({ workoutId, exerciseId, lastSet, unit }: SetEntryProps) {
  const toast = useToast()
  const prefill = useLiveQuery(() => getPrefill(workoutId, exerciseId), [workoutId, exerciseId])
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [error, setError] = useState<{ field: 'weight' | 'reps'; message: string } | null>(null)
  const [busy, setBusy] = useState(false)

  // Refill the fields whenever the suggestion for the next set changes.
  const suggestedWeight = prefill ? kgToDisplay(prefill.weightKg, unit) : undefined
  const suggestedReps = prefill?.reps
  useEffect(() => {
    if (suggestedWeight === undefined || suggestedReps === undefined) return
    setWeight(String(suggestedWeight))
    setReps(String(suggestedReps))
    setError(null)
  }, [suggestedWeight, suggestedReps])

  /** Celebrates the new set if it is a personal record. */
  async function announcePrs(setId: number) {
    const [kinds, set] = await Promise.all([getSetPrs(setId), db.sets.get(setId)])
    if (set && kinds.length > 0) toast(`New PR! ${describePr(kinds[0], set, unit)}`, 'highlight')
  }

  async function save(action: () => Promise<number | undefined>) {
    setBusy(true)
    try {
      const setId = await action()
      ;(document.activeElement as HTMLElement | null)?.blur()
      if (setId !== undefined) await announcePrs(setId)
    } catch {
      toast('Could not save that set. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const parsedWeight = parseWeight(weight)
    const parsedReps = parseReps(reps)
    if (parsedWeight === null) {
      setError({ field: 'weight', message: `Enter a weight in ${unit}. Use 0 for bodyweight.` })
      return
    }
    if (parsedReps === null) {
      setError({ field: 'reps', message: 'Enter reps as a whole number.' })
      return
    }
    setError(null)
    void save(() => addSet(workoutId, exerciseId, displayToKg(parsedWeight, unit), parsedReps))
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="mt-3 space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800"
    >
      <NumberField
        id={`weight-${exerciseId}`}
        label="Weight"
        hint={unit}
        value={weight}
        onChange={setWeight}
        mode="decimal"
        step={weightStep(unit)}
        min={0}
        invalid={error?.field === 'weight'}
      />
      <NumberField
        id={`reps-${exerciseId}`}
        label="Reps"
        value={reps}
        onChange={setReps}
        mode="numeric"
        step={1}
        min={1}
        invalid={error?.field === 'reps'}
      />
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error.message}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          className={btn('secondary')}
          disabled={!lastSet || busy}
          onClick={() => void save(() => repeatLastSet(workoutId, exerciseId))}
          aria-label={
            lastSet
              ? `Repeat last set: ${kgToDisplay(lastSet.weightKg, unit)} ${unit} × ${lastSet.reps}`
              : 'Repeat last set'
          }
        >
          <Repeat className="size-5 shrink-0" aria-hidden />
          <span className="flex flex-col items-start leading-tight">
            <span className="text-sm">Repeat</span>
            {lastSet && (
              <span className="text-xs font-medium opacity-70 tabular-nums">
                {kgToDisplay(lastSet.weightKg, unit)} × {lastSet.reps}
              </span>
            )}
          </span>
        </button>
        <button type="submit" className={btn('primary')} disabled={busy}>
          <Plus className="size-5" aria-hidden />
          Add set
        </button>
      </div>
    </form>
  )
}
