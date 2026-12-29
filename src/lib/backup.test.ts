import { describe, expect, it } from 'vitest'
import { BACKUP_VERSION, backupToCsvRows, createBackupFile, parseBackup, type BackupData } from './backup'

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
    expect(header.slice(0, 8)).toEqual([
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
      ['2026-11-01', '', 'Bench Press', 'Chest', 1, 60, 8, 76, '', '', '', '', ''],
      ['2026-11-03', 'Felt good', 'Pull-up', '', 1, 0, 10, 0, '', '', '', '', ''],
      ['2026-11-03', 'Felt good', 'Bench Press', 'Chest', 1, 62.5, 8, 79.2, '', '', '', '', ''],
    ])
  })
})

describe('backup version 2: plan, bodyweight, time and distance', () => {
  const v2: BackupData = {
    exercises: [
      { id: 1, name: 'Dead Hang', muscleGroup: 'Back', measure: 'time', createdAt: 'x' },
      { id: 2, name: "Farmer's Carry", measure: 'distance', createdAt: 'x' },
    ],
    workouts: [{ id: 1, date: '2027-01-07', planKey: 's1:b1-w01-B', bodyweightKg: 80, createdAt: 'x' }],
    workoutExercises: [
      { id: 1, workoutId: 1, exerciseId: 1, position: 0, planSlot: 'B.C1' },
      { id: 2, workoutId: 1, exerciseId: 2, position: 1 },
    ],
    sets: [
      { id: 1, workoutId: 1, exerciseId: 1, setNumber: 1, weightKg: 0, reps: 1, durationSec: 45, createdAt: 'x' },
      { id: 2, workoutId: 1, exerciseId: 2, setNumber: 1, weightKg: 32, reps: 1, distanceM: 40, createdAt: 'x' },
    ],
  }
  const v2Text = (patch: (d: BackupData) => void = () => {}) => {
    const copy = structuredClone(v2)
    patch(copy)
    return JSON.stringify(createBackupFile(copy, new Date('2027-01-08T10:00:00Z')))
  }

  it('writes the current format version', () => {
    expect(JSON.parse(v2Text()).version).toBe(BACKUP_VERSION)
  })

  it('round-trips plan, bodyweight, time and distance fields', () => {
    expect(parseBackup(v2Text())).toEqual({ ok: true, data: v2, exportedAt: '2027-01-08T10:00:00.000Z' })
  })

  it('restores a version 1 backup unchanged', () => {
    expect(parseBackup(fileText({ version: 1 }))).toEqual({ ok: true, data, exportedAt: '2026-11-20T10:00:00.000Z' })
  })

  it('rejects a duplicate planKey', () => {
    const text = v2Text((d) => d.workouts.push({ id: 2, date: '2027-01-08', planKey: 's1:b1-w01-B', createdAt: 'x' }))
    expect(errorsOf(text).join(' ')).toContain('s1:b1-w01-B')
  })

  it('rejects a 0-second hang', () => {
    expect(errorsOf(v2Text((d) => (d.sets[0].durationSec = 0))).join(' ')).toContain('Set 1')
  })

  it('rejects bad plan keys, slots, measures and bodyweights', () => {
    expect(errorsOf(v2Text((d) => (d.workouts[0].planKey = 'b1-w99'))).length).toBe(1)
    expect(errorsOf(v2Text((d) => (d.workoutExercises[0].planSlot = 'Z.9'))).length).toBe(1)
    expect(errorsOf(v2Text((d) => ((d.exercises[0] as { measure: string }).measure = 'laps'))).length).toBe(1)
    expect(errorsOf(v2Text((d) => (d.workouts[0].bodyweightKg = 5))).length).toBe(1)
  })

  it('adds plan, seconds, metres and bodyweight columns', () => {
    const { header, rows } = backupToCsvRows(v2)
    expect(header.slice(8, 12)).toEqual(['plan_session', 'seconds', 'metres', 'bodyweight_kg'])
    expect(rows).toEqual([
      ['2027-01-07', '', 'Dead Hang', 'Back', 1, 0, 1, '', 'Block 1 · Week 1 · Session B', 45, '', 80, ''],
      ['2027-01-07', '', "Farmer's Carry", '', 1, 32, 1, '', 'Block 1 · Week 1 · Session B', '', 40, 80, ''],
    ])
  })
})

describe('backup version 3: jiu-jitsu sessions', () => {
  const withBjj: BackupData = {
    ...data,
    bjjSessions: [
      { id: 1, date: '2026-11-02', minutes: 90, kind: 'class', notes: 'Half guard', createdAt: 'x' },
      { id: 2, date: '2026-11-04', minutes: 60, kind: 'open_mat', isSample: true, createdAt: 'x' },
    ],
  }
  const text = (patch: (d: BackupData) => void = () => {}) => {
    const copy = structuredClone(withBjj)
    patch(copy)
    return JSON.stringify(createBackupFile(copy, new Date('2026-11-20T10:00:00Z')))
  }

  it('writes version 3 and round-trips sessions', () => {
    expect(JSON.parse(text()).version).toBe(3)
    expect(parseBackup(text())).toEqual({ ok: true, data: withBjj, exportedAt: '2026-11-20T10:00:00.000Z' })
  })

  it('restores an older backup with no sessions', () => {
    const result = parseBackup(fileText({ version: 2 }))
    expect(result.ok && result.data.bjjSessions).toBeFalsy()
  })

  it('rejects bad minutes, kinds, dates and duplicate ids', () => {
    expect(errorsOf(text((d) => (d.bjjSessions![0].minutes = 0))).join(' ')).toContain('Jiu-jitsu session 1')
    expect(errorsOf(text((d) => ((d.bjjSessions![0] as { kind: string }).kind = 'judo'))).length).toBe(1)
    expect(errorsOf(text((d) => (d.bjjSessions![0].date = 'today'))).length).toBe(1)
    expect(errorsOf(text((d) => (d.bjjSessions![1].id = 1))).length).toBe(1)
  })

  it('adds a CSV row per session with its minutes, in date order', () => {
    const { header, rows } = backupToCsvRows(withBjj)
    expect(header.at(-1)).toBe('minutes')
    expect(rows.map((r) => [r[0], r[2], r.at(-1)])).toEqual([
      ['2026-11-01', 'Bench Press', ''],
      ['2026-11-02', 'Jiu-jitsu (Class)', 90],
      ['2026-11-03', 'Pull-up', ''],
      ['2026-11-03', 'Bench Press', ''],
      ['2026-11-04', 'Jiu-jitsu (Open mat)', 60],
    ])
    expect(rows[1]).toEqual(['2026-11-02', 'Half guard', 'Jiu-jitsu (Class)', '', '', '', '', '', '', '', '', '', 90])
  })
})
