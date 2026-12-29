import { todayISO } from '../lib/dates'
import { prefillForSet, previousSessionSets, type MeasuredSet, type SessionSet } from '../lib/prefill'
import { detectPrs, type HistorySet, type PrKind } from '../lib/prs'
import { db, measureOf, type Workout, type WorkoutSet } from './db'

const timestamp = () => new Date().toISOString()

export class DuplicateExerciseError extends Error {
  constructor(name: string) {
    super(`You already have an exercise called "${name}".`)
    this.name = 'DuplicateExerciseError'
  }
}

/* ---------- Workouts ---------- */

export async function createWorkout(date: string = todayISO(), notes?: string): Promise<number> {
  return db.workouts.add({ date, ...(notes ? { notes } : {}), createdAt: timestamp() })
}

export async function updateWorkout(
  id: number,
  changes: Partial<Pick<Workout, 'date' | 'notes' | 'bodyweightKg'>>,
): Promise<void> {
  await db.workouts.update(id, changes)
}

export async function deleteWorkout(id: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
    await db.sets.where('workoutId').equals(id).delete()
    await db.workoutExercises.where('workoutId').equals(id).delete()
    await db.workouts.delete(id)
  })
}

/* ---------- Exercises ---------- */

const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** Throws if another exercise already has this name (ignoring case), naming the existing one. */
async function assertNameFree(name: string, exceptId?: number): Promise<void> {
  const key = name.toLowerCase()
  const match = await db.exercises
    .filter((e) => e.id !== exceptId && e.name.toLowerCase() === key)
    .first()
  if (match) throw new DuplicateExerciseError(match.name)
}

export async function createExercise(name: string, muscleGroup?: string): Promise<number> {
  const clean = tidyName(name)
  if (!clean) throw new Error('Give the exercise a name.')
  return db.transaction('rw', db.exercises, async () => {
    await assertNameFree(clean)
    return db.exercises.add({
      name: clean,
      ...(muscleGroup ? { muscleGroup } : {}),
      createdAt: timestamp(),
    })
  })
}

export async function updateExercise(
  id: number,
  changes: { name?: string; muscleGroup?: string },
): Promise<void> {
  await db.transaction('rw', db.exercises, async () => {
    const update: { name?: string; muscleGroup?: string | undefined } = {}
    if (changes.name !== undefined) {
      const clean = tidyName(changes.name)
      if (!clean) throw new Error('Give the exercise a name.')
      await assertNameFree(clean, id)
      update.name = clean
    }
    // An empty muscle group removes the field.
    if (changes.muscleGroup !== undefined) update.muscleGroup = changes.muscleGroup || undefined
    await db.exercises.update(id, update)
  })
}

export async function countSetsForExercise(exerciseId: number): Promise<number> {
  return db.sets.where('exerciseId').equals(exerciseId).count()
}

/** Deletes the exercise and every set logged for it. */
export async function deleteExercise(id: number): Promise<void> {
  await db.transaction('rw', db.exercises, db.workoutExercises, db.sets, async () => {
    await db.sets.where('exerciseId').equals(id).delete()
    await db.workoutExercises.where('exerciseId').equals(id).delete()
    await db.exercises.delete(id)
  })
}

/* ---------- Exercises within a workout ---------- */

/** Adds the exercise to the end of the workout. Returns the existing link if already there. */
export async function addExerciseToWorkout(workoutId: number, exerciseId: number): Promise<number> {
  return db.transaction('rw', db.workoutExercises, async () => {
    const existing = await db.workoutExercises
      .where('[workoutId+exerciseId]')
      .equals([workoutId, exerciseId])
      .first()
    if (existing) return existing.id
    const siblings = await db.workoutExercises.where('workoutId').equals(workoutId).toArray()
    const position = siblings.reduce((max, link) => Math.max(max, link.position), -1) + 1
    return db.workoutExercises.add({ workoutId, exerciseId, position })
  })
}

/** Removes the exercise and its sets from one workout. */
export async function removeExerciseFromWorkout(
  workoutId: number,
  exerciseId: number,
): Promise<void> {
  await db.transaction('rw', db.workoutExercises, db.sets, async () => {
    await db.sets.where('[workoutId+exerciseId]').equals([workoutId, exerciseId]).delete()
    await db.workoutExercises.where('[workoutId+exerciseId]').equals([workoutId, exerciseId]).delete()
  })
}

/* ---------- Sets ---------- */

async function setsFor(workoutId: number, exerciseId: number): Promise<WorkoutSet[]> {
  const sets = await db.sets.where('[workoutId+exerciseId]').equals([workoutId, exerciseId]).toArray()
  return sets.sort((a, b) => a.setNumber - b.setNumber)
}

