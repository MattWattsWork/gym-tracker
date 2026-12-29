import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BjjSheet } from '../components/BjjSheet'
import { PageHeader } from '../components/PageHeader'
import { db, type BjjSession } from '../db/db'
import { bjjKindLabel, bjjTotals, formatMinutes, weeklyMinutes } from '../lib/bjj'
import { dayLabel, formatShortDate, todayISO } from '../lib/dates'
import { chartColors, useIsDark } from '../theme'
import { btn, card, cx, fieldLabel, muted, plural } from '../ui'

const CHART_WEEKS = 12

/** Every jiu-jitsu session, with totals and a weekly chart. */
export default function BjjPage() {
  const sessions = useLiveQuery(() => db.bjjSessions.orderBy('date').reverse().toArray(), [])
  const [editing, setEditing] = useState<BjjSession | undefined>()
  const [sheetOpen, setSheetOpen] = useState(false)
  const colors = chartColors(useIsDark())

  if (!sessions) return null
  const today = todayISO()
  const totals = bjjTotals(sessions, today)
  const weeks = weeklyMinutes(sessions, today, CHART_WEEKS).map((w) => ({ ...w, hours: Math.round((w.minutes / 60) * 10) / 10 }))

  function open(session?: BjjSession) {
    setEditing(session)
    setSheetOpen(true)
  }

  const tiles = [
    { label: 'This week', minutes: totals.weekMinutes },
    { label: 'This month', minutes: totals.monthMinutes },
    { label: 'This year', minutes: totals.yearMinutes },
    { label: 'All time', minutes: totals.allMinutes },
  ]

  return (
    <>
      <PageHeader back title="Jiu-jitsu" subtitle={plural(totals.allSessions, 'session')} />

      <div className="space-y-4">
        <button type="button" className={cx(btn('primary'), 'w-full')} onClick={() => open()}>
          <Plus className="size-5" aria-hidden />
          Log jiu-jitsu
        </button>

        <section className="grid grid-cols-2 gap-3" aria-label="Totals">
          {tiles.map((t) => (
            <div key={t.label} className={card}>
              <p className={cx('text-sm', muted)}>{t.label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{formatMinutes(t.minutes)}</p>
            </div>
          ))}
        </section>

        <section className={card} aria-label="Hours per week">
          <h2 className={fieldLabel}>Hours per week</h2>
          <div className="-mx-2 mt-3 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeks} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid vertical={false} stroke={colors.grid} />
                <XAxis
                  dataKey="weekStart"
                  tickFormatter={(w: string) => formatShortDate(w)}
                  tick={{ fill: colors.axis, fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                  minTickGap={16}
                />
                <YAxis allowDecimals={false} tick={{ fill: colors.axis, fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: colors.grid }}
                  contentStyle={{ background: colors.surface, borderColor: colors.grid, borderRadius: 12 }}
                  labelFormatter={(w) => `Week of ${formatShortDate(String(w))}`}
                  formatter={(_value, _name, item) => [formatMinutes(item.payload.minutes), 'Time']}
                />
                <Bar dataKey="hours" fill={colors.line} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className={cx('mt-1 text-xs', muted)}>Last {CHART_WEEKS} weeks, Monday to Sunday.</p>
        </section>

        <section aria-label="Sessions">
          <h2 className={cx(fieldLabel, 'mb-2 px-1')}>Sessions</h2>
          {sessions.length === 0 ? (
            <p className={cx('px-1', muted)}>No sessions yet. Log your first one above.</p>
          ) : (
            <ul className={cx(card, 'divide-y divide-zinc-200 p-0 dark:divide-zinc-800')}>
              {sessions.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left active:bg-zinc-50 dark:active:bg-zinc-800"
                    onClick={() => open(s)}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {dayLabel(s.date, today)} · {bjjKindLabel(s.kind)}
                      </p>
                      {s.notes && <p className={cx('truncate text-sm', muted)}>{s.notes}</p>}
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums">{formatMinutes(s.minutes)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <BjjSheet open={sheetOpen} session={editing} onClose={() => setSheetOpen(false)} />
    </>
  )
}
