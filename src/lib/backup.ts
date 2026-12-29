import type { BjjSession, Exercise, Measure, Workout, WorkoutExercise, WorkoutSet } from '../db/db'
import { BJJ_KINDS, MAX_BJJ_MINUTES, bjjKindLabel, type BjjKind } from './bjj'
import { PLAN_KEY_PATTERN, PLAN_SLOT_PATTERN, planSessionLabel } from '../plan/queue'
import { estimateOneRepMax } from './calc'
import type { CsvValue } from './csv'
import { MAX_METRES, MAX_REPS, MAX_SECONDS, MAX_WEIGHT } from './parse'

export const BACKUP_APP = 'gym-tracker'
/**
 * 2 added the strength plan, bodyweight, and time and distance sets; 3 added jiu-jitsu sessions.
 * Older files still restore.
 */
export const BACKUP_VERSION = 3
const MEASURES: readonly Measure[] = ['weight_reps', 'time', 'distance']
const MIN_BODYWEIGHT = 20
const MAX_BODYWEIGHT = 300
const MAX_LISTED_ERRORS = 5

export interface BackupData {
  exercises: Exercise[]
  workouts: Workout[]
  workoutExercises: WorkoutExercise[]
  sets: WorkoutSet[]
  /** Missing in version 1 and 2 files. */
  bjjSessions?: BjjSession[]
}

export interface BackupFile extends BackupData {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
}

export type ParseResult =
  | { ok: true; data: BackupData; exportedAt?: string }
  | { ok: false; errors: string[] }

export function createBackupFile(data: BackupData, now: Date = new Date()): BackupFile {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), ...data }
}

type Raw = Record<string, unknown>

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0
const isWhole = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime())
const isOptionalString = (v: unknown) => v === undefined || typeof v === 'string'

const fail = (message: string): ParseResult => ({ ok: false, errors: [message] })

/**
 * Validates every record of one table. Each record needs a unique positive id; `build`
 * returns the cleaned record or a problem description.
 */
function collect<T>(
  list: unknown[],
  noun: string,
  build: (record: Raw) => T | string,
  problems: string[],
): { records: T[]; ids: Set<number> } {
  const records: T[] = []
  const ids = new Set<number>()
  list.forEach((record, index) => {
    const label = `${noun} ${isObject(record) && isId(record.id) ? record.id : `#${index + 1}`}`
    if (!isObject(record) || !isId(record.id)) {
      problems.push(`${label}: id must be a positive whole number.`)
      return
    }
    if (ids.has(record.id)) {
      problems.push(`${label}: the id is used twice.`)
      return
    }
    ids.add(record.id)
    const result = build(record)
    if (typeof result === 'string') problems.push(`${label}: ${result}`)
    else records.push(result)
  })
  return { records, ids }
}

