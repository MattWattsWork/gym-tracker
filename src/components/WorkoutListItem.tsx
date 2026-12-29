import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { dayLabel } from '../lib/dates'
import { compactSets, type FilteredWorkout } from '../lib/history'
import type { WeightUnit } from '../lib/units'
import { card, cx, muted, plural } from '../ui'

interface WorkoutListItemProps {
  workout: FilteredWorkout
  unit: WeightUnit
  today: string
}

/** One workout in History: date, set count, and its exercises (or the filtered exercise's sets). */
export function WorkoutListItem({ workout, unit, today }: WorkoutListItemProps) {
  const names = workout.exercises.map((e) => e.name)

  return (
    <li>
      <Link
        to={`/workout/${workout.id}`}
        className={cx(card, 'flex items-center gap-3 active:bg-zinc-50 dark:active:bg-zinc-800')}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">
              {dayLabel(workout.date, today)}
              {workout.planLabel && (
                <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  {workout.planLabel}
                </span>
              )}
            </p>
            <p className={cx('shrink-0 text-sm tabular-nums', muted)}>
              {workout.totalSets === 0 ? 'No sets' : plural(workout.totalSets, 'set')}
            </p>
          </div>

          {workout.matches.length > 0 ? (
            <dl className="mt-2 space-y-1.5">
              {workout.matches.map((match) => (
                <div key={match.id}>
                  <dt className="text-sm font-medium">{match.name}</dt>
                  <dd className="text-sm tabular-nums text-zinc-600 dark:text-zinc-300">
                    {compactSets(match.sets, unit) || 'No sets'}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className={cx('mt-1 line-clamp-2 text-sm', muted)}>
              {names.length > 0 ? names.join(' · ') : 'No exercises'}
            </p>
          )}

          {workout.notes && (
            <p className={cx('mt-1 truncate text-sm italic', muted)}>“{workout.notes}”</p>
          )}
        </div>
        <ChevronRight className="size-5 shrink-0 text-zinc-400" aria-hidden />
      </Link>
    </li>
  )
}
