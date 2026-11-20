import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { db } from '../db/db'
import { createExercise } from '../db/repo'
import { filterExercises } from '../lib/exercises'
import { cx, muted } from '../ui'
import { ExerciseForm } from './ExerciseForm'
import { ExerciseList } from './ExerciseList'
import { SearchInput } from './SearchInput'
import { Sheet } from './Sheet'

interface ExercisePickerProps {
  open: boolean
  onClose: () => void
  onPick: (exerciseId: number) => void
  /** Exercises already in the workout, shown with a tick. */
  selectedIds: ReadonlySet<number>
}

export function ExercisePicker({ open, onClose, onPick, selectedIds }: ExercisePickerProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Add exercise" tall>
      {/* Mounted only while open, so search and form reset each time. */}
      <PickerBody onPick={onPick} selectedIds={selectedIds} />
    </Sheet>
  )
}

function PickerBody({ onPick, selectedIds }: Omit<ExercisePickerProps, 'open' | 'onClose'>) {
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  const trimmed = query.trim()
  const matches = filterExercises(exercises ?? [], trimmed)
  const exactMatch = exercises?.some((e) => e.name.toLowerCase() === trimmed.toLowerCase())

  if (creating) {
    return (
      <ExerciseForm
        initialName={exactMatch ? '' : trimmed}
        submitLabel="Create and add"
        onCancel={() => setCreating(false)}
        onSubmit={async (name, group) => onPick(await createExercise(name, group))}
      />
    )
  }

  return (
    <div className="space-y-4">
      <SearchInput value={query} onChange={setQuery} placeholder="Search exercises" />
      <button
        type="button"
        onClick={() => setCreating(true)}
        className="flex min-h-13 w-full items-center gap-3 rounded-xl border-2 border-dashed border-zinc-300 px-4 py-3 text-left font-semibold text-emerald-700 active:bg-zinc-100 dark:border-zinc-700 dark:text-emerald-400 dark:active:bg-zinc-800"
      >
        <Plus className="size-5" aria-hidden />
        {trimmed && !exactMatch ? `Create “${trimmed}”` : 'New exercise'}
      </button>
      <ExerciseList
        exercises={matches}
        onSelect={(e) => onPick(e.id)}
        trailing={(e) =>
          selectedIds.has(e.id) && (
            <Check className="size-5 text-emerald-600 dark:text-emerald-400" aria-label="In this workout" />
          )
        }
      />
      {exercises && matches.length === 0 && (
        <p className={cx('px-1 text-sm', muted)}>No exercises match “{trimmed}”.</p>
      )}
    </div>
  )
}
