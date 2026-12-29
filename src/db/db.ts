import Dexie, { type EntityTable } from 'dexie'
import type { BjjKind } from '../lib/bjj'
import { STARTER_EXERCISES } from './starterExercises'

/** What one set of an exercise records. */
export type Measure = 'weight_reps' | 'time' | 'distance'

export interface Exercise {
  id: number
  name: string
  muscleGroup?: string
  /** Missing means 'weight_reps'. */
  measure?: Measure
  createdAt: string
}

export const measureOf = (exercise: Pick<Exercise, 'measure'>): Measure => exercise.measure ?? 'weight_reps'

export interface Workout {
  id: number
  /** Local calendar date, YYYY-MM-DD. */
  date: string
  notes?: string
  /** Demo data, removable with "Clear sample data". */
  isSample?: boolean
  /** Which strength-plan session this workout is, e.g. "s1:b1-w03-A" (see src/plan/queue.ts). */
  planKey?: string
  /** Bodyweight recorded on test and retest sessions (kg). */
  bodyweightKg?: number
  createdAt: string
}

/** Which exercises are in a workout, and in what order. */
export interface WorkoutExercise {
  id: number
  workoutId: number
  exerciseId: number
  position: number
  /** Which plan slot this exercise fills, e.g. "A.A1" (plan workouts only). */
  planSlot?: string
}

export interface WorkoutSet {
  id: number
  workoutId: number
  exerciseId: number
  /** 1..n within one workout + exercise. */
  setNumber: number
  /** Always kilograms; the lb setting only changes display. */
  weightKg: number
  reps: number
  /** Time sets (e.g. a dead hang): seconds held. reps is 1. */
  durationSec?: number
  /** Distance sets (e.g. a farmer's carry): metres. weightKg is the load per hand; reps is 1. */
  distanceM?: number
  createdAt: string
}

/** Time on the mats. Not a gym workout: it has its own totals and page. */
export interface BjjSession {
  id: number
  /** Local calendar date, YYYY-MM-DD. */
  date: string
  /** 1 to 600. */
  minutes: number
  kind: BjjKind
  notes?: string
  /** Demo data, removable with "Clear sample data". */
  isSample?: boolean
  createdAt: string
}

export class GymDatabase extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  workoutExercises!: EntityTable<WorkoutExercise, 'id'>
  sets!: EntityTable<WorkoutSet, 'id'>
  bjjSessions!: EntityTable<BjjSession, 'id'>

  constructor(name = 'gym-tracker') {
    super(name)
    this.version(1).stores({
      exercises: '++id, name',
      workouts: '++id, date',
      workoutExercises: '++id, workoutId, exerciseId, [workoutId+exerciseId]',
      sets: '++id, workoutId, exerciseId, [workoutId+exerciseId]',
    })
    // v2: strength plan. Every new field is optional, so existing rows need no upgrade.
    this.version(2).stores({ workouts: '++id, date, planKey' })
    // v3: jiu-jitsu sessions, a new table; nothing else changes.
    this.version(3).stores({ bjjSessions: '++id, date' })
    // Runs once, when the database is first created on this device.
    this.on('populate', (tx) => {
      const createdAt = new Date().toISOString()
      tx.table('exercises').bulkAdd(STARTER_EXERCISES.map((e) => ({ ...e, createdAt })))
    })
  }
}

export const db = new GymDatabase()
