import { parseISODate, todayISO } from './dates'
import { weekStart } from './stats'

export type BjjKind = 'class' | 'open_mat' | 'private' | 'competition'

export const BJJ_KINDS: ReadonlyArray<{ value: BjjKind; label: string }> = [
  { value: 'class', label: 'Class' },
  { value: 'open_mat', label: 'Open mat' },
  { value: 'private', label: 'Private' },
  { value: 'competition', label: 'Competition' },
]

export const MAX_BJJ_MINUTES = 600

export const bjjKindLabel = (kind: BjjKind): string => BJJ_KINDS.find((k) => k.value === kind)?.label ?? kind

/** "45 min", "1 h", "1 h 30 min". */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (hours === 0) return `${minutes} min`
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`
}

/** Whole minutes from 1 to 600, or null. */
export function parseMinutes(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return value >= 1 && value <= MAX_BJJ_MINUTES ? value : null
}

type Timed = { date: string; minutes: number }

export interface BjjTotals {
  weekMinutes: number
  weekSessions: number
  monthMinutes: number
  yearMinutes: number
  allMinutes: number
  allSessions: number
}

const sum = (list: readonly Timed[]) => list.reduce((n, s) => n + s.minutes, 0)

/** Totals up to and including today; future-dated sessions are ignored. Weeks run Monday to Sunday. */
export function bjjTotals(sessions: readonly Timed[], today: string = todayISO()): BjjTotals {
  const past = sessions.filter((s) => s.date <= today)
  const week = past.filter((s) => weekStart(s.date) === weekStart(today))
  return {
    weekMinutes: sum(week),
    weekSessions: week.length,
    monthMinutes: sum(past.filter((s) => s.date.startsWith(today.slice(0, 7)))),
    yearMinutes: sum(past.filter((s) => s.date.startsWith(today.slice(0, 4)))),
    allMinutes: sum(past),
    allSessions: past.length,
  }
}

/** Minutes in each of the last `weeks` Monday-start weeks, oldest first, empty weeks included. */
export function weeklyMinutes(
  sessions: readonly Timed[],
  today: string = todayISO(),
  weeks = 12,
): Array<{ weekStart: string; minutes: number }> {
  const monday = parseISODate(weekStart(today))
  const starts = Array.from({ length: weeks }, (_, i) =>
    todayISO(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (weeks - 1 - i))),
  )
  const byWeek = new Map(starts.map((w) => [w, 0]))
  for (const s of sessions) {
    if (s.date > today) continue
    const w = weekStart(s.date)
    if (byWeek.has(w)) byWeek.set(w, byWeek.get(w)! + s.minutes)
  }
  return starts.map((w) => ({ weekStart: w, minutes: byWeek.get(w)! }))
}
