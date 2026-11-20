import type { ReactNode } from 'react'
import type { Exercise } from '../db/db'
import { groupExercises } from '../lib/exercises'
import { cx, fieldLabel } from '../ui'

interface ExerciseListProps {
  exercises: readonly Exercise[]
  onSelect: (exercise: Exercise) => void
  /** Optional content at the end of each row, e.g. a tick or chevron. */
  trailing?: (exercise: Exercise) => ReactNode
}

/** Exercises grouped by muscle group, one large tappable row each. */
export function ExerciseList({ exercises, onSelect, trailing }: ExerciseListProps) {
  return (
    <div className="space-y-5">
      {groupExercises(exercises).map(({ group, exercises: items }) => (
        <section key={group}>
          <h3 className={cx(fieldLabel, 'mb-1.5 px-1')}>{group}</h3>
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200/70 dark:divide-zinc-800 dark:bg-zinc-950 dark:ring-zinc-800">
            {items.map((exercise) => (
              <li key={exercise.id}>
                <button
                  type="button"
                  onClick={() => onSelect(exercise)}
                  className="flex min-h-13 w-full items-center gap-3 px-4 py-3 text-left active:bg-zinc-100 dark:active:bg-zinc-800"
                >
                  <span className="flex-1 font-medium">{exercise.name}</span>
                  {trailing?.(exercise)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
