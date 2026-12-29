import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Repeat } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { db, type Measure, type WorkoutSet } from '../db/db'
import { getEntryPrefill } from '../db/plan'
import { addSet, getSetPrs, repeatLastSet } from '../db/repo'
import { parseMetres, parseReps, parseSeconds, parseWeight } from '../lib/parse'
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
  /** Time sets ask for seconds, distance sets for load and metres. */
  measure: Measure
  /** Plan weight step in kg (2 for dumbbells); the unit's normal step otherwise. */
  weightStepKg?: number
}

type Field = 'weight' | 'reps' | 'seconds' | 'metres'

/** Short text for a set: "60 × 8", "45 s" or "40 m · 32". */
export function setSummary(set: Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>, unit: WeightUnit): string {
  if (set.durationSec !== undefined) return `${set.durationSec} s`
  if (set.distanceM !== undefined) return `${set.distanceM} m · ${kgToDisplay(set.weightKg, unit)}`
  return `${kgToDisplay(set.weightKg, unit)} × ${set.reps}`
}

/** Weight and reps fields for the next set, pre-filled from last time. */
export function SetEntry({ workoutId, exerciseId, lastSet, unit, measure, weightStepKg }: SetEntryProps) {
  const toast = useToast()
  const prefill = useLiveQuery(() => getEntryPrefill(workoutId, exerciseId, unit), [workoutId, exerciseId, unit])
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [seconds, setSeconds] = useState('')
  const [metres, setMetres] = useState('')
  const [error, setError] = useState<{ field: Field; message: string } | null>(null)
  const [busy, setBusy] = useState(false)

  // Refill the fields whenever the suggestion for the next set changes. A null weight
  // (no suggestion yet) leaves the weight empty but still fills the target reps.
  const suggestedWeight = prefill && prefill.weightKg !== null ? String(kgToDisplay(prefill.weightKg, unit)) : ''
  const suggestedReps = prefill ? String(prefill.reps) : ''
  const suggestedSeconds = prefill?.durationSec !== undefined ? String(prefill.durationSec) : ''
  const suggestedMetres = prefill?.distanceM !== undefined ? String(prefill.distanceM) : ''
  const hasPrefill = Boolean(prefill)
  // Also refill after each logged set, so a short set's reps don't carry into the next one.
  const lastSetId = lastSet?.id
  useEffect(() => {
    if (!hasPrefill) return
    setWeight(suggestedWeight)
    setReps(suggestedReps)
    setSeconds(suggestedSeconds)
    setMetres(suggestedMetres)
    setError(null)
  }, [hasPrefill, suggestedWeight, suggestedReps, suggestedSeconds, suggestedMetres, lastSetId])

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
    if (measure === 'time') {
      const parsedSeconds = parseSeconds(seconds)
      if (parsedSeconds === null) {
        setError({ field: 'seconds', message: 'Enter the time held in whole seconds.' })
        return
      }
      setError(null)
      void save(() => addSet(workoutId, exerciseId, 0, 1, { durationSec: parsedSeconds }))
      return
    }
    const parsedWeight = parseWeight(weight)
    if (measure === 'distance') {
      const parsedMetres = parseMetres(metres)
      if (parsedWeight === null) {
        setError({ field: 'weight', message: `Enter the weight per hand in ${unit}.` })
        return
      }
      if (parsedMetres === null) {
        setError({ field: 'metres', message: 'Enter the distance in whole metres.' })
        return
      }
      setError(null)
      void save(() => addSet(workoutId, exerciseId, displayToKg(parsedWeight, unit), 1, { distanceM: parsedMetres }))
      return
    }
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
      {measure === 'time' ? (
        <NumberField
          id={`seconds-${exerciseId}`}
          label="Time held"
          hint="seconds"
          value={seconds}
          onChange={setSeconds}
          mode="numeric"
          step={5}
          min={1}
          invalid={error?.field === 'seconds'}
        />
      ) : (
        <>
          <NumberField
            id={`weight-${exerciseId}`}
            label={measure === 'distance' ? 'Weight per hand' : 'Weight'}
            hint={unit}
            value={weight}
            onChange={setWeight}
            mode="decimal"
            step={unit === 'kg' && weightStepKg ? weightStepKg : weightStep(unit)}
            min={0}
            invalid={error?.field === 'weight'}
          />
          {measure === 'distance' ? (
            <NumberField
              id={`metres-${exerciseId}`}
              label="Distance"
              hint="metres"
              value={metres}
              onChange={setMetres}
              mode="numeric"
              step={5}
              min={1}
              invalid={error?.field === 'metres'}
            />
          ) : (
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
          )}
        </>
      )}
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
          aria-label={lastSet ? `Repeat last set: ${setSummary(lastSet, unit)}` : 'Repeat last set'}
        >
          <Repeat className="size-5 shrink-0" aria-hidden />
          <span className="flex flex-col items-start leading-tight">
            <span className="text-sm">Repeat</span>
            {lastSet && (
              <span className="text-xs font-medium opacity-70 tabular-nums">
                {setSummary(lastSet, unit)}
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
