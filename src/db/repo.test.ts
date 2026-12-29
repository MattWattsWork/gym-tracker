import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  DuplicateExerciseError,
  addExerciseToWorkout,
  addSet,
  countSetsForExercise,
  createExercise,
  createWorkout,
  deleteExercise,
  deleteSet,
  deleteWorkout,
  exerciseHistory,
  getPrMap,
  getPrefill,
  loggedWorkoutDates,
  removeExerciseFromWorkout,
  repeatLastSet,
  updateExercise,
} from './repo'
import { STARTER_EXERCISES } from './starterExercises'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

async function exerciseId(name: string): Promise<number> {
  const exercise = await db.exercises.where('name').equals(name).first()
  if (!exercise) throw new Error(`missing ${name}`)
  return exercise.id
}

async function setsOf(workoutId: number, exId: number) {
  const sets = await db.sets.where('[workoutId+exerciseId]').equals([workoutId, exId]).toArray()
  return sets.sort((a, b) => a.setNumber - b.setNumber)
}

describe('exercises', () => {
  it('creates the starter exercises with a new database', async () => {
    expect(await db.exercises.count()).toBe(STARTER_EXERCISES.length)
    expect(await exerciseId('Bench Press')).toBeGreaterThan(0)
  })

  it('creates a new exercise with a tidied name', async () => {
    const id = await createExercise('  Zercher   Squat ', 'Legs')
    const created = await db.exercises.get(id)
    expect(created).toMatchObject({ name: 'Zercher Squat', muscleGroup: 'Legs' })
  })

  it('rejects a duplicate name regardless of case and spacing, naming the saved one', async () => {
    const attempt = createExercise('  bench   press ')
    await expect(attempt).rejects.toBeInstanceOf(DuplicateExerciseError)
    await expect(attempt).rejects.toThrow('"Bench Press"')
  })

  it('rejects renaming onto another exercise but allows re-casing itself', async () => {
    const squat = await exerciseId('Back Squat')
    await expect(updateExercise(squat, { name: 'bench press' })).rejects.toBeInstanceOf(
      DuplicateExerciseError,
    )
    await updateExercise(squat, { name: 'back squat' })
    expect((await db.exercises.get(squat))?.name).toBe('back squat')
  })

  it('deletes an exercise with its sets and workout links', async () => {
    const bench = await exerciseId('Bench Press')
    const workout = await createWorkout('2026-11-20')
    await addSet(workout, bench, 60, 8)
    await addSet(workout, bench, 60, 8)
    expect(await countSetsForExercise(bench)).toBe(2)

    await deleteExercise(bench)

    expect(await countSetsForExercise(bench)).toBe(0)
    expect(await db.workoutExercises.where('exerciseId').equals(bench).count()).toBe(0)
    expect(await db.workouts.get(workout)).toBeDefined()
  })
})

describe('workout exercises', () => {
  it('adds each exercise once, in order', async () => {
    const workout = await createWorkout('2026-11-20')
    const bench = await exerciseId('Bench Press')
    const row = await exerciseId('Barbell Row')

    const first = await addExerciseToWorkout(workout, bench)
    expect(await addExerciseToWorkout(workout, bench)).toBe(first)
    await addExerciseToWorkout(workout, row)

    const links = await db.workoutExercises.where('workoutId').equals(workout).sortBy('position')
    expect(links.map((l) => [l.exerciseId, l.position])).toEqual([
      [bench, 0],
      [row, 1],
    ])
  })

  it('removes an exercise and its sets from one workout only', async () => {
    const bench = await exerciseId('Bench Press')
    const a = await createWorkout('2026-11-19')
    const b = await createWorkout('2026-11-20')
    await addSet(a, bench, 60, 8)
    await addSet(b, bench, 60, 8)

    await removeExerciseFromWorkout(b, bench)

    expect(await setsOf(a, bench)).toHaveLength(1)
    expect(await setsOf(b, bench)).toHaveLength(0)
    expect(await db.workoutExercises.where('workoutId').equals(b).count()).toBe(0)
  })
})

describe('sets', () => {
  it('numbers sets 1, 2, 3 and links the exercise to the workout', async () => {
    const workout = await createWorkout('2026-11-20')
    const bench = await exerciseId('Bench Press')
    await addSet(workout, bench, 60, 10)
    await addSet(workout, bench, 62.5, 8)
    await addSet(workout, bench, 65, 6)

    expect((await setsOf(workout, bench)).map((s) => s.setNumber)).toEqual([1, 2, 3])
    expect(await db.workoutExercises.where('workoutId').equals(workout).count()).toBe(1)
  })

  it('renumbers the remaining sets after a delete', async () => {
    const workout = await createWorkout('2026-11-20')
    const bench = await exerciseId('Bench Press')
    await addSet(workout, bench, 60, 10)
    const middle = await addSet(workout, bench, 62.5, 8)
    await addSet(workout, bench, 65, 6)

    await deleteSet(middle)

    const sets = await setsOf(workout, bench)
    expect(sets.map((s) => [s.setNumber, s.weightKg])).toEqual([
      [1, 60],
      [2, 65],
    ])
  })

  it('repeats the last set logged in this workout', async () => {
    const workout = await createWorkout('2026-11-20')
    const bench = await exerciseId('Bench Press')
    expect(await repeatLastSet(workout, bench)).toBeUndefined()

    await addSet(workout, bench, 62.5, 8)
    await repeatLastSet(workout, bench)

    const sets = await setsOf(workout, bench)
    expect(sets.map((s) => [s.setNumber, s.weightKg, s.reps])).toEqual([
      [1, 62.5, 8],
      [2, 62.5, 8],
    ])
  })
})

