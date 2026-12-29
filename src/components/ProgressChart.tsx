import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDate, formatShortDate } from '../lib/dates'
import type { ChartPoint, Metric } from '../lib/progress'
import { kgToDisplay, type WeightUnit } from '../lib/units'
import { chartColors, useIsDark } from '../theme'

interface ProgressChartProps {
  points: readonly ChartPoint[]
  metric: Metric
  unit: WeightUnit
}

const DAY = 24 * 60 * 60 * 1000
/** With more points than this, plain dots are hidden and only "new best" dots remain. */
const MAX_PLAIN_DOTS = 40

export function formatMetric(value: number, metric: Metric, unit: WeightUnit): string {
  if (metric === 'reps') return `${value} reps`
  if (metric === 'seconds') return `${value} s`
  if (metric === 'metres') return `${value} m`
  return `${value.toLocaleString('en-GB')} ${unit}`
}

/** Single-series line chart of one metric over time. */
export function ProgressChart({ points, metric, unit }: ProgressChartProps) {
  const colors = chartColors(useIsDark())
  const first = points[0]?.time ?? 0
  const last = points.at(-1)?.time ?? 0
  const pad = Math.max(DAY, (last - first) * 0.03)
  const showPlainDots = points.length <= MAX_PLAIN_DOTS
  // Only the all-time best gets the orange marker; marking every new best gets noisy fast.
  const recordIndex = points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0)

  return (
    <div className="h-60 w-full select-none" role="img" aria-label="Progress chart. Use Show as table for the values.">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points as ChartPoint[]} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke={colors.grid} />
          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={[first - pad, last + pad]}
            tickFormatter={(t: number) => formatShortDate(t)}
            tick={{ fill: colors.axis, fontSize: 12 }}
            stroke={colors.grid}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            width={48}
            domain={['auto', 'auto']}
            tick={{ fill: colors.axis, fontSize: 12 }}
            tickFormatter={(v: number) => v.toLocaleString('en-GB')}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ stroke: colors.cursor, strokeWidth: 1 }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const point = active ? (payload?.[0]?.payload as ChartPoint | undefined) : undefined
              if (!point) return null
              return (
                <div className="rounded-xl bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
                  <p className="text-zinc-500 dark:text-zinc-400">{formatDate(point.date)}</p>
                  <p className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {metric === 'top'
                      ? `${kgToDisplay(point.topSet.weightKg, unit)} ${unit} × ${point.topSet.reps}`
                      : formatMetric(point.value, metric, unit)}
                  </p>
                  {point.best && <p className="font-semibold text-amber-700 dark:text-amber-400">New best</p>}
                </div>
              )
            }}
          />
          <Line
            type="linear"
            dataKey="value"
            stroke={colors.line}
            strokeWidth={2}
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; index: number }) => {
              const { cx: x, cy: y, index } = props
              const record = index === recordIndex && points.length > 1
              if (x === undefined || y === undefined || (!record && !showPlainDots)) {
                return <g key={`dot-${index}`} />
              }
              return (
                <circle
                  key={`dot-${index}`}
                  cx={x}
                  cy={y}
                  r={record ? 6 : 4}
                  fill={record ? colors.best : colors.line}
                  stroke={colors.surface}
                  strokeWidth={record ? 2 : 1}
                />
              )
            }}
            activeDot={{ r: 7, fill: colors.line, stroke: colors.surface, strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