/** Checks a backup file completely before anything is imported. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return fail('This file is not valid JSON.')
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP) return fail('This file is not a Gym Tracker backup.')
  if (!isWhole(raw.version, 1)) return fail('The backup has an unknown format version.')
  if (raw.version > BACKUP_VERSION) {
    return fail('This backup was made by a newer version of Gym Tracker. Update the app, then try again.')
  }
  for (const key of ['exercises', 'workouts', 'workoutExercises', 'sets']) {
    if (!Array.isArray(raw[key])) return fail(`The backup has no "${key}" list.`)
  }

  const exportedAt = typeof raw.exportedAt === 'string' ? raw.exportedAt : undefined
  const createdAt = (r: Raw) =>
    typeof r.createdAt === 'string' ? r.createdAt : (exportedAt ?? new Date().toISOString())
  const problems: string[] = []

  const names = new Set<string>()
  const exercises = collect<Exercise>(
    raw.exercises as unknown[],
    'Exercise',
    (r) => {
      if (typeof r.name !== 'string' || !r.name.trim()) return 'name is missing.'
      const key = r.name.trim().toLowerCase()
      if (names.has(key)) return `the name "${r.name}" is used twice.`
      names.add(key)
      if (!isOptionalString(r.muscleGroup)) return 'muscle group must be text.'
      if (r.measure !== undefined && !MEASURES.includes(r.measure as Measure)) return 'measure is not recognised.'
      return {
        id: r.id as number,
        name: r.name.trim(),
        ...(r.muscleGroup ? { muscleGroup: r.muscleGroup as string } : {}),
        ...(r.measure !== undefined ? { measure: r.measure as Measure } : {}),
        createdAt: createdAt(r),
      }
    },
    problems,
  )

  const planKeys = new Set<string>()
  const workouts = collect<Workout>(
    raw.workouts as unknown[],
    'Workout',
    (r) => {
      if (!isDate(r.date)) return 'date must look like 2026-11-20.'
      if (!isOptionalString(r.notes)) return 'notes must be text.'
      if (r.planKey !== undefined) {
        if (typeof r.planKey !== 'string' || !PLAN_KEY_PATTERN.test(r.planKey)) return 'plan session is not recognised.'
        if (planKeys.has(r.planKey)) return `plan session "${r.planKey}" is used twice.`
        planKeys.add(r.planKey)
      }
      if (
        r.bodyweightKg !== undefined &&
        (typeof r.bodyweightKg !== 'number' || !(r.bodyweightKg >= MIN_BODYWEIGHT && r.bodyweightKg <= MAX_BODYWEIGHT))
      ) {
        return `bodyweight must be between ${MIN_BODYWEIGHT} and ${MAX_BODYWEIGHT} kg.`
      }
      return {
        id: r.id as number,
        date: r.date,
        ...(r.notes ? { notes: r.notes as string } : {}),
        ...(r.isSample === true ? { isSample: true } : {}),
        ...(r.planKey !== undefined ? { planKey: r.planKey as string } : {}),
        ...(r.bodyweightKg !== undefined ? { bodyweightKg: r.bodyweightKg as number } : {}),
        createdAt: createdAt(r),
      }
    },
    problems,
  )

  const references = (r: Raw): string | null => {
    if (!workouts.ids.has(r.workoutId as number)) return `workout ${String(r.workoutId)} is not in the backup.`
    if (!exercises.ids.has(r.exerciseId as number)) return `exercise ${String(r.exerciseId)} is not in the backup.`
    return null
  }

  const workoutExercises = collect<WorkoutExercise>(
    raw.workoutExercises as unknown[],
    'Workout exercise',
    (r) => {
      const missing = references(r)
      if (missing) return missing
      if (!isWhole(r.position, 0)) return 'position must be a whole number.'
      if (r.planSlot !== undefined && (typeof r.planSlot !== 'string' || !PLAN_SLOT_PATTERN.test(r.planSlot))) {
        return 'plan slot is not recognised.'
      }
      return {
        id: r.id as number,
        workoutId: r.workoutId as number,
        exerciseId: r.exerciseId as number,
        position: r.position,
        ...(r.planSlot !== undefined ? { planSlot: r.planSlot as string } : {}),
      }
    },
    problems,
  )

  const sets = collect<WorkoutSet>(
    raw.sets as unknown[],
    'Set',
    (r) => {
      const missing = references(r)
      if (missing) return missing
      if (!isWhole(r.setNumber, 1)) return 'set number must be a whole number from 1.'
      if (typeof r.weightKg !== 'number' || !(r.weightKg >= 0 && r.weightKg <= MAX_WEIGHT)) {
        return `weight must be between 0 and ${MAX_WEIGHT} kg.`
      }
      if (!isWhole(r.reps, 1, MAX_REPS)) return `reps must be a whole number from 1 to ${MAX_REPS}.`
      if (r.durationSec !== undefined && !isWhole(r.durationSec, 1, MAX_SECONDS)) {
        return `time must be a whole number of seconds from 1 to ${MAX_SECONDS}.`
      }
      if (r.distanceM !== undefined && !isWhole(r.distanceM, 1, MAX_METRES)) {
        return `distance must be a whole number of metres from 1 to ${MAX_METRES}.`
      }
      return {
        id: r.id as number,
        workoutId: r.workoutId as number,
        exerciseId: r.exerciseId as number,
        setNumber: r.setNumber,
        weightKg: r.weightKg,
        reps: r.reps,
        ...(r.durationSec !== undefined ? { durationSec: r.durationSec as number } : {}),
        ...(r.distanceM !== undefined ? { distanceM: r.distanceM as number } : {}),
        createdAt: createdAt(r),
      }
    },
    problems,
  )

  if (raw.bjjSessions !== undefined && !Array.isArray(raw.bjjSessions)) {
    return fail('The backup\'s "bjjSessions" is not a list.')
  }
  const bjjSessions =
    raw.bjjSessions === undefined
      ? null
      : collect<BjjSession>(
          raw.bjjSessions as unknown[],
          'Jiu-jitsu session',
          (r) => {
            if (!isDate(r.date)) return 'date must look like 2026-11-20.'
            if (!isWhole(r.minutes, 1, MAX_BJJ_MINUTES)) {
              return `time must be a whole number of minutes from 1 to ${MAX_BJJ_MINUTES}.`
            }
            if (!BJJ_KINDS.some((k) => k.value === r.kind)) return 'type is not recognised.'
            if (!isOptionalString(r.notes)) return 'notes must be text.'
            return {
              id: r.id as number,
              date: r.date,
              minutes: r.minutes,
              kind: r.kind as BjjKind,
              ...(r.notes ? { notes: r.notes as string } : {}),
              ...(r.isSample === true ? { isSample: true } : {}),
              createdAt: createdAt(r),
            }
          },
          problems,
        )

  if (problems.length > 0) {
    const extra = problems.length - MAX_LISTED_ERRORS
    return {
      ok: false,
      errors:
        extra > 0
          ? [...problems.slice(0, MAX_LISTED_ERRORS), `…and ${extra} more problem${extra === 1 ? '' : 's'}.`]
          : problems,
    }
  }

  return {
    ok: true,
    data: {
      exercises: exercises.records,
      workouts: workouts.records,
      workoutExercises: workoutExercises.records,
      sets: sets.records,
      ...(bjjSessions ? { bjjSessions: bjjSessions.records } : {}),
    },
    ...(exportedAt ? { exportedAt } : {}),
  }
}

export const CSV_HEADER = [
  'date',
  'workout_notes',
  'exercise',
  'muscle_group',
  'set_number',
  'weight_kg',
  'reps',
  'est_1rm_kg',
  'plan_session',
  'seconds',
  'metres',
  'bodyweight_kg',
  'minutes',
] as const

/** One row per set, oldest workout first, exercises in workout order. */
export function backupToCsvRows(data: BackupData): { header: string[]; rows: CsvValue[][] } {
  const exercises = new Map(data.exercises.map((e) => [e.id, e]))
  const workouts = new Map(data.workouts.map((w) => [w.id, w]))
  const positions = new Map(data.workoutExercises.map((l) => [`${l.workoutId}:${l.exerciseId}`, l.position]))
  const position = (s: WorkoutSet) => positions.get(`${s.workoutId}:${s.exerciseId}`) ?? 1e9

  const rows = data.sets
    .filter((s) => workouts.has(s.workoutId) && exercises.has(s.exerciseId))
    .sort((a, b) => {
      const dateA = workouts.get(a.workoutId)!.date
      const dateB = workouts.get(b.workoutId)!.date
      if (dateA !== dateB) return dateA < dateB ? -1 : 1
      return (
        a.workoutId - b.workoutId ||
        position(a) - position(b) ||
        a.exerciseId - b.exerciseId ||
        a.setNumber - b.setNumber
      )
    })
    .map((s) => {
      const workout = workouts.get(s.workoutId)!
      const exercise = exercises.get(s.exerciseId)!
      return [
        workout.date,
        workout.notes ?? '',
        exercise.name,
        exercise.muscleGroup ?? '',
        s.setNumber,
        s.weightKg,
        s.reps,
        // A 1RM estimate means nothing for a hold or a carry.
        s.durationSec !== undefined || s.distanceM !== undefined
          ? ''
          : Math.round(estimateOneRepMax(s.weightKg, s.reps) * 10) / 10,
        workout.planKey ? planSessionLabel(workout.planKey) : '',
        s.durationSec ?? '',
        s.distanceM ?? '',
        workout.bodyweightKg ?? '',
        '',
      ]
    })

  const bjjRows: CsvValue[][] = [...(data.bjjSessions ?? [])]
    .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1))
    .map((b) => [b.date, b.notes ?? '', `Jiu-jitsu (${bjjKindLabel(b.kind)})`, '', '', '', '', '', '', '', '', '', b.minutes])

  // Merge by date; on the same day, gym sets come before jiu-jitsu.
  const merged: CsvValue[][] = []
  let i = 0
  for (const row of bjjRows) {
    while (i < rows.length && (rows[i][0] as string) <= (row[0] as string)) merged.push(rows[i++])
    merged.push(row)
  }
  merged.push(...rows.slice(i))

  return { header: [...CSV_HEADER], rows: merged }
}
