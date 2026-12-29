import type { Measure } from '../db/db'
import type { MuscleGroup } from '../lib/exercises'

export type SessionCode = 'T' | 'A' | 'B'
export type SlotRole = 'test' | 'power' | 'main' | 'secondary' | 'accessory'

export interface PlanExerciseDef {
  name: string
  muscleGroup: MuscleGroup
  measure: Measure
  /** Suggested weights round to this (kg): 2 for dumbbells, 2.5 otherwise. */
  stepKg: 2 | 2.5
  alternatives: readonly string[]
  /** Weighted pull-up: maxes and suggestions use bodyweight + added weight. */
  bodyweightLoaded?: true
  /** Reps are per leg (single-leg lifts). */
  perLeg?: true
}

/** One exercise position in a session, e.g. "A.A1" = Session A, pair A1. */
export interface PlanSlotDef {
  id: string
  /** Shown before the name ("A1"); empty for unpaired slots. */
  pairLabel: string
  /** Default exercise (a PLAN_EXERCISES name). */
  exercise: string
  role: SlotRole
}

/** A session in the queue. Week 0 is the strength test. */
export interface PlanSession {
  key: string
  block: number
  week: number
  code: SessionCode
}

export interface Target {
  text: string
  sets: number
  /** Target reps per set (first number of a range); absent for holds, carries and tests. */
  reps?: number
  distanceM?: number
  /** Fraction of the tested one-rep max (main lifts). */
  pct?: number
  kind: 'normal' | 'deload' | 'test'
}

export interface PlanWorkoutRef {
  id: number
  planKey: string
  hasSets: boolean
}

export interface PlanState {
  /** The block being worked through. */
  block: number
  doneCount: number
  totalCount: number
  /** Next session to do; when blockComplete, the first session of the next block. */
  next: PlanSession
  /** A workout already created for `next` with no sets yet. */
  startedWorkoutId?: number
  blockComplete: boolean
}
