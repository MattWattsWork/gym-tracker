import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ExerciseForm } from '../components/ExerciseForm'
import { ExerciseList } from '../components/ExerciseList'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/Toast'
import { db, type Exercise } from '../db/db'
import { countSetsForExercise, createExercise, deleteExercise, updateExercise } from '../db/repo'
import { filterExercises } from '../lib/exercises'
import { btn, cx, muted } from '../ui'

export default function ExercisesPage() {
  const toast = useToast()
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ exercise: Exercise; setCount: number } | null>(null)

  const matches = filterExercises(exercises ?? [], query)

  async function askToDelete(exercise: Exercise) {
    setDeleting({ exercise, setCount: await countSetsForExercise(exercise.id) })
  }

  async function confirmDelete() {
    if (!deleting) return
    const { exercise } = deleting
    setDeleting(null)
    setEditing(null)
    try {
      await deleteExercise(exercise.id)
      toast(`${exercise.name} deleted`)
    } catch {
      toast('Could not delete the exercise.', 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Exercises"
        subtitle={exercises && `${exercises.length} saved`}
        actions={
          <button type="button" className={btn('primary', 'md')} onClick={() => setEditing('new')}>
            <Plus className="size-5" aria-hidden />
            New
          </button>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search exercises" className="mb-4" />

      <ExerciseList
        exercises={matches}
        onSelect={setEditing}
        trailing={() => <ChevronRight className="size-5 text-zinc-400" aria-hidden />}
      />
      {exercises && matches.length === 0 && (
        <p className={cx('px-1 text-sm', muted)}>
          {exercises.length === 0 ? 'No exercises yet. Tap New to add one.' : 'No exercises match.'}
        </p>
      )}

      <Sheet
        open={editing !== null}
        title={editing === 'new' ? 'New exercise' : 'Edit exercise'}
        onClose={() => setEditing(null)}
      >
        {editing === 'new' && (
          <ExerciseForm
            initialName={query.trim()}
            submitLabel="Create"
            onSubmit={async (name, group) => {
              await createExercise(name, group)
              setEditing(null)
              toast('Exercise added', 'success')
            }}
          />
        )}
        {editing && editing !== 'new' && (
          <>
            <ExerciseForm
              key={editing.id}
              initialName={editing.name}
              initialGroup={editing.muscleGroup}
              submitLabel="Save"
              onSubmit={async (name, group) => {
                await updateExercise(editing.id, { name, muscleGroup: group })
                setEditing(null)
              }}
            />
            <button
              type="button"
              className={cx(btn('ghostDanger', 'md'), 'mt-4 w-full')}
              onClick={() => void askToDelete(editing)}
            >
              <Trash2 className="size-5" aria-hidden />
              Delete exercise
            </button>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.exercise.name ?? 'exercise'}?`}
        message={
          deleting && deleting.setCount > 0
            ? `This also deletes ${deleting.setCount} logged ${deleting.setCount === 1 ? 'set' : 'sets'} from your history. This can't be undone.`
            : 'It has no logged sets.'
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
