import type { BackupData } from '../lib/backup'
import { db } from './db'

/** Every table, read in one consistent snapshot. */
export async function readAllData(): Promise<BackupData> {
  return db.transaction('r', db.exercises, db.workouts, db.workoutExercises, db.sets, db.bjjSessions, async () => ({
    exercises: await db.exercises.toArray(),
    workouts: await db.workouts.toArray(),
    workoutExercises: await db.workoutExercises.toArray(),
    sets: await db.sets.toArray(),
    bjjSessions: await db.bjjSessions.toArray(),
  }))
}

/**
 * Replaces all data with a validated backup (see parseBackup). Runs in one transaction,
 * so a failure part-way leaves the existing data untouched.
 */
export async function replaceAllData(data: BackupData): Promise<void> {
  await db.transaction('rw', db.exercises, db.workouts, db.workoutExercises, db.sets, db.bjjSessions, async () => {
    await db.bjjSessions.clear()
    await db.sets.clear()
    await db.workoutExercises.clear()
    await db.workouts.clear()
    await db.exercises.clear()
    await db.exercises.bulkAdd(data.exercises)
    await db.workouts.bulkAdd(data.workouts)
    await db.workoutExercises.bulkAdd(data.workoutExercises)
    await db.sets.bulkAdd(data.sets)
    await db.bjjSessions.bulkAdd(data.bjjSessions ?? [])
  })
}
