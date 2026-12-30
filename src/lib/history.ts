import { parsePlanKey, sessionShortTitle } from '../plan/queue'
import type { SetLike } from './calc'
import { formatMonth } from './dates'
import { pickMeasured, type MeasuredSet } from './prefill'
import { kgToDisplay, type WeightUnit } from './units'

/** The rows history needs; structurally compatible with the Dexie tables. */
export interface HistoryInput {
  workouts: ReadonlyArray<{ id: number; date: string; notes?: string; planKey?: string }>
  links: ReadonlyArray<{ workoutId: number; exerciseId: number; position: number }>
  sets: ReadonlyArray<MeasuredSet & { workoutId: number; exerciseId: number; setNumber: number }>
  exercises: ReadonlyArray<{ id: number; name: string }>
}

export interface ExerciseSummary {
  id: number
  name: string
  /** In set-number order. */
  sets: MeasuredSet[]
}

export interface WorkoutSummary {
  id: number
  date: string
  notes?: string
  /** "Week 3 · A" for strength-plan workouts. */
  planLabel?: string
  totalSets: number
  /** In the order they were added to the workout. */
  exercises: ExerciseSummary[]
}

export interface FilteredWorkout extends WorkoutSummary {
  /** Exercises that matched the filter (empty when not filtering). */
  matches: ExerciseSummary[]
}

/** One summary per workout, newest first (by date, then most recently created). */
export function summariseWorkouts({ workouts, links, sets, exercises }: HistoryInput): WorkoutSummary[] {
  const names = new Map(exercises.map((e) => [e.id, e.name]))

  const setsByWorkout = new Map<number, HistoryInput['sets'][number][]>()
  for (const set of sets) {
    setsByWorkout.set(set.workoutId, [...(setsByWorkout.get(set.workoutId) ?? []), set])
  }

  const linksByWorkout = new Map<number, HistoryInput['links'][number][]>()
  for (const link of links) {
    linksByWorkout.set(link.workoutId, [...(linksByWorkout.get(link.workoutId) ?? []), link])
  }

  return [...workouts]
    .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1))
    .map((workout) => {
      const workoutSets = [...(setsByWorkout.get(workout.id) ?? [])].sort(
        (a, b) => a.setNumber - b.setNumber,
      )
      const linkedIds = [...(linksByWorkout.get(workout.id) ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((link) => link.exerciseId)
      const unlinkedIds = workoutSets
        .map((set) => set.exerciseId)
        .filter((id) => !linkedIds.includes(id))
      const exerciseIds = [...new Set([...linkedIds, ...unlinkedIds])].filter((id) => names.has(id))

      const summaries = exerciseIds.map((id) => ({
        id,
        name: names.get(id)!,
        sets: workoutSets
          .filter((set) => set.exerciseId === id)
          .map(pickMeasured),
      }))

      const session = workout.planKey ? parsePlanKey(workout.planKey) : null
      return {
        id: workout.id,
        date: workout.date,
        ...(workout.notes ? { notes: workout.notes } : {}),
        ...(session
          ? { planLabel: session.block > 1 ? `Block ${session.block} · ${sessionShortTitle(session)}` : sessionShortTitle(session) }
          : {}),
        totalSets: summaries.reduce((n, e) => n + e.sets.length, 0),
        exercises: summaries,
      }
    })
}

/** Workouts containing an exercise whose name includes `query` (any case). */
export function filterByExercise(
  summaries: readonly WorkoutSummary[],
  query: string,
): FilteredWorkout[] {
  const q = query.trim().toLowerCase()
  if (!q) return summaries.map((s) => ({ ...s, matches: [] }))
  return summaries.flatMap((summary) => {
    const matches = summary.exercises.filter((e) => e.name.toLowerCase().includes(q))
    return matches.length > 0 ? [{ ...summary, matches }] : []
  })
}

/** Consecutive groups by calendar month, keeping the input order. */
export function groupByMonth<T extends { date: string }>(
  summaries: readonly T[],
): Array<{ key: string; label: string; workouts: T[] }> {
  const groups: Array<{ key: string; label: string; workouts: T[] }> = []
  for (const summary of summaries) {
    const key = summary.date.slice(0, 7)
    const last = groups.at(-1)
    if (last?.key === key) last.workouts.push(summary)
    else groups.push({ key, label: formatMonth(key), workouts: [summary] })
  }
  return groups
}

/** Exercises logged in the most workouts (with at least one set); ties go A–Z. */
export function topExercises(
  summaries: readonly WorkoutSummary[],
  limit: number,
): Array<{ id: number; name: string; count: number }> {
  const counts = new Map<number, { id: number; name: string; count: number }>()
  for (const summary of summaries) {
    for (const exercise of summary.exercises) {
      if (exercise.sets.length === 0) continue
      const entry = counts.get(exercise.id) ?? { id: exercise.id, name: exercise.name, count: 0 }
      entry.count += 1
      counts.set(exercise.id, entry)
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}

/**
 * "62.5×8, 60×7 kg"; bodyweight sets show as "BW×12". Holds show as "45s, 50s" and carries as
 * "40m×32, 40m×32 kg".
 */
export function compactSets(
  sets: readonly (SetLike & { durationSec?: number; distanceM?: number })[],
  unit: WeightUnit,
): string {
  if (sets.length === 0) return ''
  const load = (kg: number) => (kg === 0 ? 'BW' : String(kgToDisplay(kg, unit)))
  const text = sets
    .map((s) => {
      if (s.durationSec !== undefined) return `${s.durationSec}s`
      if (s.distanceM !== undefined) return s.weightKg > 0 ? `${s.distanceM}m×${load(s.weightKg)}` : `${s.distanceM}m`
      return `${load(s.weightKg)}×${s.reps}`
    })
    .join(', ')
  return sets.some((s) => s.weightKg > 0) ? `${text} ${unit}` : text
}
