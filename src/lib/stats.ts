import { parseISODate, todayISO } from './dates'

/** Monday of the week containing `iso`, as YYYY-MM-DD. */
export function weekStart(iso: string): string {
  const d = parseISODate(iso)
  const daysSinceMonday = (d.getDay() + 6) % 7
  return todayISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceMonday))
}

function weekBefore(mondayIso: string): string {
  const d = parseISODate(mondayIso)
  return todayISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7))
}

export interface SummaryStats {
  thisWeek: number
  thisMonth: number
  /** Consecutive Monday–Sunday weeks with at least one workout. */
  streakWeeks: number
  /** False while this week has no workout yet; the streak is then counted to last week. */
  streakIncludesThisWeek: boolean
}

/**
 * Counts from workout dates (one entry per workout). Future-dated workouts are ignored.
 * The current week only breaks the streak once it ends without a workout.
 */
export function summaryStats(workoutDates: readonly string[], today: string = todayISO()): SummaryStats {
  const past = workoutDates.filter((date) => date <= today)
  const currentWeek = weekStart(today)
  const month = today.slice(0, 7)
  const weeks = new Set(past.map(weekStart))

  const streakIncludesThisWeek = weeks.has(currentWeek)
  let cursor = streakIncludesThisWeek ? currentWeek : weekBefore(currentWeek)
  let streakWeeks = 0
  while (weeks.has(cursor)) {
    streakWeeks += 1
    cursor = weekBefore(cursor)
  }

  return {
    thisWeek: past.filter((date) => weekStart(date) === currentWeek).length,
    thisMonth: past.filter((date) => date.startsWith(month)).length,
    streakWeeks,
    streakIncludesThisWeek,
  }
}
