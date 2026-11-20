import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import { db } from '../db/db'
import { createWorkout } from '../db/repo'
import { formatDate, todayISO } from '../lib/dates'
import { btn, card, cx, fieldLabel, muted } from '../ui'

export default function HomePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const today = todayISO()

  const todays = useLiveQuery(async () => {
    const workouts = await db.workouts.where('date').equals(today).sortBy('id')
    return Promise.all(
      workouts.map(async (workout) => ({
        workout,
        exercises: await db.workoutExercises.where('workoutId').equals(workout.id).count(),
        sets: await db.sets.where('workoutId').equals(workout.id).count(),
      })),
    )
  }, [today])
  const totalWorkouts = useLiveQuery(() => db.workouts.count(), [])

  async function start() {
    try {
      const id = await createWorkout()
      navigate(`/workout/${id}`, { state: { isNew: true } })
    } catch {
      toast('Could not start a workout. Storage may be unavailable.', 'error')
    }
  }

  return (
    <>
      <PageHeader title="Gym Tracker" subtitle={formatDate(today)} />

      <div className="space-y-6">
        <button type="button" className={cx(btn('primary', 'xl'), 'w-full')} onClick={() => void start()}>
          <Plus className="size-6" aria-hidden />
          Start workout
        </button>

        {todays && todays.length > 0 && (
          <section>
            <h2 className={cx(fieldLabel, 'mb-2 px-1')}>Today</h2>
            <ul className="space-y-2">
              {todays.map(({ workout, exercises, sets }) => (
                <li key={workout.id}>
                  <Link
                    to={`/workout/${workout.id}`}
                    className={cx(card, 'flex min-h-16 items-center gap-3 active:bg-zinc-50 dark:active:bg-zinc-800')}
                  >
                    <div className="flex-1">
                      <p className="font-semibold">Continue workout</p>
                      <p className={cx('text-sm', muted)}>
                        {exercises} {exercises === 1 ? 'exercise' : 'exercises'} · {sets}{' '}
                        {sets === 1 ? 'set' : 'sets'}
                      </p>
                    </div>
                    <ChevronRight className="size-5 text-zinc-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {totalWorkouts !== undefined && (
          <p className={cx('px-1 text-sm', muted)}>
            {totalWorkouts === 0
              ? 'No workouts logged yet.'
              : `${totalWorkouts} ${totalWorkouts === 1 ? 'workout' : 'workouts'} logged.`}{' '}
            Weekly summary and streak arrive in stage (c).
          </p>
        )}
      </div>
    </>
  )
}
