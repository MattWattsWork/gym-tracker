import { estimateOneRepMax, type SetLike } from './calc'
import { formatWeight, kgToDisplay, type WeightUnit } from './units'

export type PrKind = 'weight' | 'e1rm' | 'reps'

/** A logged set of one exercise with enough context to order it in time. */
export interface HistorySet extends SetLike {
  durationSec?: number
  distanceM?: number
  id: number
  workoutId: number
  date: string
  setNumber: number
}

export const PR_LABELS: Record<PrKind, string> = {
  weight: 'Weight PR',
  e1rm: '1RM PR',
  reps: 'Rep PR',
}

/** Tolerance so float noise (e.g. from lb conversion) never creates or hides a PR. */
const EPSILON = 1e-6
const weightKey = (kg: number) => kg.toFixed(4)

/** Oldest first: by date, then workout id, then set number. */
export function sortChronologically<T extends { date: string; workoutId: number; setNumber: number }>(
  sets: readonly T[],
): T[] {
  return [...sets].sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.workoutId - b.workoutId || a.setNumber - b.setNumber,
  )
}

/**
 * Which sets were personal records when they were logged. Each set is compared with every
 * earlier set of the exercise. The first session is the baseline and never shows PRs.
 */
export function detectPrs(sets: readonly HistorySet[]): Map<number, PrKind[]> {
  const ordered = sortChronologically(sets)
  const result = new Map<number, PrKind[]>()
  if (ordered.length === 0) return result

  const baselineWorkout = ordered[0].workoutId
  let maxWeight = 0
  let maxE1rm = 0
  const bestRepsAt = new Map<string, number>()

  for (const set of ordered) {
    const e1rm = estimateOneRepMax(set.weightKg, set.reps)
    const key = weightKey(set.weightKg)

    if (set.workoutId !== baselineWorkout) {
      const kinds: PrKind[] = []
      if (set.weightKg > 0 && set.weightKg > maxWeight + EPSILON) kinds.push('weight')
      if (e1rm > 0 && e1rm > maxE1rm + EPSILON) kinds.push('e1rm')
      const previousReps = bestRepsAt.get(key)
      if (previousReps !== undefined && set.reps > previousReps) kinds.push('reps')
      if (kinds.length > 0) result.set(set.id, kinds)
    }

    maxWeight = Math.max(maxWeight, set.weightKg)
    maxE1rm = Math.max(maxE1rm, e1rm)
    bestRepsAt.set(key, Math.max(bestRepsAt.get(key) ?? 0, set.reps))
  }
  return result
}

export interface ExerciseRecords {
  heaviest?: { weightKg: number; reps: number; date: string }
  bestE1rm?: { value: number; weightKg: number; reps: number; date: string }
  /** Most reps at each weight, heaviest first, with the date it was first reached. */
  repsByWeight: Array<{ weightKg: number; reps: number; date: string }>
}

/** All-time records for one exercise. */
export function exerciseRecords(sets: readonly HistorySet[]): ExerciseRecords {
  let heaviest: ExerciseRecords['heaviest']
  let bestE1rm: ExerciseRecords['bestE1rm']
  const byWeight = new Map<string, { weightKg: number; reps: number; date: string }>()

  for (const set of sortChronologically(sets)) {
    const { weightKg, reps, date } = set
    if (
      weightKg > 0 &&
      (!heaviest ||
        weightKg > heaviest.weightKg + EPSILON ||
        (Math.abs(weightKg - heaviest.weightKg) <= EPSILON && reps > heaviest.reps))
    ) {
      heaviest = { weightKg, reps, date }
    }

    const value = estimateOneRepMax(weightKg, reps)
    if (value > 0 && (!bestE1rm || value > bestE1rm.value + EPSILON)) {
      bestE1rm = { value, weightKg, reps, date }
    }

    const key = weightKey(weightKg)
    const current = byWeight.get(key)
    if (!current || reps > current.reps) byWeight.set(key, { weightKg, reps, date })
  }

  return {
    ...(heaviest ? { heaviest } : {}),
    ...(bestE1rm ? { bestE1rm } : {}),
    repsByWeight: [...byWeight.values()].sort((a, b) => b.weightKg - a.weightKg),
  }
}

/** "Heaviest weight · 70 kg", "Best est. 1RM · 79 kg", "Most reps at 65 kg · 6" */
export function describePr(kind: PrKind, set: SetLike, unit: WeightUnit): string {
  switch (kind) {
    case 'weight':
      return `Heaviest weight · ${formatWeight(set.weightKg, unit)}`
    case 'e1rm':
      return `Best est. 1RM · ${Math.round(kgToDisplay(estimateOneRepMax(set.weightKg, set.reps), unit))} ${unit}`
    case 'reps':
      return `Most reps at ${set.weightKg === 0 ? 'bodyweight' : formatWeight(set.weightKg, unit)} · ${set.reps}`
  }
}
