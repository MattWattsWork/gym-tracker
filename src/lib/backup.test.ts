import { describe, expect, it } from 'vitest'
import { backupToCsvRows, createBackupFile, parseBackup, type BackupData } from './backup'

const data: BackupData = {
  exercises: [
    { id: 1, name: 'Bench Press', muscleGroup: 'Chest', createdAt: '2026-11-01T08:00:00.000Z' },
    { id: 2, name: 'Pull-up', createdAt: '2026-11-01T08:00:00.000Z' },
  ],
  workouts: [
    { id: 1, date: '2026-11-03', notes: 'Felt good', createdAt: '2026-11-03T08:00:00.000Z' },
    { id: 2, date: '2026-11-01', isSample: true, createdAt: '2026-11-01T08:00:00.000Z' },
  ],
  workoutExercises: [
    { id: 1, workoutId: 1, exerciseId: 2, position: 0 },
    { id: 2, workoutId: 1, exerciseId: 1, position: 1 },
    { id: 3, workoutId: 2, exerciseId: 1, position: 0 },
  ],
  sets: [
    { id: 1, workoutId: 1, exerciseId: 1, setNumber: 1, weightKg: 62.5, reps: 8, createdAt: 'x' },
    { id: 2, workoutId: 1, exerciseId: 2, setNumber: 1, weightKg: 0, reps: 10, createdAt: 'x' },
    { id: 3, workoutId: 2, exerciseId: 1, setNumber: 1, weightKg: 60, reps: 8, createdAt: 'x' },
  ],
}

const fileText = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({ ...createBackupFile(data, new Date('2026-11-20T10:00:00Z')), ...overrides })

const errorsOf = (text: string) => {
  const result = parseBackup(text)
  if (result.ok) throw new Error('expected the backup to be rejected')
  return result.errors
}

describe('createBackupFile + parseBackup', () => {
  it('round-trips every table unchanged', () => {
    const result = parseBackup(fileText())
    expect(result).toEqual({ ok: true, data, exportedAt: '2026-11-20T10:00:00.000Z' })
  })

  it('drops unknown fields and fills in a missing createdAt', () => {
    const text = fileText({
      exercises: [{ id: 1, name: 'Bench Press', colour: 'red' }, data.exercises[1]],
    })
    const result = parseBackup(text)
    expect(result.ok && result.data.exercises[0]).toEqual({
      id: 1,
      name: 'Bench Press',
      createdAt: '2026-11-20T10:00:00.000Z',
    })
  })
})

describe('parseBackup rejects', () => {
  it('a file that is not JSON', () => {
    expect(errorsOf('not json')).toEqual(['This file is not valid JSON.'])
  })

  it('a JSON file from something else', () => {
    expect(errorsOf('{"hello":1}')).toEqual(['This file is not a Gym Tracker backup.'])
  })

  it('a backup from a newer version', () => {
    expect(errorsOf(fileText({ version: 99 }))[0]).toMatch(/newer version/)
  })

  it('a missing table', () => {
    expect(errorsOf(fileText({ sets: undefined }))).toEqual(['The backup has no "sets" list.'])
  })

  it('bad values, naming the record', () => {
    const sets = [...data.sets.slice(0, 2), { ...data.sets[2], reps: 0 }]
    expect(errorsOf(fileText({ sets }))).toEqual([
      'Set 3: reps must be a whole number from 1 to 999.',
    ])
    const workouts = [{ ...data.workouts[0], date: '20/11/2026' }, data.workouts[1]]
    expect(errorsOf(fileText({ workouts }))).toEqual(['Workout 1: date must look like 2026-11-20.'])
  })

  it('a set pointing at a workout that is not in the file', () => {
    const sets = [...data.sets, { ...data.sets[0], id: 9, workoutId: 42 }]
    expect(errorsOf(fileText({ sets }))).toEqual(['Set 9: workout 42 is not in the backup.'])
  })

  it('duplicate ids and duplicate exercise names', () => {
    const exercises = [...data.exercises, { id: 3, name: 'bench press' }, { id: 3, name: 'Squat' }]
    expect(errorsOf(fileText({ exercises }))).toEqual([
      'Exercise 3: the name "bench press" is used twice.',
      'Exercise 3: the id is used twice.',
    ])
  })

  it('stops listing after five problems', () => {
    const sets = Array.from({ length: 7 }, (_, i) => ({ ...data.sets[0], id: 10 + i, reps: -1 }))
    const errors = errorsOf(fileText({ sets }))
    expect(errors).toHaveLength(6)
    expect(errors.at(-1)).toBe('…and 2 more problems.')
  })
})

describe('backupToCsvRows', () => {
  it('lists one row per set, oldest first, in workout order', () => {
    const { header, rows } = backupToCsvRows(data)
    expect(header).toEqual([
      'date',
      'workout_notes',
      'exercise',
      'muscle_group',
      'set_number',
      'weight_kg',
      'reps',
      'est_1rm_kg',
    ])
    expect(rows).toEqual([
      ['2026-11-01', '', 'Bench Press', 'Chest', 1, 60, 8, 76],
      ['2026-11-03', 'Felt good', 'Pull-up', '', 1, 0, 10, 0],
      ['2026-11-03', 'Felt good', 'Bench Press', 'Chest', 1, 62.5, 8, 79.2],
    ])
  })
})
