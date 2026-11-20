import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Download, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { exportJsonBackup } from '../backupActions'
import { InstallHint } from '../components/InstallHint'
import { PageHeader } from '../components/PageHeader'
import { SampleDataControls } from '../components/SampleDataControls'
import { useToast } from '../components/Toast'
import { db, type Workout } from '../db/db'
import { createWorkout } from '../db/repo'
import { daysBetween, formatDate, relativeDays, todayISO } from '../lib/dates'
import { summaryStats } from '../lib/stats'
import { updateSettings, useSettings } from '../settings'
import { btn, card, cx, fieldLabel, muted, plural } from '../ui'

const BACKUP_NUDGE_AFTER_WORKOUTS = 10
const BACKUP_NUDGE_AFTER_DAYS = 30

/** Dates of workouts that have at least one set (empty workouts don't count). */
async function loggedWorkoutDates(): Promise<string[]> {
  const ids = (await db.sets.orderBy('workoutId').uniqueKeys()) as number[]
  const workouts = await db.workouts.bulkGet(ids)
  return workouts.filter((w): w is Workout => w !== undefined).map((w) => w.date)
}

function StatTile({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className={cx(card, 'p-3')}>
      <p className="text-3xl font-bold tabular-nums">{value}</p>
      <p className="text-sm font-medium">{label}</p>
      {note && <p className={cx('mt-0.5 text-xs leading-snug', muted)}>{note}</p>}
    </div>
  )
}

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
  const dates = useLiveQuery(loggedWorkoutDates, [])
  const totalWorkouts = useLiveQuery(() => db.workouts.count(), [])
  const ownWorkouts = useLiveQuery(() => db.workouts.filter((w) => !w.isSample).count(), [])
  const settings = useSettings()
  const lastBackupDate = settings.lastBackupAt ? todayISO(new Date(settings.lastBackupAt)) : undefined
  const backupDue =
    ownWorkouts !== undefined &&
    ownWorkouts >= BACKUP_NUDGE_AFTER_WORKOUTS &&
    (!lastBackupDate || daysBetween(lastBackupDate, today) > BACKUP_NUDGE_AFTER_DAYS)

  async function backUpNow() {
    try {
      const outcome = await exportJsonBackup()
      if (outcome !== 'cancelled') toast('Backup saved', 'success')
    } catch {
      toast('Could not create the backup.', 'error')
    }
  }

  async function start() {
    try {
      const id = await createWorkout()
      navigate(`/workout/${id}`, { state: { isNew: true } })
    } catch {
      toast('Could not start a workout. Storage may be unavailable.', 'error')
    }
  }

  const stats = dates ? summaryStats(dates, today) : undefined
  const streakNote = !stats
    ? undefined
    : stats.streakWeeks === 0
      ? 'Train this week to start one'
      : stats.streakIncludesThisWeek
        ? 'Including this week'
        : 'Train this week to keep it'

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
                        {plural(exercises, 'exercise')} · {plural(sets, 'set')}
                      </p>
                    </div>
                    <ChevronRight className="size-5 text-zinc-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {stats && (
          <section aria-label="Summary">
            <h2 className={cx(fieldLabel, 'mb-2 px-1')}>Summary</h2>
            <div className="grid grid-cols-3 gap-2">
              <StatTile value={String(stats.thisWeek)} label="This week" />
              <StatTile value={String(stats.thisMonth)} label="This month" />
              <StatTile
                value={String(stats.streakWeeks)}
                label="Week streak"
                note={streakNote}
              />
            </div>
            <p className={cx('mt-2 px-1 text-xs', muted)}>
              Workouts with at least one set. Weeks run Monday to Sunday.
            </p>
          </section>
        )}

        {backupDue && (
          <section className={cx(card, 'ring-amber-300 dark:ring-amber-700')} aria-labelledby="backup-heading">
            <h2 id="backup-heading" className="font-semibold">
              Time for a backup
            </h2>
            <p className={cx('mt-1 text-sm', muted)}>
              {lastBackupDate
                ? `Your last backup was ${relativeDays(lastBackupDate, today)}.`
                : 'You haven’t backed up yet.'}{' '}
              Your workouts live only on this phone, so keep a copy in Files or iCloud Drive.
            </p>
            <button type="button" className={cx(btn('primary', 'md'), 'mt-3 w-full')} onClick={() => void backUpNow()}>
              <Download className="size-5" aria-hidden />
              Export backup
            </button>
          </section>
        )}

        {!settings.installHintDismissed && (
          <InstallHint onDismiss={() => updateSettings({ installHintDismissed: true })} />
        )}

        {totalWorkouts === 0 && (
          <section className={card}>
            <p className="font-semibold">New here?</p>
            <p className={cx('mt-1 text-sm', muted)}>
              Load ten weeks of sample workouts to see the charts and records working. You can clear
              them in Settings, and your own workouts are never touched.
            </p>
            <SampleDataControls className="mt-4" />
          </section>
        )}
      </div>
    </>
  )
}
