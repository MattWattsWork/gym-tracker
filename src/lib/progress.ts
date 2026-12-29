import { bestOneRepMax, estimateOneRepMax, topSet, totalVolume, type SetLike } from './calc'
import { parseISODate } from './dates'
import { sortChronologically, type HistorySet } from './prs'
import { kgToDisplay, type WeightUnit } from './units'

export type Metric = 'top' | 'e1rm' | 'volume' | 'reps' | 'seconds' | 'metres'

export interface ChartPoint {
  workoutId: number
  date: string
  /** Local-midnight timestamp, for a time-scaled x-axis. */
  time: number
  /** In the display unit (or reps). */
  value: number
  /** Beat every earlier session on this metric. */
  best: boolean
  topSet: SetLike
}

const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals

function metricValue(point: SessionPoint, metric: Metric, unit: WeightUnit): number {
  switch (metric) {
    case 'top':
      return kgToDisplay(point.topSet.weightKg, unit)
    case 'e1rm':
      return round(kgToDisplay(point.bestE1rm, unit), 1)
    case 'volume':
      return Math.round(kgToDisplay(point.volume, unit))
    case 'reps':
      return point.totalReps
    case 'seconds':
      return point.bestSeconds
    case 'metres':
      return point.bestMetres
  }
}

/** Chart-ready points for one metric. The first session is the baseline, never a "best". */
export function chartPoints(series: readonly SessionPoint[], metric: Metric, unit: WeightUnit): ChartPoint[] {
  let max = -Infinity
  return series.map((point, index) => {
    const value = metricValue(point, metric, unit)
    const best = index > 0 && value > max
    max = Math.max(max, value)
    return {
      workoutId: point.workoutId,
      date: point.date,
      time: parseISODate(point.date).getTime(),
      value,
      best,
      topSet: point.topSet,
    }
  })
}

export interface ExerciseOverviewRow {
  id: number
  name: string
  muscleGroup?: string
  sessions: number
  lastDate: string
  bestE1rm: number
  /** Longest hold (time exercises), else 0. */
  bestSeconds: number
  /** Furthest carry (distance exercises), else 0. */
  bestMetres: number
}

/** Exercises that have logged sets, most recently trained first. */
export function exerciseOverview(input: {
  exercises: ReadonlyArray<{ id: number; name: string; muscleGroup?: string }>
  workouts: ReadonlyArray<{ id: number; date: string }>
  sets: ReadonlyArray<SetLike & { workoutId: number; exerciseId: number; durationSec?: number; distanceM?: number }>
}): ExerciseOverviewRow[] {
  const dateById = new Map(input.workouts.map((w) => [w.id, w.date]))
  const stats = new Map<
    number,
    { workouts: Set<number>; lastDate: string; bestE1rm: number; bestSeconds: number; bestMetres: number }
  >()

  for (const set of input.sets) {
    const date = dateById.get(set.workoutId)
    if (!date) continue
    const entry = stats.get(set.exerciseId) ?? {
      workouts: new Set<number>(),
      lastDate: date,
      bestE1rm: 0,
      bestSeconds: 0,
      bestMetres: 0,
    }
    entry.workouts.add(set.workoutId)
    if (date > entry.lastDate) entry.lastDate = date
    if (set.durationSec !== undefined) entry.bestSeconds = Math.max(entry.bestSeconds, set.durationSec)
    else if (set.distanceM !== undefined) entry.bestMetres = Math.max(entry.bestMetres, set.distanceM)
    else entry.bestE1rm = Math.max(entry.bestE1rm, estimateOneRepMax(set.weightKg, set.reps))
    stats.set(set.exerciseId, entry)
  }

  return input.exercises
    .flatMap((exercise) => {
      const entry = stats.get(exercise.id)
      if (!entry) return []
      return [
        {
          id: exercise.id,
          name: exercise.name,
          ...(exercise.muscleGroup ? { muscleGroup: exercise.muscleGroup } : {}),
          sessions: entry.workouts.size,
          lastDate: entry.lastDate,
          bestE1rm: entry.bestE1rm,
          bestSeconds: entry.bestSeconds,
          bestMetres: entry.bestMetres,
        },
      ]
    })
    .sort((a, b) => (a.lastDate === b.lastDate ? a.name.localeCompare(b.name) : a.lastDate < b.lastDate ? 1 : -1))
}

/** One workout's worth of one exercise, for the progress charts. */
export interface SessionPoint {
  workoutId: number
  date: string
  /** Heaviest set (ties go to more reps). */
  topSet: SetLike
  bestE1rm: number
  volume: number
  totalReps: number
  /** Longest hold this session (0 if none). */
  bestSeconds: number
  /** Furthest carry this session (0 if none). */
  bestMetres: number
}

/** One point per workout, oldest first. */
export function sessionSeries(sets: readonly HistorySet[]): SessionPoint[] {
  const groups: HistorySet[][] = []
  for (const set of sortChronologically(sets)) {
    const last = groups.at(-1)
    if (last && last[0].workoutId === set.workoutId) last.push(set)
    else groups.push([set])
  }

  return groups.map((group) => {
    const top = topSet(group)!
    return {
      workoutId: group[0].workoutId,
      date: group[0].date,
      topSet: { weightKg: top.weightKg, reps: top.reps },
      bestE1rm: bestOneRepMax(group),
      volume: totalVolume(group),
      totalReps: group.reduce((n, s) => n + s.reps, 0),
      bestSeconds: group.reduce((max, s) => Math.max(max, s.durationSec ?? 0), 0),
      bestMetres: group.reduce((max, s) => Math.max(max, s.distanceM ?? 0), 0),
    }
  })
}