describe('deleteWorkout', () => {
  it('removes the workout, its sets and links, and nothing else', async () => {
    const bench = await exerciseId('Bench Press')
    const keep = await createWorkout('2026-11-19')
    const remove = await createWorkout('2026-11-20')
    await addSet(keep, bench, 60, 8)
    await addSet(remove, bench, 60, 8)

    await deleteWorkout(remove)

    expect(await db.workouts.get(remove)).toBeUndefined()
    expect(await db.sets.where('workoutId').equals(remove).count()).toBe(0)
    expect(await db.workoutExercises.where('workoutId').equals(remove).count()).toBe(0)
    expect(await setsOf(keep, bench)).toHaveLength(1)
  })
})

describe('getPrefill', () => {
  it('suggests last session’s set, then today’s last set when last session had fewer', async () => {
    const bench = await exerciseId('Bench Press')
    const last = await createWorkout('2026-11-10')
    await addSet(last, bench, 60, 8)
    await addSet(last, bench, 60, 7)

    const today = await createWorkout('2026-11-17')
    expect(await getPrefill(today, bench)).toEqual({ weightKg: 60, reps: 8 })

    await addSet(today, bench, 62.5, 8)
    expect(await getPrefill(today, bench)).toEqual({ weightKg: 60, reps: 7 })

    await addSet(today, bench, 62.5, 7)
    expect(await getPrefill(today, bench)).toEqual({ weightKg: 62.5, reps: 7 })
  })

  it('ignores later workouts when editing an older one', async () => {
    const bench = await exerciseId('Bench Press')
    const older = await createWorkout('2026-11-01')
    const newer = await createWorkout('2026-11-10')
    await addSet(newer, bench, 80, 5)

    expect(await getPrefill(older, bench)).toBeNull()
  })
})

describe('loggedWorkoutDates', () => {
  it('works on a brand-new database with no sets (Safari failed here)', async () => {
    expect(await loggedWorkoutDates()).toEqual([])
  })

  it('lists each workout with at least one set once, and skips empty workouts', async () => {
    const bench = await exerciseId('Bench Press')
    const squat = await exerciseId('Back Squat')
    const monday = await createWorkout('2026-11-16')
    await addSet(monday, bench, 60, 8)
    await addSet(monday, squat, 100, 5)
    await createWorkout('2026-11-18')
    const friday = await createWorkout('2026-11-20')
    await addSet(friday, bench, 62.5, 8)

    expect((await loggedWorkoutDates()).sort()).toEqual(['2026-11-16', '2026-11-20'])
  })
})

describe('time and distance sets', () => {
  const add = (name: string, measure: 'time' | 'distance') =>
    db.exercises.add({ name, measure, createdAt: '2026-12-29T00:00:00.000Z' })

  it('stores seconds on a time set and repeats it', async () => {
    const hang = await add('Dead Hang', 'time')
    const workout = await createWorkout('2026-12-29')
    await addSet(workout, hang, 0, 1, { durationSec: 45 })
    await repeatLastSet(workout, hang)
    const sets = await setsOf(workout, hang)
    expect(sets.map((s) => s.durationSec)).toEqual([45, 45])
    expect(sets.map((s) => s.reps)).toEqual([1, 1])
  })

  it('stores metres and load on a distance set', async () => {
    const carry = await add("Farmer's Carry", 'distance')
    const workout = await createWorkout('2026-12-29')
    await addSet(workout, carry, 32, 1, { distanceM: 40 })
    expect((await setsOf(workout, carry))[0]).toMatchObject({ weightKg: 32, reps: 1, distanceM: 40 })
  })

  it('includes seconds and metres in exercise history', async () => {
    const hang = await add('Dead Hang', 'time')
    const workout = await createWorkout('2026-12-29')
    await addSet(workout, hang, 0, 1, { durationSec: 50 })
    expect((await exerciseHistory([hang])).get(hang)?.[0].durationSec).toBe(50)
  })

  it('gives no PRs for time or distance exercises', async () => {
    const hang = await add('Dead Hang', 'time')
    const first = await createWorkout('2026-12-20')
    await addSet(first, hang, 0, 1, { durationSec: 30 })
    const second = await createWorkout('2026-12-27')
    await addSet(second, hang, 5, 2, { durationSec: 60 })
    expect((await getPrMap([hang])).size).toBe(0)
  })
})
