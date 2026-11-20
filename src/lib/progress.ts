import { bestOneRepMax, topSet, totalVolume, type SetLike } from './calc'
import { sortChronologically, type HistorySet } from './prs'

/** One workout's worth of one exercise, for the progress charts. */
export interface SessionPoint {
  workoutId: number
  date: string
  /** Heaviest set (ties go to more reps). */
  topSet: SetLike
  bestE1rm: number
  volume: number
  totalReps: number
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
    }
  })
}
