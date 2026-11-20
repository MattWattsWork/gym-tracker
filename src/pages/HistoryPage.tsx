import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { WorkoutListItem } from '../components/WorkoutListItem'
import { db } from '../db/db'
import { todayISO } from '../lib/dates'
import { filterByExercise, groupByMonth, summariseWorkouts, topExercises } from '../lib/history'
import { useSettings } from '../settings'
import { btn, card, chip, cx, fieldLabel, muted, plural } from '../ui'

const PAGE_SIZE = 40

async function loadSummaries() {
  const [workouts, links, sets, exercises] = await Promise.all([
    db.workouts.toArray(),
    db.workoutExercises.toArray(),
    db.sets.toArray(),
    db.exercises.toArray(),
  ])
  return summariseWorkouts({ workouts, links, sets, exercises })
}

export default function HistoryPage() {
  const { unit } = useSettings()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [limit, setLimit] = useState(PAGE_SIZE)
  const summaries = useLiveQuery(loadSummaries, [])

  // The filter lives in the URL so it is still there after opening a workout and coming back.
  const setQuery = (q: string) => {
    setLimit(PAGE_SIZE)
    setParams(q ? { q } : {}, { replace: true })
  }

  if (summaries === undefined) return <PageHeader title="History" />

  if (summaries.length === 0) {
    return (
      <>
        <PageHeader title="History" />
        <div className={card}>
          <p className="font-semibold">No workouts yet</p>
          <p className={cx('mt-1 text-sm', muted)}>Workouts you log will appear here, newest first.</p>
          <Link to="/" className={cx(btn('primary'), 'mt-4 w-full')}>
            Start a workout
          </Link>
        </div>
      </>
    )
  }

  const trimmed = query.trim()
  const filtered = filterByExercise(summaries, trimmed)
  const visible = filtered.slice(0, limit)
  const chips = topExercises(summaries, 8)
  const today = todayISO()

  return (
    <>
      <PageHeader
        title="History"
        subtitle={
          trimmed
            ? `${filtered.length} of ${plural(summaries.length, 'workout')}`
            : plural(summaries.length, 'workout')
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Filter by exercise" />

      {chips.length > 0 && (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {chips.map((c) => {
            const active = trimmed.toLowerCase() === c.name.toLowerCase()
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setQuery(active ? '' : c.name)}
                className={chip(active)}
              >
                {c.name}
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-5 space-y-6">
        {groupByMonth(visible).map((group) => (
          <section key={group.key} aria-label={group.label}>
            <h2 className={cx(fieldLabel, 'mb-2 px-1')}>{group.label}</h2>
            <ul className="space-y-2">
              {group.workouts.map((workout) => (
                <WorkoutListItem key={workout.id} workout={workout} unit={unit} today={today} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className={cx('mt-2 px-1 text-sm', muted)}>No workouts include “{trimmed}”.</p>
      )}

      {filtered.length > limit && (
        <button
          type="button"
          className={cx(btn('secondary'), 'mt-4 w-full')}
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
        >
          Show older workouts
        </button>
      )}
    </>
  )
}
