import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ExerciseCard } from '../components/ExerciseCard'
import { ExercisePicker } from '../components/ExercisePicker'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import { db, type Exercise, type WorkoutSet } from '../db/db'
import { getPlanWorkoutInfo, type PlanWorkoutInfo } from '../db/plan'
import { addExerciseToWorkout, deleteWorkout, getPrMap, updateWorkout } from '../db/repo'
import { parseWeight } from '../lib/parse'
import { displayToKg, kgToDisplay, type WeightUnit } from '../lib/units'
import { formatDate, todayISO } from '../lib/dates'
import { useSettings } from '../settings'
import { btn, card, cx, fieldLabel, muted, plural, textInput } from '../ui'

async function loadWorkout(id: number, unit: WeightUnit) {
  if (!Number.isInteger(id)) return null
  const workout = await db.workouts.get(id)
  if (!workout) return null
  const [links, sets] = await Promise.all([
    db.workoutExercises.where('workoutId').equals(id).sortBy('position'),
    db.sets.where('workoutId').equals(id).toArray(),
  ])
  const exerciseIds = links.map((link) => link.exerciseId)
  const [exercises, prs] = await Promise.all([db.exercises.bulkGet(exerciseIds), getPrMap(exerciseIds)])
  const items: Array<{ exercise: Exercise; sets: WorkoutSet[] }> = []
  for (const exercise of exercises) {
    if (!exercise) continue
    items.push({
      exercise,
      sets: sets.filter((s) => s.exerciseId === exercise.id).sort((a, b) => a.setNumber - b.setNumber),
    })
  }
  return { workout, items, prs, plan: await getPlanWorkoutInfo(id, unit) }
}

export default function WorkoutPage() {
  const id = Number(useParams().id)
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const { unit } = useSettings()
  const data = useLiveQuery(() => loadWorkout(id, unit), [id, unit])

  const isNew = (location.state as { isNew?: boolean } | null)?.isNew === true
  const [pickerOpen, setPickerOpen] = useState(isNew)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [focusExerciseId, setFocusExerciseId] = useState<number | null>(null)
  // null = automatic: today's workouts open ready for logging, older ones open read-only.
  const [editingChoice, setEditingChoice] = useState<boolean | null>(isNew ? true : null)

  // Open the picker once for a new workout, not again when navigating back to it.
  useEffect(() => {
    if (isNew) navigate(location.pathname, { replace: true, state: null })
  }, [isNew, navigate, location.pathname])

  if (data === undefined) return <PageHeader back title="Workout" />

  if (data === null) {
    return (
      <>
        <PageHeader back title="Workout" />
        <p className={muted}>This workout no longer exists.</p>
        <Link to="/" className={cx(btn('secondary'), 'mt-4 w-full')}>
          Go home
        </Link>
      </>
    )
  }

  const { workout, items, prs, plan } = data
  const editing = editingChoice ?? workout.date === todayISO()
  const setCount = items.reduce((n, item) => n + item.sets.length, 0)

  async function pick(exerciseId: number) {
    setPickerOpen(false)
    try {
      await addExerciseToWorkout(id, exerciseId)
      setFocusExerciseId(exerciseId)
    } catch {
      toast('Could not add the exercise.', 'error')
    }
  }

  async function remove() {
    setConfirmDelete(false)
    navigate('/', { replace: true })
    try {
      await deleteWorkout(id)
      toast('Workout deleted')
    } catch {
      toast('Could not delete the workout.', 'error')
    }
  }

  return (
    <>
      <PageHeader
        back
        title={formatDate(workout.date)}
        subtitle={[plan?.title, plural(items.length, 'exercise'), plural(setCount, 'set')].filter(Boolean).join(' · ')}
        actions={
          <button
            type="button"
            className={btn(editing ? 'primary' : 'secondary', 'md')}
            onClick={() => setEditingChoice(!editing)}
          >
            {editing ? <Check className="size-5" aria-hidden /> : <Pencil className="size-5" aria-hidden />}
            {editing ? 'Done' : 'Edit'}
          </button>
        }
      />

      <div className="space-y-4">
        {editing ? (
          <div className={cx(card, 'space-y-3')}>
            <label className="block">
              <span className={fieldLabel}>Date</span>
              <input
                type="date"
                value={workout.date}
                onChange={(e) => {
                  if (!e.target.value) return
                  setEditingChoice(true)
                  void updateWorkout(id, { date: e.target.value })
                }}
                className={cx(textInput, 'mt-1')}
              />
            </label>
            <NotesField key={workout.id} workoutId={workout.id} notes={workout.notes} />
            {plan?.askBodyweight && (
              <BodyweightField key={`bw-${workout.id}-${unit}`} workoutId={workout.id} kg={workout.bodyweightKg} unit={unit} />
            )}
          </div>
        ) : (
          workout.notes && (
            <div className={card}>
              <p className={fieldLabel}>Notes</p>
              <p className="mt-1 whitespace-pre-line">{workout.notes}</p>
            </div>
          )
        )}

        {plan && <SessionNotes plan={plan} />}

        {items.map(({ exercise, sets }) => (
          <ExerciseCard
            key={exercise.id}
            workoutId={id}
            exercise={exercise}
            sets={sets}
            unit={unit}
            focus={focusExerciseId === exercise.id}
            editing={editing}
            prs={prs}
            plan={plan?.bySlotExercise.get(exercise.id)}
          />
        ))}

        {items.length === 0 && (
          <p className={cx('px-1 text-center', muted)}>
            {editing ? 'Add your first exercise to start logging sets.' : 'Nothing logged. Tap Edit to add exercises.'}
          </p>
        )}

        {editing && (
          <>
            <button type="button" className={cx(btn('secondary'), 'w-full')} onClick={() => setPickerOpen(true)}>
              <Plus className="size-5" aria-hidden />
              Add exercise
            </button>

            <button
              type="button"
              className={cx(btn('ghostDanger', 'md'), 'w-full')}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-5" aria-hidden />
              Delete workout
            </button>
          </>
        )}
      </div>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(exerciseId) => void pick(exerciseId)}
        selectedIds={new Set(items.map((item) => item.exercise.id))}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this workout?"
        message={
          setCount > 0
            ? `${formatDate(workout.date)} and its ${plural(setCount, 'set')} will be deleted. This can't be undone.`
            : `The empty workout on ${formatDate(workout.date)} will be deleted.`
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}

/** Notes are saved when the field loses focus. */
function NotesField({ workoutId, notes }: { workoutId: number; notes?: string }) {
  const [value, setValue] = useState(notes ?? '')

  return (
    <label className="block">
      <span className={fieldLabel}>Notes (optional)</span>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          const trimmed = value.trim()
          if (trimmed !== (notes ?? '')) void updateWorkout(workoutId, { notes: trimmed || undefined })
        }}
        rows={2}
        placeholder="How did it go?"
        className={cx(textInput, 'mt-1 h-auto min-h-12 py-3')}
      />
    </label>
  )
}

