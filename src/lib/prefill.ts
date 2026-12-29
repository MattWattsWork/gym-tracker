import type { SetLike } from './calc'

/** A logged set of one exercise, tagged with its workout's id and date. */
export interface SessionSet extends SetLike {
  durationSec?: number
  distanceM?: number
  workoutId: number
  workoutDate: string
  setNumber: number
}

function isBefore(a: { date: string; id: number }, b: { date: string; id: number }): boolean {
  return a.date < b.date || (a.date === b.date && a.id < b.id)
}

/**
 * Sets from the most recent workout before `current`, sorted by set number.
 * "Before" compares (date, id), so two workouts on one day keep their order.
 */
export function previousSessionSets(
  sets: readonly SessionSet[],
  current: { id: number; date: string },
): SessionSet[] {
  let latest: { id: number; date: string } | undefined
  for (const set of sets) {
    const candidate = { id: set.workoutId, date: set.workoutDate }
    if (isBefore(candidate, current) && (!latest || isBefore(latest, candidate))) {
      latest = candidate
    }
  }
  if (!latest) return []
  const latestId = latest.id
  return sets
    .filter((set) => set.workoutId === latestId)
    .sort((a, b) => a.setNumber - b.setNumber)
}

/**
 * Suggested weight and reps for the next set:
 * 1. the same set number from last session;
 * 2. otherwise the last set already logged today;
 * 3. otherwise nothing.
 */
export function prefillForSet(
  nextSetNumber: number,
  currentSets: readonly MeasuredSet[],
  previousSets: readonly MeasuredSet[],
): MeasuredSet | null {
  const source = previousSets[nextSetNumber - 1] ?? currentSets[currentSets.length - 1]
  return source ? pickMeasured(source) : null
}

/** Weight and reps, plus seconds or metres for time and distance sets. */
export interface MeasuredSet extends SetLike {
  durationSec?: number
  distanceM?: number
}

/** Copies just the measured values of a set (no ids or dates). */
export function pickMeasured(set: MeasuredSet): MeasuredSet {
  return {
    weightKg: set.weightKg,
    reps: set.reps,
    ...(set.durationSec !== undefined ? { durationSec: set.durationSec } : {}),
    ...(set.distanceM !== undefined ? { distanceM: set.distanceM } : {}),
  }
}
