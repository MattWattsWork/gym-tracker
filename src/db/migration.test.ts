import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GymDatabase } from './db'

const NAME = 'migration-test'
let db: GymDatabase

/** Creates a database exactly as version 1 of the app left it, with some data in it. */
async function createV1Database(): Promise<number> {
  const old = new Dexie(NAME)
  old.version(1).stores({
    exercises: '++id, name',
    workouts: '++id, date',
    workoutExercises: '++id, workoutId, exerciseId, [workoutId+exerciseId]',
    sets: '++id, workoutId, exerciseId, [workoutId+exerciseId]',
  })
  const createdAt = '2026-11-20T10:00:00.000Z'
  const exerciseId = await old.table('exercises').add({ name: 'Back Squat', muscleGroup: 'Legs', createdAt })
  const workoutId = await old.table('workouts').add({ date: '2026-11-20', notes: 'Felt strong', createdAt })
  await old.table('workoutExercises').add({ workoutId, exerciseId, position: 0 })
  await old.table('sets').bulkAdd([
    { workoutId, exerciseId, setNumber: 1, weightKg: 100, reps: 5, createdAt },
    { workoutId, exerciseId, setNumber: 2, weightKg: 100, reps: 5, createdAt },
  ])
  old.close()
  return workoutId as number
}

beforeEach(async () => {
  await Dexie.delete(NAME)
})

afterEach(async () => {
  db?.close()
  await Dexie.delete(NAME)
})

describe('upgrading from version 1', () => {
  it('keeps every v1 record when upgrading to v2', async () => {
    const workoutId = await createV1Database()
    db = new GymDatabase(NAME)
    expect(await db.exercises.count()).toBe(1)
    expect(await db.workouts.count()).toBe(1)
    expect(await db.workoutExercises.count()).toBe(1)
    expect(await db.sets.count()).toBe(2)
    expect((await db.workouts.get(workoutId))?.notes).toBe('Felt strong')
  })

  it('can query the new planKey index after upgrade', async () => {
    const workoutId = await createV1Database()
    db = new GymDatabase(NAME)
    expect(await db.workouts.where('planKey').equals('s1:b1-test').count()).toBe(0)
    await db.workouts.update(workoutId, { planKey: 's1:b1-test' })
    expect(await db.workouts.where('planKey').equals('s1:b1-test').count()).toBe(1)
  })

  it('does not run populate on an upgraded database', async () => {
    await createV1Database()
    db = new GymDatabase(NAME)
    expect(await db.exercises.count()).toBe(1)
  })
})