/** The plan's every-session reminders, folded away by default. */
function SessionNotes({ plan }: { plan: PlanWorkoutInfo }) {
  return (
    <details className={card}>
      <summary className="min-h-6 cursor-pointer font-semibold">Session notes</summary>
      <ul className={cx('mt-2 list-disc space-y-1 pl-5 text-sm', muted)}>
        {plan.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </details>
  )
}

/** Bodyweight on test and retest days (used for the weighted pull-up). Saved when the field loses focus. */
function BodyweightField({ workoutId, kg, unit }: { workoutId: number; kg?: number; unit: WeightUnit }) {
  const [value, setValue] = useState(kg !== undefined ? String(kgToDisplay(kg, unit)) : '')
  const [invalid, setInvalid] = useState(false)

  function save() {
    const trimmed = value.trim()
    if (!trimmed) {
      setInvalid(false)
      if (kg !== undefined) void updateWorkout(workoutId, { bodyweightKg: undefined })
      return
    }
    const parsed = parseWeight(trimmed)
    const parsedKg = parsed === null ? null : displayToKg(parsed, unit)
    if (parsedKg === null || parsedKg < 20 || parsedKg > 300) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    if (kg === undefined || parsed !== kgToDisplay(kg, unit)) void updateWorkout(workoutId, { bodyweightKg: parsedKg })
  }

  return (
    <label className="block">
      <span className={fieldLabel}>Bodyweight ({unit})</span>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        placeholder="Used for the weighted pull-up"
        aria-invalid={invalid}
        className={cx(textInput, 'mt-1', invalid && 'ring-2 ring-red-500')}
      />
      {invalid && <span className="mt-1 block text-sm text-red-600 dark:text-red-400">Enter a bodyweight between 20 and 300 kg.</span>}
    </label>
  )
}
