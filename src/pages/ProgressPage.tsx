import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { SampleDataControls } from '../components/SampleDataControls'
import { db } from '../db/db'
import { dayLabel, formatShortDate, todayISO } from '../lib/dates'
import { exerciseOverview } from '../lib/progress'
import { kgToDisplay } from '../lib/units'
import { useSettings } from '../settings'
import { btn, card, cx, muted, plural } from '../ui'

async function loadOverview() {
  const [exercises, workouts, sets] = await Promise.all([
    db.exercises.toArray(),
    db.workouts.toArray(),
    db.sets.toArray(),
  ])
  return exerciseOverview({ exercises, workouts, sets })
}

/** "today", "yesterday" or "13 Nov" */
function lastTrained(iso: string, today: string): string {
  const label = dayLabel(iso, today)
  return label === 'Today' || label === 'Yesterday' ? label.toLowerCase() : formatShortDate(iso)
}

export default function ProgressPage() {
  const { unit } = useSettings()
  const rows = useLiveQuery(loadOverview, [])
  const today = todayISO()

  if (rows === undefined) return <PageHeader title="Progress" />

  if (rows.length === 0) {
    return (
      <>
        <PageHeader title="Progress" />
        <div className={card}>
          <p className="font-semibold">No progress to show yet</p>
          <p className={cx('mt-1 text-sm', muted)}>
            Charts and personal records appear once you log sets. To see how it looks first, load some
            sample workouts. You can clear them at any time.
          </p>
          <SampleDataControls className="mt-4" />
          <Link to="/" className={cx(btn('primary'), 'mt-2 w-full')}>
            Start a workout
          </Link>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Progress" subtitle="Tap an exercise for charts and records" />
      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-2xl bg-white ring-1 ring-zinc-200/70 dark:divide-zinc-800 dark:bg-zinc-900 dark:ring-zinc-800">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              to={`/progress/${row.id}`}
              className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-zinc-50 dark:active:bg-zinc-800"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{row.name}</p>
                <p className={cx('text-sm', muted)}>
                  {plural(row.sessions, 'session')} · last {lastTrained(row.lastDate, today)}
                </p>
              </div>
              {(row.bestSeconds > 0 || row.bestMetres > 0) && (
                <div className="text-right">
                  <p className="font-semibold tabular-nums">
                    {row.bestSeconds > 0 ? `${row.bestSeconds} s` : `${row.bestMetres} m`}
                  </p>
                  <p className={cx('text-xs', muted)}>{row.bestSeconds > 0 ? 'longest hold' : 'furthest'}</p>
                </div>
              )}
              {row.bestE1rm > 0 && (
                <div className="text-right">
                  <p className="font-semibold tabular-nums">
                    {Math.round(kgToDisplay(row.bestE1rm, unit))} {unit}
                  </p>
                  <p className={cx('text-xs', muted)}>best est. 1RM</p>
                </div>
              )}
              <ChevronRight className="size-5 shrink-0 text-zinc-400" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
