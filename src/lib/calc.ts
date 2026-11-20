/** Anything with a weight (kg) and a rep count. */
export interface SetLike {
  weightKg: number
  reps: number
}

/**
 * Estimated one-rep max using the Epley formula: weight × (1 + reps / 30).
 * A single rep returns the weight itself, so a true 1RM is never inflated.
 * Written as weight × (30 + reps) / 30 to avoid floating-point drift.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return weightKg
  return (weightKg * (30 + reps)) / 30
}

export function setVolume(set: SetLike): number {
  return Math.max(0, set.weightKg) * Math.max(0, set.reps)
}

export function totalVolume(sets: readonly SetLike[]): number {
  return sets.reduce((sum, set) => sum + setVolume(set), 0)
}

/** Heaviest set; a tie on weight goes to the set with more reps. */
export function topSet<T extends SetLike>(sets: readonly T[]): T | undefined {
  let best: T | undefined
  for (const set of sets) {
    if (
      !best ||
      set.weightKg > best.weightKg ||
      (set.weightKg === best.weightKg && set.reps > best.reps)
    ) {
      best = set
    }
  }
  return best
}

export function bestOneRepMax(sets: readonly SetLike[]): number {
  return sets.reduce((best, set) => Math.max(best, estimateOneRepMax(set.weightKg, set.reps)), 0)
}
