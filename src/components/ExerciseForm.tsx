import { useState, type FormEvent } from 'react'
import { MUSCLE_GROUPS, isStandardGroup } from '../lib/exercises'
import { btn, cx, fieldLabel, textInput } from '../ui'

interface ExerciseFormProps {
  initialName?: string
  initialGroup?: string
  submitLabel: string
  /** Throw an Error to show its message under the form. */
  onSubmit: (name: string, muscleGroup: string) => Promise<void>
  onCancel?: () => void
}

export function ExerciseForm({
  initialName = '',
  initialGroup = '',
  submitLabel,
  onSubmit,
  onCancel,
}: ExerciseFormProps) {
  const [name, setName] = useState(initialName)
  const [group, setGroup] = useState(initialGroup)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Keep a custom group (e.g. from an import) selectable so saving doesn't drop it.
  const groups: readonly string[] =
    initialGroup && !isStandardGroup(initialGroup) ? [...MUSCLE_GROUPS, initialGroup] : MUSCLE_GROUPS

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit(name, group)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the exercise.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label htmlFor="exercise-name" className={fieldLabel}>
          Name
        </label>
        <input
          id="exercise-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          className={cx(textInput, 'mt-1')}
        />
      </div>

      <fieldset>
        <legend className={fieldLabel}>Muscle group (optional)</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {groups.map((g) => {
            const selected = group === g
            return (
              <button
                key={g}
                type="button"
                aria-pressed={selected}
                onClick={() => setGroup(selected ? '' : g)}
                className={cx(
                  'h-11 rounded-full px-4 text-sm font-medium ring-1',
                  selected
                    ? 'bg-emerald-600 text-white ring-emerald-600 dark:bg-emerald-500 dark:text-zinc-950 dark:ring-emerald-500'
                    : 'bg-white text-zinc-700 ring-zinc-300 dark:bg-zinc-950 dark:text-zinc-200 dark:ring-zinc-700',
                )}
              >
                {g}
              </button>
            )
          })}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className={cx('grid gap-2', onCancel ? 'grid-cols-2' : 'grid-cols-1')}>
        {onCancel && (
          <button type="button" className={btn('secondary')} onClick={onCancel}>
            Back
          </button>
        )}
        <button type="submit" className={btn('primary')} disabled={busy || !name.trim()}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
