import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Exercise, WorkoutSet } from '../db/db'
import { removeExerciseFromWorkout } from '../db/repo'
import { totalVolume } from '../lib/calc'
import type { PrKind } from '../lib/prs'
import { formatVolume, type WeightUnit } from '../lib/units'
import { card, cx, iconBtn, muted, plural } from '../ui'
import { ConfirmDialog } from './ConfirmDialog'
import { SetEntry } from './SetEntry'
import { SetRow } from './SetRow'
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
}

export function ExerciseCard({ workoutId, exercise, sets, unit, focus, editing, prs }: ExerciseCardProps) {
  const toast = useToast()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [focus])

  const volume = totalVolume(sets)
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

  return (
    <section ref={ref} className={cx(card, 'scroll-mt-24')} aria-label={exercise.name}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold">{exercise.name}</h2>
          <p className={cx('text-sm', muted)}>{details.join(' · ')}</p>
        </div>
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

      {sets.length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {sets.map((set) => (
            <SetRow key={set.id} set={set} unit={unit} editable={editing} prKinds={prs.get(set.id)} />
          ))}
        </ul>
      )}

      {editing && (
        <SetEntry workoutId={workoutId} exerciseId={exercise.id} lastSet={sets.at(-1)} unit={unit} />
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
