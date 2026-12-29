import { ArrowLeftRight, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { measureOf, type Exercise, type WorkoutSet } from '../db/db'
import { swapPlanExercise, type SlotInfo } from '../db/plan'
import { removeExerciseFromWorkout } from '../db/repo'
import { totalVolume } from '../lib/calc'
import type { PrKind } from '../lib/prs'
import { formatVolume, type WeightUnit } from '../lib/units'
import { btn, card, cx, iconBtn, muted, plural } from '../ui'
import { ConfirmDialog } from './ConfirmDialog'
import { SetEntry } from './SetEntry'
import { SetRow } from './SetRow'
import { Sheet } from './Sheet'
import { useToast } from './Toast'

interface ExerciseCardProps {
  workoutId: number
  exercise: Exercise
  sets: WorkoutSet[]
  unit: WeightUnit
  /** Scroll this card into view (used right after it is added). */
  focus?: boolean
  /** False shows a read-only view: no entry row, no remove button. */
  editing: boolean
  /** PR kinds by set id. */
  prs: ReadonlyMap<number, PrKind[]>
  /** Target, suggested weight and swap options when this is a strength-plan exercise. */
  plan?: SlotInfo
}

export function ExerciseCard({ workoutId, exercise, sets, unit, focus, editing, prs, plan }: ExerciseCardProps) {
  const toast = useToast()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [swapOpen, setSwapOpen] = useState(false)
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [focus])

  const measure = measureOf(exercise)
  const volume = measure === 'weight_reps' ? totalVolume(sets) : 0
  const details = [
    exercise.muscleGroup,
    plural(sets.length, 'set'),
    volume > 0 ? `${formatVolume(volume, unit)} volume` : null,
  ].filter(Boolean)

  async function remove() {
    setConfirmRemove(false)
    try {
      await removeExerciseFromWorkout(workoutId, exercise.id)
      toast(`${exercise.name} removed`)
    } catch {
      toast('Could not remove the exercise.', 'error')
    }
  }

  async function swap(exerciseId: number) {
    setSwapOpen(false)
    if (!plan) return
    try {
      await swapPlanExercise(workoutId, plan.slotId, exerciseId)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not swap the exercise.', 'error')
    }
  }

  return (
    <section ref={ref} className={cx(card, 'scroll-mt-24')} aria-label={exercise.name}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold">
            {plan?.pairLabel && <span className="mr-1.5 text-zinc-400">{plan.pairLabel}</span>}
            {exercise.name}
          </h2>
          <p className={cx('text-sm', muted)}>{details.join(' · ')}</p>
        </div>
        {editing && plan?.canSwap && plan.alternatives.length > 0 && (
          <button
            type="button"
            className={cx(iconBtn, '-mt-2')}
            onClick={() => setSwapOpen(true)}
            aria-label={`Swap ${exercise.name} for another exercise`}
          >
            <ArrowLeftRight className="size-5" />
          </button>
        )}
        {editing && (
          <button
            type="button"
            className={cx(iconBtn, '-mr-2 -mt-2')}
            onClick={() => setConfirmRemove(true)}
            aria-label={`Remove ${exercise.name} from this workout`}
          >
            <Trash2 className="size-5" />
          </button>
        )}
      </div>

      {plan && (
        <div className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950/40">
          <p className="text-zinc-700 dark:text-zinc-200">{plan.target}</p>
          {plan.suggestion && (
            <p className="mt-0.5 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {plan.suggestion.length <= 12 ? `Suggested: ${plan.suggestion}` : plan.suggestion}
            </p>
          )}
        </div>
      )}

      {sets.length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {sets.map((set) => (
            <SetRow
              key={set.id}
              set={set}
              unit={unit}
              editable={editing}
              prKinds={prs.get(set.id)}
              measure={measure}
            />
          ))}
        </ul>
      )}

      {editing && (
        <SetEntry
          workoutId={workoutId}
          exerciseId={exercise.id}
          lastSet={sets.at(-1)}
          unit={unit}
          measure={measure}
          weightStepKg={plan?.stepKg}
        />
      )}

      {plan && (
        <Sheet open={swapOpen} title={`Swap ${exercise.name}`} onClose={() => setSwapOpen(false)}>
          <ul className="space-y-2 p-4">
            {plan.alternatives.map((alt) => (
              <li key={alt.id}>
                <button type="button" className={cx(btn('secondary'), 'w-full')} onClick={() => void swap(alt.id)}>
                  {alt.name}
                </button>
              </li>
            ))}
          </ul>
          <p className={cx('px-4 pb-4 text-sm', muted)}>
            Later sessions will use your choice until you swap back.
          </p>
        </Sheet>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title={`Remove ${exercise.name}?`}
        message={
          sets.length > 0
            ? `Its ${plural(sets.length, 'set')} in this workout will be deleted.`
            : 'It has no sets in this workout yet.'
        }
        confirmLabel="Remove"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </section>
  )
}