export async function addSet(
  workoutId: number,
  exerciseId: number,
  weightKg: number,
  reps: number,
  extra: { durationSec?: number; distanceM?: number } = {},
): Promise<number> {
  return db.transaction('rw', db.sets, db.workoutExercises, async () => {
    await addExerciseToWorkout(workoutId, exerciseId)
    const existing = await setsFor(workoutId, exerciseId)
    return db.sets.add({
      workoutId,
      exerciseId,
      setNumber: existing.length + 1,
      weightKg,
      reps,
      ...(extra.durationSec !== undefined ? { durationSec: extra.durationSec } : {}),
      ...(extra.distanceM !== undefined ? { distanceM: extra.distanceM } : {}),
      createdAt: timestamp(),
    })
  })
}

/** Adds a copy of the last set logged in this workout. Returns undefined if there is none. */
export async function repeatLastSet(
  workoutId: number,
  exerciseId: number,
): Promise<number | undefined> {
  return db.transaction('rw', db.sets, db.workoutExercises, async () => {
    const last = (await setsFor(workoutId, exerciseId)).at(-1)
    return last ? addSet(workoutId, exerciseId, last.weightKg, last.reps, last) : undefined
  })
}

export async function updateSet(
  id: number,
  changes: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>>,
): Promise<void> {
  await db.sets.update(id, changes)
}

/** Deletes a set and renumbers the rest of that exercise's sets 1..n. */
export async function deleteSet(id: number): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(id)
    if (!set) return
    await db.sets.delete(id)
    const rest = await setsFor(set.workoutId, set.exerciseId)
    for (const [index, s] of rest.entries()) {
      if (s.setNumber !== index + 1) await db.sets.update(s.id, { setNumber: index + 1 })
    }
  })
}

/* ---------- Exercise history, prefill and PRs ---------- */

/** Every set of the given exercises, tagged with its workout date, grouped by exercise id. */
export async function exerciseHistory(
  exerciseIds: readonly number[],
): Promise<Map<number, HistorySet[]>> {
  const result = new Map<number, HistorySet[]>(exerciseIds.map((id) => [id, []]))
  if (exerciseIds.length === 0) return result

  const sets = await db.sets.where('exerciseId').anyOf([...exerciseIds]).toArray()
  const workouts = await db.workouts.bulkGet([...new Set(sets.map((s) => s.workoutId))])
  const dateById = new Map(
    workouts.filter((w): w is Workout => w !== undefined).map((w) => [w.id, w.date]),
  )
  for (const s of sets) {
    const date = dateById.get(s.workoutId)
    if (!date) continue
    result.get(s.exerciseId)?.push({
      id: s.id,
      workoutId: s.workoutId,
      date,
      setNumber: s.setNumber,
      weightKg: s.weightKg,
      reps: s.reps,
      ...(s.durationSec !== undefined ? { durationSec: s.durationSec } : {}),
      ...(s.distanceM !== undefined ? { distanceM: s.distanceM } : {}),
    })
  }
  return result
}

/** Suggested weight and reps for the next set of an exercise (see lib/prefill). */
export async function getPrefill(workoutId: number, exerciseId: number): Promise<MeasuredSet | null> {
  const workout = await db.workouts.get(workoutId)
  if (!workout) return null

  const history = (await exerciseHistory([exerciseId])).get(exerciseId) ?? []
  const sessionSets: SessionSet[] = history.map((s) => ({ ...s, workoutDate: s.date }))
  const previous = previousSessionSets(sessionSets, { id: workoutId, date: workout.date })
  const current = history
    .filter((s) => s.workoutId === workoutId)
    .sort((a, b) => a.setNumber - b.setNumber)
  return prefillForSet(current.length + 1, current, previous)
}

/** PR kinds for every set of the given exercises, keyed by set id (sets with no PR are absent). */
export async function getPrMap(exerciseIds: readonly number[]): Promise<Map<number, PrKind[]>> {
  const prs = new Map<number, PrKind[]>()
  // Records only make sense for weight × reps; holds and carries have none.
  const exercises = await db.exercises.bulkGet([...exerciseIds])
  const weighted = exercises.filter((e) => e !== undefined && measureOf(e) === 'weight_reps').map((e) => e!.id)
  for (const sets of (await exerciseHistory(weighted)).values()) {
    for (const [setId, kinds] of detectPrs(sets)) prs.set(setId, kinds)
  }
  return prs
}

/** PR kinds the given set achieved (empty if none). */
export async function getSetPrs(setId: number): Promise<PrKind[]> {
  const set = await db.sets.get(setId)
  if (!set) return []
  return (await getPrMap([set.exerciseId])).get(setId) ?? []
}

/* ---------- Summary ---------- */

/**
 * Dates of workouts that have at least one set (empty workouts don't count).
 *
 * Reads the sets with a plain toArray() rather than orderBy('workoutId').uniqueKeys(): Safari
 * can fail a "unique" cursor with "UnknownError: Unable to open cursor", e.g. on a new phone
 * with no sets yet, which broke the Home screen (see src/test/safariIndexedDb.ts).
 */
export async function loggedWorkoutDates(): Promise<string[]> {
  const ids = [...new Set((await db.sets.toArray()).map((s) => s.workoutId))]
  const workouts = await db.workouts.bulkGet(ids)
  return workouts.filter((w): w is Workout => w !== undefined).map((w) => w.date)
}
