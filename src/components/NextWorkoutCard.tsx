import { useLiveQuery } from 'dexie-react-hooks'
import { Play } from 'lucide-react'
import { useNavigate } from 'react-router'
import { getPlanOverview, startPlanSession } from '../db/plan'
import type { WeightUnit } from '../lib/units'
import { btn, card, cx, fieldLabel, muted } from '../ui'
import { useToast } from './Toast'

/** Home's "Next workout" card: the next session in the strength plan, ready to start. */
export function NextWorkoutCard({ unit }: { unit: WeightUnit }) {
  const navigate = useNavigate()
  const toast = useToast()
  const overview = useLiveQuery(() => getPlanOverview(unit), [unit])
  if (!overview) return null

  const { state, title, shortTitle, lines } = overview
  const notStarted = state.block === 1 && state.doneCount === 0 && state.startedWorkoutId === undefined

  async function start() {
    try {
      const id = await startPlanSession(state.next.key)
      navigate(`/workout/${id}`)
    } catch {
      toast('Could not start the workout. Storage may be unavailable.', 'error')
    }
  }

  const heading = state.blockComplete
    ? `Block ${state.block} complete`
    : notStarted
      ? 'Start your strength plan'
      : 'Next workout'
  const action = state.blockComplete
    ? `Start block ${state.block + 1}`
    : `${state.startedWorkoutId !== undefined ? 'Continue' : 'Start'} ${shortTitle}`

  return (
    <section className={cx(card, 'ring-emerald-300 dark:ring-emerald-800')} aria-labelledby="next-workout-heading">
      <h2 id="next-workout-heading" className={fieldLabel}>
        {heading}
      </h2>
      <p className="mt-1 text-xl font-bold">{state.blockComplete ? `Up next: ${title}` : title}</p>
      <p className={cx('text-sm', muted)}>
        {state.blockComplete
          ? 'Your week-12 retests set the weights for the new block.'
          : `Block ${state.block} · ${state.doneCount} of ${state.totalCount} done`}
      </p>
      {notStarted && (
        <p className={cx('mt-2 text-sm', muted)}>
          First, test your main lifts. The app works out your training weights from the results.
        </p>
      )}

      <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
        {lines.map((line) => {
          // Weights sit on the right; longer guidance goes under the target.
          const weight = line.suggestion && line.suggestion.length <= 12 ? line.suggestion : undefined
          const guidance = line.suggestion && !weight ? line.suggestion : undefined
          return (
          <li key={line.slotId} className="flex gap-2 py-2">
            <span className="w-6 shrink-0 text-sm font-semibold text-zinc-400">{line.pairLabel}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-medium">{line.name}</p>
                {weight && (
                  <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {weight}
                  </p>
                )}
              </div>
              <p className={cx('text-sm', muted)}>{line.target}</p>
              {guidance && <p className="text-sm text-emerald-700 dark:text-emerald-400">{guidance}</p>}
            </div>
          </li>
          )
        })}
      </ul>

      <button type="button" className={cx(btn('primary', 'xl'), 'mt-3 w-full')} onClick={() => void start()}>
        <Play className="size-5" aria-hidden />
        {action}
      </button>
    </section>
  )
}
