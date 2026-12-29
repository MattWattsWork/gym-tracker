import { useLiveQuery } from 'dexie-react-hooks'
import { History, Table } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { ProgressChart, formatMetric } from '../components/ProgressChart'
import { Segmented } from '../components/Segmented'
import { db, measureOf } from '../db/db'
import { exerciseHistory } from '../db/repo'
import { formatDate, formatShortDate } from '../lib/dates'
import { chartPoints, sessionSeries, type Metric } from '../lib/progress'
import { exerciseRecords } from '../lib/prs'
import { formatWeight, kgToDisplay } from '../lib/units'
import { useSettings } from '../settings'
import { btn, card, cx, fieldLabel, muted, plural } from '../ui'

const WEIGHT_METRICS: ReadonlyArray<{ value: Metric; label: string }> = [
  { value: 'top', label: 'Top set' },
  { value: 'e1rm', label: 'Est. 1RM' },
  { value: 'volume', label: 'Volume' },
]

const METRIC_TITLES: Record<Metric, string> = {
  top: 'Heaviest set each session',
  e1rm: 'Best estimated 1RM each session',
  volume: 'Total volume each session (weight × reps)',
  reps: 'Total reps each session',
  seconds: 'Longest hold each session (seconds)',
  metres: 'Furthest carry each session (metres)',
}

async function load(id: number) {
  if (!Number.isInteger(id)) return null
  const exercise = await db.exercises.get(id)
  if (!exercise) return null
  return { exercise, history: (await exerciseHistory([id])).get(id) ?? [] }
}

export default function ExerciseProgressPage() {
  const id = Number(useParams().id)
  const { unit } = useSettings()
  const data = useLiveQuery(() => load(id), [id])
  const [metric, setMetric] = useState<Metric>('top')
  const [showTable, setShowTable] = useState(false)

  if (data === undefined) return <PageHeader back title="Progress" />
  if (data === null) {
    return (
      <>
        <PageHeader back title="Progress" />
        <p className={muted}>This exercise no longer exists.</p>
      </>
    )
  }

  const { exercise, history } = data
  const series = sessionSeries(history)
  const records = exerciseRecords(history)
  const bodyweightOnly = history.every((s) => s.weightKg === 0)
  const measure = measureOf(exercise)
  const fixedMetric: Metric | null =
    measure === 'time' ? 'seconds' : measure === 'distance' ? 'metres' : bodyweightOnly ? 'reps' : null
  const shown: Metric = fixedMetric ?? metric
  const points = chartPoints(series, shown, unit)

  return (
    <>
      <PageHeader
        back
        title={exercise.name}
        subtitle={
          series.length > 0
            ? `${plural(series.length, 'session')} · last ${formatDate(series.at(-1)!.date)}`
            : 'Not logged yet'
        }
      />

      {series.length === 0 ? (
        <p className={muted}>Log a set of {exercise.name} to see its progress here.</p>
      ) : (
        <div className="space-y-4">
          {fixedMetric === null && (
            <Segmented label="Chart" options={WEIGHT_METRICS} value={metric} onChange={setMetric} />
          )}

          <section className={card} aria-label="Chart">
            <h2 className={fieldLabel}>{METRIC_TITLES[shown]}</h2>
            <div className="-mx-2 mt-3">
              <ProgressChart points={points} metric={shown} unit={unit} />
            </div>
            {series.length === 1 && (
              <p className={cx('mt-2 text-sm', muted)}>Log this exercise again to see a trend.</p>
            )}
            {points.length > 1 && (
              <p className={cx('mt-2 flex items-center gap-2 text-xs', muted)}>
                <span className="inline-block size-3 rounded-full bg-amber-600 ring-2 ring-white dark:ring-zinc-900" />
                Larger orange dot marks your best. Tap the chart for details.
              </p>
            )}
            <button
              type="button"
              className={cx(btn('ghost', 'md'), 'mt-2 w-full')}
              aria-expanded={showTable}
              onClick={() => setShowTable((v) => !v)}
            >
              <Table className="size-5" aria-hidden />
              {showTable ? 'Hide table' : 'Show as table'}
            </button>
            {showTable && (
              <table className="mt-2 w-full text-sm tabular-nums">
                <thead>
                  <tr className={cx('text-left', muted)}>
                    <th className="py-1 font-medium">Date</th>
                    <th className="py-1 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {[...points].reverse().map((p) => (
                    <tr key={p.workoutId}>
                      <td className="py-2">{formatDate(p.date)}</td>
                      <td className="py-2 text-right">
                        {shown === 'top'
                          ? `${kgToDisplay(p.topSet.weightKg, unit)} ${unit} × ${p.topSet.reps}`
                          : formatMetric(p.value, shown, unit)}
                        {p.best && (
                          <span className="ml-1 font-semibold text-amber-700 dark:text-amber-400">new best</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {measure === 'weight_reps' && <section aria-label="Personal records" className="space-y-3">
            <h2 className={cx(fieldLabel, 'px-1')}>Personal records</h2>
            {(records.heaviest || records.bestE1rm) && (
              <div className="grid grid-cols-2 gap-3">
                {records.heaviest && (
                  <div className={card}>
                    <p className={cx('text-sm', muted)}>Heaviest weight</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">{formatWeight(records.heaviest.weightKg, unit)}</p>
                    <p className={cx('text-sm', muted)}>
                      × {records.heaviest.reps} · {formatShortDate(records.heaviest.date)}
                    </p>
                  </div>
                )}
                {records.bestE1rm && (
                  <div className={card}>
                    <p className={cx('text-sm', muted)}>Best est. 1RM</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">
                      {Math.round(kgToDisplay(records.bestE1rm.value, unit))} {unit}
                    </p>
                    <p className={cx('text-sm', muted)}>
                      {kgToDisplay(records.bestE1rm.weightKg, unit)} × {records.bestE1rm.reps} ·{' '}
                      {formatShortDate(records.bestE1rm.date)}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className={card}>
              <p className={cx('text-sm', muted)}>Most reps at each weight</p>
              <table className="mt-2 w-full text-sm tabular-nums">
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {records.repsByWeight.slice(0, 10).map((r) => (
                    <tr key={r.weightKg}>
                      <td className="py-2 font-medium">
                        {r.weightKg === 0 ? 'Bodyweight' : formatWeight(r.weightKg, unit)}
                      </td>
                      <td className="py-2 text-right font-semibold">{plural(r.reps, 'rep')}</td>
                      <td className={cx('w-20 py-2 text-right', muted)}>{formatShortDate(r.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {records.repsByWeight.length > 10 && (
                <p className={cx('mt-2 text-xs', muted)}>Showing your 10 heaviest weights.</p>
              )}
            </div>
          </section>}

          <Link
            to={`/history?q=${encodeURIComponent(exercise.name)}`}
            className={cx(btn('secondary'), 'w-full')}
          >
            <History className="size-5" aria-hidden />
            See every session in History
          </Link>
        </div>
      )}
    </>
  )
}
